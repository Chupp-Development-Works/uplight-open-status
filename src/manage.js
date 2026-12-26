import { clearAttempts, countAttempt, createSession, hasAccess, isSignedIn, MIN_PASSWORD_LENGTH, passwordMatches, sessionCookie } from "./auth.js";
import { probe } from "./check.js";
import { lookProblem, MAX_SITES, newSiteId, siteProblem } from "./config.js";
import * as pages from "./manage-pages.js";
import { ensureSchema, loadSettings, saveSettings } from "./store.js";
import { fromInput, toInput } from "./time.js";

const MAX_BODY_BYTES = 64 * 1024;

const HEADERS = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "no-store",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  "X-Content-Type-Options": "nosniff",
  // "same-origin" keeps the Origin header on form posts, which is checked below.
  "Referrer-Policy": "same-origin",
};
const send = (page, status = 200, headers = {}) => new Response(page.text, { status, headers: { ...HEADERS, ...headers } });
const redirect = (path, message, headers = {}) =>
  new Response(null, { status: 303, headers: { Location: message ? `${path}?message=${message}` : path, "Cache-Control": "no-store", ...headers } });

const text = (form, name) => String(form.get(name) ?? "").replace(/\r\n/g, "\n").trim();

function readSite(form) {
  const site = { name: text(form, "name"), url: text(form, "url") };
  if (text(form, "link")) site.link = text(form, "link");
  if (text(form, "method") !== "GET") site.method = text(form, "method");
  if (text(form, "expect")) site.expect = text(form, "expect").split(/[\s,]+/).filter(Boolean).map(Number);
  return site;
}

export async function handleManage(request, env, { access, defaults, themes, renderPublic, onChange }) {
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

  const settings = await loadSettings(db, defaults);
  const ctx = { settings, account: useAccess ? await accessEmail(access) : null, message: url.searchParams.get("message") };
  const route = { db, now, isPost, form, settings, ctx, id, action, subId, subAction, themes };
  const save = async (changes) => {
    await saveSettings(db, { ...settings, ...changes });
  };

  let response;
  if (section === "" && !isPost) response = await showSites(route);
  else if (section === "sites" && id) response = await sites(route, save);
  else if (section === "look" && !id) response = await look(route, save);
  else if (section === "incidents") response = await incidents(route);
  else if (section === "maintenance") response = await maintenance(route);
  else if (section === "preview" && !isPost && Object.hasOwn(themes, id ?? "")) {
    return new Response(await renderPublic(id), { headers: { "Content-Type": HEADERS["Content-Type"], "Cache-Control": "no-store" } });
  }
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
  const state = await db.prepare("SELECT sites FROM state WHERE id = 1").first();
  return send(pages.sitesPage(ctx, state ? JSON.parse(state.sites) : {}));
}

async function sites({ settings, ctx, isPost, form, id, action }, save) {
  const list = settings.sites;
  const isNew = id === "new" && !list.some((s) => s.id === "new");
  const index = list.findIndex((s) => s.id === id);
  if (!isNew && index < 0) return null;

  if (!isPost) return action ? null : send(pages.sitePage(ctx, isNew ? {} : list[index], { id: isNew ? undefined : id }));

  if (action === "remove" && !isNew) {
    await save({ sites: list.filter((s) => s.id !== id) });
    return redirect("/manage", "removed");
  }
  if (action === "move" && !isNew) {
    const to = index + (text(form, "by") === "-1" ? -1 : 1);
    if (to >= 0 && to < list.length) {
      const moved = [...list];
      [moved[index], moved[to]] = [moved[to], moved[index]];
      await save({ sites: moved });
    }
    return redirect("/manage");
  }
  if (action) return null;

  const site = readSite(form);
  site.id = isNew ? newSiteId(site.name, list) : id;
  const options = { id: isNew ? undefined : id };
  const problem = siteProblem(site) ?? (isNew && list.length >= MAX_SITES ? `The limit is ${MAX_SITES} sites.` : null);
  if (problem) return send(pages.sitePage({ ...ctx, problem }, { ...site, expect: text(form, "expect") }, options), 400);
  if (text(form, "action") === "test") return send(pages.sitePage(ctx, site, { ...options, result: await probe(site) }));
  await save({ sites: isNew ? [...list, site] : list.with(index, site) });
  return redirect("/manage", "saved");
}

async function look({ settings, ctx, isPost, form, themes }, save) {
  const names = Object.keys(themes);
  if (!isPost) return send(pages.lookPage(ctx, settings, names));
  const values = Object.fromEntries(["title", "description", "theme", "timezone"].map((name) => [name, text(form, name)]));
  const problem = lookProblem(values, themes);
  if (problem) return send(pages.lookPage({ ...ctx, problem }, values, names), 400);
  await save(values);
  return redirect("/manage/look", "saved");
}

async function incidents({ db, now, settings, ctx, isPost, form, id, action, subId, subAction }) {
  if (!id) {
    if (isPost) return null;
    const { results } = await db.prepare("SELECT * FROM incidents ORDER BY id DESC LIMIT 100").all();
    return send(pages.incidentsPage(ctx, results, now));
  }
  const incident = await db.prepare("SELECT * FROM incidents WHERE id = ?").bind(id).first();
  if (!incident) return null;
  const path = `/manage/incidents/${incident.id}`;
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
    return redirect("/manage/incidents", "removed");
  }
  if (action === "updates" && subAction === "remove") {
    await db.prepare("DELETE FROM updates WHERE id = ? AND incident_id = ?").bind(subId, incident.id).run();
    return redirect(path, "removed");
  }
  if (action === "updates" && !subId) {
    const message = text(form, "message");
    if (!message || message.length > 1000) return show("Write an update of up to 1,000 characters.", { message });
    await db.prepare("INSERT INTO updates (incident_id, posted_at, message) VALUES (?, ?, ?)").bind(incident.id, now, message).run();
    return redirect(path, "posted");
  }
  if (action) return null;

  const draft = { reason: text(form, "reason"), started: text(form, "started"), ended: text(form, "ended") };
  // Inputs have no seconds, so an untouched time keeps its exact stored value.
  const read = (value, stored) => (value === toInput(stored, settings.timezone) ? stored : fromInput(value, settings.timezone));
  const started = read(draft.started, incident.started_at);
  const ended = incident.ended_at ? read(draft.ended, incident.ended_at) : null;
  if (!draft.reason || draft.reason.length > 200) return show("Enter a reason of up to 200 characters.", draft);
  if (Number.isNaN(started) || Number.isNaN(ended)) return show("Enter a valid date and time.", draft);
  if (started > (ended ?? now)) return show(ended ? "The end must come after the start." : "The start can't be in the future.", draft);
  // Leaves ended_at alone while ongoing, in case a check closes it meanwhile.
  await db.prepare("UPDATE incidents SET reason = ?, started_at = ?, ended_at = COALESCE(?, ended_at) WHERE id = ?")
    .bind(draft.reason, started, ended, incident.id).run();
  return redirect(path, "saved");
}

async function maintenance({ db, now, settings, ctx, isPost, form, id, action }) {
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
      ? { sites: [] }
      : { title: item.title, details: item.details, starts: toInput(item.starts_at, tz), ends: toInput(item.ends_at, tz), sites: JSON.parse(item.site_ids) };
    return send(pages.maintenanceForm(ctx, values, item?.id));
  }
  if (action === "remove" && item) {
    await db.prepare("DELETE FROM maintenance WHERE id = ?").bind(item.id).run();
    return redirect("/manage/maintenance", "removed");
  }
  if (action === "end" && item) {
    await db.prepare("UPDATE maintenance SET ends_at = ?1 WHERE id = ?2 AND starts_at <= ?1 AND ends_at > ?1").bind(now, item.id).run();
    return redirect("/manage/maintenance", "ended");
  }
  if (action) return null;

  const known = new Set(settings.sites.map((s) => s.id));
  const values = {
    title: text(form, "title"), details: text(form, "details"), starts: text(form, "starts"), ends: text(form, "ends"),
    sites: form.getAll("sites").filter((s) => known.has(s)),
  };
  const starts = fromInput(values.starts, tz);
  const ends = fromInput(values.ends, tz);
  const problem =
    !values.title || values.title.length > 120 ? "Enter a title of up to 120 characters."
    : values.details.length > 1000 ? "Keep the details under 1,000 characters."
    : Number.isNaN(starts) || Number.isNaN(ends) ? "Enter a valid start and end."
    : ends <= starts ? "The end must come after the start."
    : null;
  if (problem) return send(pages.maintenanceForm({ ...ctx, problem }, values, item?.id), 400);
  const row = [values.title, values.details, starts, ends, JSON.stringify(values.sites)];
  if (isNew) await db.prepare("INSERT INTO maintenance (title, details, starts_at, ends_at, site_ids) VALUES (?, ?, ?, ?, ?)").bind(...row).run();
  else await db.prepare("UPDATE maintenance SET title = ?, details = ?, starts_at = ?, ends_at = ?, site_ids = ? WHERE id = ?").bind(...row, item.id).run();
  return redirect("/manage/maintenance", "saved");
}
