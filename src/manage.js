import { clearAttempts, countAttempt, createSession, hasAccess, isSignedIn, MIN_PASSWORD_LENGTH, passwordMatches, sessionCookie } from "./auth.js";
import { TEST_ALERT } from "./alerts.js";
import { probe } from "./check.js";
import cloudflareCloud from "./third-party/cloudflare-cloud.png";
import appJs from "./manage.client.js";
import { allGroups, folderNames, isHeartbeat, LEAD_DAYS, lookProblem, MAX_FOLDER_NAME, MAX_SITES, newSiteId, requestsProblem, siteProblem } from "./config.js";
import { isNewer, latestVersion, version } from "./update.js";
import * as pages from "./manage-pages.js";
import { channelsIn, deliver, forward } from "./notify.js";
import { AREAS, ensureSchema, exportAll, findRequests, loadForPage, loadSettings, loadStates, loadVersion, logActivity, newCode, removeAsset, removeData, saveAsset, saveSettings } from "./store.js";
import { dayOf, dayToText, fromInput, textToDay, toInput } from "./time.js";
import { buildChart, buildSites, siteStatus } from "./view.js";
import { variableDefaults, variableValues } from "./variables.js";

const MAX_BODY_BYTES = 300 * 1024;
const MAX_LOGO_BYTES = 200 * 1024;
const LOGO_TYPES = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];

const HEADERS = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "no-store",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline' https:; font-src 'self' https: data:; img-src 'self' https: data: blob:; script-src 'self'; connect-src 'self'; frame-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  "X-Content-Type-Options": "nosniff",
  // "same-origin" keeps the Origin header on form posts, which is checked below.
  "Referrer-Policy": "same-origin",
};
const send = (page, status = 200, headers = {}) => new Response(page.text, { status, headers: { ...HEADERS, ...headers } });
const redirect = (path, message, headers = {}) =>
  new Response(null, { status: 303, headers: { Location: message ? `${path}?message=${message}` : path, "Cache-Control": "no-store", ...headers } });

const text = (form, name) => String(form.get(name) ?? "").replace(/\r\n/g, "\n").trim();

function readSite(form) {
  const site = { name: text(form, "name") };
  if (text(form, "about")) site.about = text(form, "about");
  if (text(form, "link")) site.link = text(form, "link");
  if (text(form, "kind") === "beat") return { ...site, every: Number(text(form, "every")) };
  site.url = text(form, "url");
  if (text(form, "contains")) site.contains = text(form, "contains");
  if (text(form, "slow")) site.slowMs = Math.round(Number(text(form, "slow").replace(",", ".")) * 1000);
  if (text(form, "method") !== "GET") site.method = text(form, "method");
  if (text(form, "expect")) site.expect = text(form, "expect").split(/[\s,]+/).filter(Boolean).map(Number);
  return site;
}

// The uploaded file, if there is one, or what's wrong with it.
function readLogo(form) {
  const file = form.get("logo");
  if (typeof file !== "object" || !file?.size) return {};
  if (!LOGO_TYPES.includes(file.type)) return { problem: "The logo must be a PNG, JPEG, WebP or SVG." };
  if (file.size > MAX_LOGO_BYTES) return { problem: "Keep the logo under 200 KB." };
  return { file };
}

export async function handleManage(request, env, { access, defaults, themes, renderPreview, serveLogo, onChange }) {
  const url = new URL(request.url);
  const password = env.ADMIN_PASSWORD ?? "";
  const useAccess = Boolean(env.ACCESS_AUD);
  // With Cloudflare login on, the password is off. Otherwise an address that
  // Access doesn't cover, such as workers.dev, would still offer the weaker way in.
  if (useAccess && !hasAccess(access, env.ACCESS_AUD)) return send(pages.accessMissingPage(access?.aud), 403);
  if (!useAccess && password.length < MIN_PASSWORD_LENGTH) return send(pages.setupPage(password.length > 0, access?.aud), 503);

  const isPost = request.method === "POST";
  if (!isPost && request.method !== "GET" && request.method !== "HEAD") return new Response("Method not allowed", { status: 405 });
  let form;
  if (isPost) {
    // Stops other websites from submitting forms here on the owner's behalf.
    if (request.headers.get("Origin") !== url.origin) return new Response("This request came from another site.", { status: 403 });
    const length = request.headers.get("Content-Length");
    if (length === null || Number(length) > MAX_BODY_BYTES) return new Response("Too large", { status: 413 });
    try {
      form = await request.formData();
    } catch {
      return new Response("Bad request", { status: 400 });
    }
  }

  const db = env.DB;
  const now = Date.now();
  const [section = "", id, action, subId, subAction] = url.pathname.split("/").slice(2);
  await ensureSchema(db);

  if (!useAccess) {
    if (section === "login" && isPost) {
      const ip = request.headers.get("CF-Connecting-IP") ?? "local";
      if (!(await countAttempt(db, ip, now))) return send(pages.loginPage("Too many attempts. Try again in 15 minutes."), 429);
      if (!(await passwordMatches(String(form.get("password") ?? ""), password))) return send(pages.loginPage("That password isn't right."), 401);
      await clearAttempts(db, ip);
      return redirect("/manage", null, { "Set-Cookie": sessionCookie(await createSession(password, now), url) });
    }
    if (!(await isSignedIn(request, password, now))) return isPost ? redirect("/manage") : send(pages.loginPage(), 401);
    if (section === "logout" && isPost) return redirect("/manage", null, { "Set-Cookie": sessionCookie("", url) });
    if (section === "login") return redirect("/manage");
  }

  if (section === "app.js") return new Response(appJs, { headers: { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
  if (section === "cloudflare.png") return new Response(cloudflareCloud, { headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=86400" } });
  if (section === "live.json") return Response.json(await loadVersion(db, now), { headers: { "Cache-Control": "no-store" } });
  if (section === "update.json") {
    const latest = await latestVersion();
    return Response.json({ latest: isNewer(latest, version) ? latest : null }, { headers: { "Cache-Control": "private, max-age=3600" } });
  }
  if (section === "logo") return serveLogo(id);
  if (section === "preview") {
    const changes = isPost ? readLook(form) : {};
    // Half-typed values are left out, so the view never breaks while editing.
    if (isPost && lookProblem(changes, themes)) return new Response(lookProblem(changes, themes), { status: 422 });
    return new Response(await renderPreview(changes), { headers: { ...HEADERS } });
  }

  const settings = await loadSettings(db, defaults);
  const [open, recent] = await db.batch([
    db.prepare("SELECT COUNT(*) AS waiting FROM requests WHERE done = 0 AND seen = 0"),
    db.prepare("SELECT at, who, what FROM activity ORDER BY id DESC LIMIT 50"),
  ]);
  const { waiting } = open.results[0];
  const account = useAccess ? await accessEmail(access) : null;
  const ctx = { origin: url.origin, waiting, activity: recent.results, now, settings, account, audience: useAccess ? env.ACCESS_AUD.trim() : "", message: url.searchParams.get("message") };
  const log = (what) => logActivity(db, now, account ?? "", what);
  const route = { log, db, now, isPost, form, settings, ctx, id, action, subId, subAction, themes };
  const save = async (changes) => {
    await saveSettings(db, { ...settings, ...changes });
  };

  let response;
  if (section === "" && !isPost) response = await showSites(route);
  else if (section === "sites" && id) response = await sites(route, save);
  else if (section === "arrange" && isPost && !id) response = await arrange(route, save);
  else if (section === "folders" && isPost && !action) response = await folders(route, save);
  else if (section === "look" && !id) response = await look(route, save);
  else if (section === "incidents") response = await incidents(route);
  else if (section === "maintenance") response = await maintenance(route);
  else if (section === "update" && !id && !isPost) {
    const latest = await latestVersion();
    response = send(pages.updatePage(ctx, latest, isNewer(latest, version)));
  } else if (section === "alerts" && !id) response = await alerts({ ...route, env, url }, save);
  else if (section === "data") response = await data({ ...route, defaults, url });
  else if (section === "requests") response = await requests({ ...route, env, url }, save);
  if (isPost) onChange();
  return response ?? send(pages.notFoundPage(ctx), 404);
}

// Only used to show who is signed in, so a failed lookup isn't a problem.
async function accessEmail(access) {
  try {
    return (await access.getIdentity())?.email ?? "Cloudflare login";
  } catch {
    return "Cloudflare login";
  }
}

async function showSites({ db, ctx }) {
  const { sites, incidents, beats } = await loadStates(db);
  const statuses = Object.fromEntries(ctx.settings.sites.map(({ id }) => [id, siteStatus(id, sites[id], incidents)]));
  const charts = Object.fromEntries(Object.entries(sites).map(([id, s]) => [id, buildChart(s.recent)]));
  return send(pages.sitesPage(ctx, statuses, charts, beats));
}

// Sites are stored in the order they show, one folder after another.
const inOrder = (settings) => allGroups(settings).flatMap((g) => g.sites);

// Saves an arrangement made by dragging: [{ folder, ids }], in order. It comes
// from a page that may be a little old, so sites it doesn't mention keep their
// folder and go last, and ones it does but that are gone are skipped.
async function arrange({ log, settings, form }, save) {
  let groups;
  try {
    groups = JSON.parse(text(form, "groups"));
    if (!groups.every((g) => typeof g.folder === "string" && Array.isArray(g.ids))) throw new Error();
  } catch {
    return new Response("Not an arrangement", { status: 400 });
  }
  const left = new Map(settings.sites.map((s) => [s.id, s]));
  const known = new Set(folderNames(settings));
  const arranged = [];
  for (const { folder, ids } of groups) {
    for (const id of ids) {
      const site = left.get(id);
      if (!site) continue;
      left.delete(id);
      const { folder: old, ...rest } = site;
      // An unknown folder was renamed or deleted in the meantime.
      const to = known.has(folder) || folder === "" ? folder : old;
      arranged.push(to ? { ...rest, folder: to } : rest);
    }
  }
  const folders = [...new Set([...groups.map((g) => g.folder).filter((name) => known.has(name)), ...known])];
  const sites = inOrder({ sites: [...arranged, ...left.values()], folders });
  if (JSON.stringify([sites, folders]) !== JSON.stringify([settings.sites, settings.folders])) {
    await save({ sites, folders });
    await log("Rearranged the sites");
  }
  return new Response(null, { status: 204 });
}

async function folders({ log, settings, form, id }, save) {
  const names = folderNames(settings);
  const to = text(form, "name").replace(/\s+/g, " ").slice(0, MAX_FOLDER_NAME);
  if (id === "new") {
    // First, so it's in view and ready to drag sites into.
    if (to && !names.includes(to)) {
      await save({ folders: [to, ...names], sites: inOrder({ sites: settings.sites, folders: [to, ...names] }) });
      await log(`Added the folder ${to}`);
    }
    return redirect("/manage");
  }
  const name = text(form, "folder");
  if (!["rename", "delete"].includes(id) || !names.includes(name)) return null;
  const next = id === "delete" ? "" : to;
  if (id === "rename" && !next) return redirect("/manage");
  const sites = settings.sites.map((s) => {
    if (s.folder !== name) return s;
    const { folder, ...rest } = s;
    return next ? { ...rest, folder: next } : rest;
  });
  const left = [...new Set(names.map((n) => (n === name ? next : n)).filter(Boolean))];
  await save({ sites: inOrder({ sites, folders: left }), folders: left });
  await log(next ? `Renamed the folder ${name} to ${next}` : `Deleted the folder ${name}`);
  return redirect("/manage", "saved");
}

async function sites({ log, db, now, settings, ctx, isPost, form, id, action }, save) {
  const list = settings.sites;
  const isNew = id === "new" && !list.some((s) => s.id === "new");
  const index = list.findIndex((s) => s.id === id);
  if (!isNew && index < 0) return null;

  if (!isPost) {
    if (action) return null;
    const last = isNew ? null : (await loadStates(db)).beats[id];
    return send(pages.sitePage(ctx, isNew ? {} : list[index], { id: isNew ? undefined : id, last }));
  }

  if (action === "remove" && !isNew) {
    await save({ sites: list.filter((s) => s.id !== id) });
    await removeAsset(db, `site:${id}`);
    await db.prepare("DELETE FROM beats WHERE site_id = ?").bind(id).run();
    await log(`Removed the site ${list[index].name}`);
    return redirect("/manage", "removed");
  }
  if (action) return null;

  const site = readSite(form);
  site.id = isNew ? newSiteId(site.name, list) : id;
  const { file, problem: logoProblem } = readLogo(form);
  if (!isNew && list[index].logo) site.logo = list[index].logo;
  if (!isNew && list[index].folder) site.folder = list[index].folder;
  // Its last ping would be out of date if it ever goes back to pinging.
  if (!isNew && !isHeartbeat(site) && isHeartbeat(list[index]) && text(form, "action") !== "test") await db.prepare("DELETE FROM beats WHERE site_id = ?").bind(id).run();
  if (isHeartbeat(site)) site.key = (!form.has("newKey") && !isNew && list[index].key) || crypto.randomUUID().replaceAll("-", "");
  const options = { id: isNew ? undefined : id, lostFile: Boolean(file) };
  const problem = siteProblem(site) ?? logoProblem ?? (isNew && list.length >= MAX_SITES ? `The limit is ${MAX_SITES} sites.` : null);
  if (problem) return send(pages.sitePage({ ...ctx, problem }, { ...site, expect: text(form, "expect"), slow: text(form, "slow") }, options), 400);
  if (text(form, "action") === "test" && !isHeartbeat(site)) return send(pages.sitePage(ctx, site, { ...options, result: await probe(site) }));
  if (file) {
    await saveAsset(db, `site:${site.id}`, file);
    site.logo = now;
  } else if (form.has("removeLogo")) {
    await removeAsset(db, `site:${site.id}`);
    delete site.logo;
  }
  await save({ sites: inOrder({ sites: isNew ? [...list, site] : list.with(index, site), folders: settings.folders }) });
  await log(isNew ? `Added the site ${site.name}` : `Edited the site ${site.name}`);
  // Straight to the address it has to ping.
  const showKey = isHeartbeat(site) && site.key !== list[index]?.key;
  return showKey ? redirect(`/manage/sites/${site.id}`, "beat") : redirect("/manage", "saved");
}

function readLook(form) {
  return {
    title: text(form, "title"),
    description: text(form, "description"),
    theme: text(form, "theme"),
    timezone: text(form, "timezone"),
    accent: form.has("useAccent") ? text(form, "accent") : "",
    home: text(form, "home"),
    footer: text(form, "footer"),
    manageLink: form.has("manageLink"),
    visitorThemes: form.has("visitorThemes"),
    css: text(form, "css"),
    ...(form.has("removeLogo") && { logo: null }),
  };
}

async function look({ log, db, now, settings, ctx, isPost, form, themes }, save) {
  const list = Object.entries(themes).map(([id, { source, about }]) => ({ id, about, colors: variableDefaults(source), values: variableValues(source) }));
  if (!isPost) return send(pages.lookPage(ctx, settings, list));

  const values = readLook(form);
  const { file, problem: logoProblem } = readLogo(form);
  const problem = lookProblem(values, themes) ?? logoProblem;
  if (problem) return send(pages.lookPage({ ...ctx, problem }, { ...settings, ...values, logo: settings.logo }, list), 400);
  if (file) {
    await saveAsset(db, "logo", file);
    values.logo = now;
  } else if (form.has("removeLogo")) {
    await removeAsset(db, "logo");
  }
  await save(values);
  const labels = { title: "name", description: "description", theme: "theme", timezone: "time zone", accent: "color", home: "website link", footer: "footer text", manageLink: "Manage link", visitorThemes: "visitor settings", css: "custom CSS", logo: "logo" };
  const changed = [...new Set(Object.keys(values).filter((key) => values[key] !== settings[key]).map((key) => labels[key]))];
  if (changed.length) await log(`Changed the ${changed.join(", ")}`);
  return redirect("/manage/look", "saved");
}

async function alerts({ log, db, env, url, settings, ctx, isPost, form }, save) {
  const show = async (values, problem, status = 200) => {
    const { results } = await db.prepare("SELECT id, site_id, started_at, ended_at, told, alert_problem FROM incidents WHERE site_id != '' ORDER BY id DESC LIMIT 10").all();
    return send(pages.alertsPage({ ...ctx, problem }, values, results, channelsIn(settings.alerts) > 0), status);
  };
  if (!isPost) return show(settings.alerts);
  const values = { emailTo: text(form, "emailTo"), emailFrom: text(form, "emailFrom"), webhook: text(form, "webhook"), recovery: form.has("recovery"), address: url.origin };
  const problem = requestsProblem(values);
  if (problem) return show(values, problem, 400);
  await save({ alerts: values });
  await log(channelsIn(values) ? "Changed the alerts" : "Turned alerts off");
  if (text(form, "action") !== "test") return redirect("/manage/alerts", "saved-alerts");
  if (channelsIn(values) === 0) return show(values, "Saved. Add a webhook or an email to send a test.", 400);
  const problems = await deliver(env, { ...settings, alerts: values }, TEST_ALERT);
  return problems.length ? show(values, `Saved, but the test failed. ${problems.join(" ")}`, 502) : redirect("/manage/alerts", "sent");
}

async function data({ log, db, now, settings, ctx, isPost, form, id, action, defaults, url }) {
  if (action) return null;
  if (id === "export" && !isPost) {
    const name = `uplight-${dayToText(dayOf(now, settings.timezone))}.json`;
    return new Response(JSON.stringify({ exportedAt: new Date(now).toISOString(), settings, ...(await exportAll(db)) }, null, 2), {
      headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" },
    });
  }
  if (id) return null;

  const today = dayOf(now, settings.timezone);
  const show = async (values, problem) => {
    const counts = await db.prepare("SELECT (SELECT COUNT(*) FROM days) AS days, (SELECT COUNT(*) FROM incidents) AS incidents, (SELECT COUNT(*) FROM requests) AS requests").first();
    const { sites } = buildSites(settings, await loadForPage(db, now, defaults), now);
    const removed = Number(url.searchParams.get("days") ?? 0);
    return send(pages.dataPage({ ...ctx, problem }, { sites, counts, values, today: dayToText(today), removed }), problem ? 400 : 200);
  };
  if (!isPost) return show({ site: "", from: dayToText(today), to: dayToText(today), incidents: true });

  const values = { site: text(form, "site"), from: text(form, "from"), to: text(form, "to"), incidents: form.has("incidents") };
  const from = textToDay(values.from);
  const to = textToDay(values.to);
  const problem =
    values.site !== "*" && !settings.sites.some((s) => s.id === values.site) ? "Choose a site."
    : Number.isNaN(from) || Number.isNaN(to) ? "Enter both dates."
    : to < from ? "The last day must be on or after the first."
    : to > today ? "The last day can't be in the future."
    : !form.has("sure") ? "Tick the box to confirm. Removed data can't be brought back."
    : null;
  if (problem) return show(values, problem);
  const count = await removeData(db, {
    siteIds: values.site === "*" ? settings.sites.map((s) => s.id) : [values.site],
    from, to, today, incidents: values.incidents,
    incidentsFrom: fromInput(`${values.from}T00:00`, settings.timezone),
    incidentsTo: fromInput(`${dayToText(to + 1)}T00:00`, settings.timezone),
  });
  const which = values.site === "*" ? "all sites" : settings.sites.find((s) => s.id === values.site).name;
  await log(`Removed data for ${which}, ${values.from === values.to ? values.from : `${values.from} to ${values.to}`}`);
  return new Response(null, { status: 303, headers: { Location: `/manage/data?days=${count}`, "Cache-Control": "no-store" } });
}

async function requests({ log, db, now, url, env, settings, ctx, isPost, form, id, action }, save) {
  if (action) return null;
  if (!id) {
    if (isPost) return null;
    const area = Object.hasOwn(AREAS, url.searchParams.get("in") ?? "") ? url.searchParams.get("in") : "inbox";
    const filters = {
      area,
      search: (url.searchParams.get("q") ?? "").trim().slice(0, 100),
      about: url.searchParams.get("about") ?? "",
      unread: url.searchParams.has("unread"),
      before: Number(url.searchParams.get("before")) || 0,
    };
    return send(pages.requestsPage(ctx, filters, await findRequests(db, filters)));
  }
  if (id === "settings") {
    if (!isPost) return send(pages.requestSettingsPage(ctx, settings.requests));
    const values = { open: form.has("open"), emailTo: text(form, "emailTo"), emailFrom: text(form, "emailFrom"), webhook: text(form, "webhook"), keepDays: Object.fromEntries(Object.keys(AREAS).map((area) => [area, Number(text(form, `keep-${area}`))])) };
    const problem = requestsProblem(values);
    if (problem) return send(pages.requestSettingsPage({ ...ctx, problem }, values), 400);
    await save({ requests: values });
    await log("Changed the request form or forwarding");
    if (text(form, "action") !== "test") return redirect("/manage/requests/settings", "saved");
    const saved = { ...ctx, settings: { ...settings, requests: values } };
    if (!values.emailTo && !values.webhook) return send(pages.requestSettingsPage({ ...saved, problem: "Saved. Add an email or a webhook to send a test." }, values), 400);
    const problems = await forward(env, saved.settings, { id: newCode(), about: "a test", email: "", message: "This is a test from your status page. Forwarding works.", sentAt: new Date().toISOString(), isTest: true }, url.origin);
    return problems.length
      ? send(pages.requestSettingsPage({ ...saved, problem: `Saved, but the test failed. ${problems.join(" ")}` }, values), 502)
      : redirect("/manage/requests/settings", "sent");
  }
  const code = id.toUpperCase();
  const item = await db.prepare("SELECT * FROM requests WHERE code = ?").bind(code).first();
  if (!item) return null;
  if (!isPost) {
    if (!item.seen) {
      await db.prepare("UPDATE requests SET seen = 1 WHERE id = ?").bind(item.id).run();
      if (item.done === AREAS.inbox) ctx.waiting--;
    }
    return send(pages.requestPage(ctx, item, Object.keys(AREAS).find((area) => AREAS[area] === item.done)));
  }
  const choice = text(form, "action");
  const from = text(form, "from");
  const back = Object.hasOwn(AREAS, from) && from !== "inbox" ? `/manage/requests?in=${from}&` : "/manage/requests?";
  if (choice === "unread") {
    await db.prepare("UPDATE requests SET seen = 0 WHERE id = ?").bind(item.id).run();
    return new Response(null, { status: 303, headers: { Location: back.slice(0, -1), "Cache-Control": "no-store" } });
  }
  if (choice === "remove") {
    await db.prepare("DELETE FROM requests WHERE id = ?").bind(item.id).run();
    await log(`Deleted request ${code}`);
  } else if (Object.hasOwn(AREAS, choice)) {
    await db.prepare("UPDATE requests SET done = ?, moved_at = ? WHERE id = ?").bind(AREAS[choice], now, item.id).run();
    await log(`Moved request ${code} to ${choice[0].toUpperCase() + choice.slice(1)}`);
  } else return null;
  return new Response(null, { status: 303, headers: { Location: `${back}message=${choice === "remove" ? "removed" : `to-${choice}`}`, "Cache-Control": "no-store" } });
}

function readPost(form, settings) {
  const known = new Set(settings.sites.map((s) => s.id));
  return { title: text(form, "title"), impact: text(form, "impact"), sites: form.getAll("sites").filter((s) => known.has(s)), started: text(form, "started"), message: text(form, "message") };
}

const postProblem = ({ title, impact, sites }, started, now) =>
  !title || title.length > 120 ? "Enter a title of up to 120 characters."
  : !["slow", "down"].includes(impact) ? "Choose how bad it is."
  : sites.length === 0 ? "Choose at least one affected site."
  : Number.isNaN(started) ? "Enter a valid start."
  : started > now ? "The start can't be in the future."
  : null;

async function incidents({ log, db, now, settings, ctx, isPost, form, id, action, subId, subAction }) {
  if (!id) {
    if (isPost) return null;
    const { results } = await db.prepare("SELECT * FROM incidents ORDER BY id DESC LIMIT 100").all();
    return send(pages.incidentsPage(ctx, results, now));
  }
  const tz = settings.timezone;
  if (id === "new") {
    if (action) return null;
    if (!isPost) return send(pages.postPage(ctx, { impact: "down", sites: [], started: toInput(now, tz) }));
    const values = readPost(form, settings);
    const started = values.started === toInput(now, tz) ? now : fromInput(values.started, tz);
    const problem = postProblem(values, started, now) ?? (values.message.length > 1000 ? "Keep the message under 1,000 characters." : null);
    if (problem) return send(pages.postPage({ ...ctx, problem }, values), 400);
    const { id: newId } = await db.prepare("INSERT INTO incidents (site_id, reason, started_at, title, impact, site_ids) VALUES ('', '', ?, ?, ?, ?) RETURNING id")
      .bind(started, values.title, values.impact, JSON.stringify(values.sites)).first();
    if (values.message) await db.prepare("INSERT INTO updates (incident_id, posted_at, message) VALUES (?, ?, ?)").bind(newId, now, values.message).run();
    await log(`Posted the incident "${values.title}"`);
    return redirect(`/manage/incidents/${newId}`, "incident");
  }
  const incident = await db.prepare("SELECT * FROM incidents WHERE id = ?").bind(id).first();
  if (!incident) return null;
  const path = `/manage/incidents/${incident.id}`;
  const isPosted = incident.site_id === "";
  const where = isPosted ? `"${incident.title}"` : (settings.sites.find((s) => s.id === incident.site_id)?.name ?? incident.site_id);
  const show = async (problem, draft) => {
    const { results } = await db.prepare("SELECT * FROM updates WHERE incident_id = ? ORDER BY id DESC").bind(incident.id).all();
    return send(pages.incidentPage({ ...ctx, problem }, incident, results, draft), problem ? 400 : 200);
  };
  if (!isPost) return action ? null : show();

  if (action === "remove") {
    await db.batch([
      db.prepare("DELETE FROM updates WHERE incident_id = ?").bind(incident.id),
      db.prepare("DELETE FROM incidents WHERE id = ?").bind(incident.id),
    ]);
    await log(`Removed an incident for ${where}`);
    return redirect("/manage/incidents", "removed");
  }
  if (action === "updates" && subAction === "remove") {
    await db.prepare("DELETE FROM updates WHERE id = ? AND incident_id = ?").bind(subId, incident.id).run();
    await log(`Removed an update for ${where}`);
    return redirect(path, "removed");
  }
  if (action === "updates" && !subId) {
    const message = text(form, "message");
    const resolve = isPosted && incident.ended_at === null && text(form, "action") === "resolve";
    if ((!message && !resolve) || message.length > 1000) return show("Write an update of up to 1,000 characters.", { message });
    if (message) await db.prepare("INSERT INTO updates (incident_id, posted_at, message) VALUES (?, ?, ?)").bind(incident.id, now, message).run();
    if (resolve) {
      await db.prepare("UPDATE incidents SET ended_at = ? WHERE id = ? AND ended_at IS NULL").bind(now, incident.id).run();
      await log(`Resolved ${where}`);
      return redirect(path, "resolved");
    }
    await log(`Posted an update for ${where}`);
    return redirect(path, "posted");
  }
  if (action) return null;

  const draft = { ...(isPosted && readPost(form, settings)), reason: text(form, "reason"), started: text(form, "started"), ended: text(form, "ended") };
  // Inputs have no seconds, so an untouched time keeps its exact stored value.
  const read = (value, stored) => (value === toInput(stored, settings.timezone) ? stored : fromInput(value, settings.timezone));
  const started = read(draft.started, incident.started_at);
  const ended = incident.ended_at ? read(draft.ended, incident.ended_at) : null;
  if (!isPosted && (!draft.reason || draft.reason.length > 200)) return show("Enter a reason of up to 200 characters.", draft);
  if (Number.isNaN(started) || Number.isNaN(ended)) return show("Enter a valid date and time.", draft);
  if (isPosted && postProblem(draft, started, now)) return show(postProblem(draft, started, now), draft);
  if (started > (ended ?? now)) return show(ended ? "The end must come after the start." : "The start can't be in the future.", draft);
  // Leaves ended_at alone while ongoing, in case a check closes it meanwhile.
  await db.prepare("UPDATE incidents SET reason = ?, started_at = ?, ended_at = COALESCE(?, ended_at), title = ?, impact = ?, site_ids = ? WHERE id = ?")
    .bind(...(isPosted ? ["", started, ended, draft.title, draft.impact, JSON.stringify(draft.sites)] : [draft.reason, started, ended, "", "", "[]"]), incident.id).run();
  await log(`Edited an incident for ${where}`);
  return redirect(path, "saved");
}

async function maintenance({ log, db, now, settings, ctx, isPost, form, id, action }) {
  const tz = settings.timezone;
  if (!id) {
    if (isPost) return null;
    const { results } = await db.prepare("SELECT * FROM maintenance ORDER BY starts_at DESC LIMIT 100").all();
    return send(pages.maintenancePage(ctx, results, now));
  }
  const isNew = id === "new";
  const item = isNew ? null : await db.prepare("SELECT * FROM maintenance WHERE id = ?").bind(id).first();
  if (!isNew && !item) return null;

  if (!isPost) {
    if (action) return null;
    const values = isNew
      ? { sites: [], lead: 7 }
      : { title: item.title, details: item.details, starts: toInput(item.starts_at, tz), ends: toInput(item.ends_at, tz), sites: JSON.parse(item.site_ids), lead: item.lead_days };
    return send(pages.maintenanceForm(ctx, values, item?.id));
  }
  if (action === "remove" && item) {
    await db.prepare("DELETE FROM maintenance WHERE id = ?").bind(item.id).run();
    await log(`Removed the maintenance "${item.title}"`);
    return redirect("/manage/maintenance", "removed");
  }
  if (action === "end" && item) {
    await db.prepare("UPDATE maintenance SET ends_at = ?1 WHERE id = ?2 AND starts_at <= ?1 AND ends_at > ?1").bind(now, item.id).run();
    await log(`Ended the maintenance "${item.title}" early`);
    return redirect("/manage/maintenance", "ended");
  }
  if (action) return null;

  const known = new Set(settings.sites.map((s) => s.id));
  const values = {
    title: text(form, "title"), details: text(form, "details"), starts: text(form, "starts"), ends: text(form, "ends"),
    sites: form.getAll("sites").filter((s) => known.has(s)),
    lead: Number(text(form, "lead")),
  };
  const starts = fromInput(values.starts, tz);
  const ends = fromInput(values.ends, tz);
  const problem =
    !values.title || values.title.length > 120 ? "Enter a title of up to 120 characters."
    : values.details.length > 1000 ? "Keep the details under 1,000 characters."
    : Number.isNaN(starts) || Number.isNaN(ends) ? "Enter a valid start and end."
    : ends <= starts ? "The end must come after the start."
    : !LEAD_DAYS.includes(values.lead) ? "Choose when the banner appears."
    : null;
  if (problem) return send(pages.maintenanceForm({ ...ctx, problem }, values, item?.id), 400);
  const row = [values.title, values.details, starts, ends, JSON.stringify(values.sites), values.lead];
  if (isNew) await db.prepare("INSERT INTO maintenance (title, details, starts_at, ends_at, site_ids, lead_days) VALUES (?, ?, ?, ?, ?, ?)").bind(...row).run();
  else await db.prepare("UPDATE maintenance SET title = ?, details = ?, starts_at = ?, ends_at = ?, site_ids = ?, lead_days = ? WHERE id = ?").bind(...row, item.id).run();
  await log(`${isNew ? "Scheduled" : "Edited"} the maintenance "${values.title}"`);
  return redirect("/manage/maintenance", "saved");
}
