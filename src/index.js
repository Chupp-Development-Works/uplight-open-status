import themes from "../themes/index.js";
import userConfig from "../uplight.config.js";
import sansFont from "./fonts/sans.woff2";
import serifFont from "./fonts/serif.woff2";
import bannerJs from "./banner.client.js";
import liveJs from "./live.client.js";
import { sendAlerts } from "./alerts.js";
import { badge } from "./badge.js";
import { applyResults, checkBeat, probeAll } from "./check.js";
import { isHeartbeat, validateConfig } from "./config.js";
import { uplightIcon } from "./icon.js";
import { handleManage } from "./manage.js";
import { renderDayPage, renderStatus } from "./render.js";
import { handleRequest } from "./requests.js";
import { deleteOldRequests, ensureSchema, loadCounts, loadForPage, loadPlan, loadSettings, saveBeat, saveCheck } from "./store.js";
import { dayOf, textToDay } from "./time.js";
import { buildDay, buildFeed, buildView } from "./view.js";
import { readChoice } from "./visitor.js";

const FONTS = { "/fonts/sans.woff2": sansFont, "/fonts/serif.woff2": serifFont };

const defaults = validateConfig(userConfig, themes);

const PAGE_CACHE_MS = 15_000;
// The data behind the page, and the page as built for each look visitors chose.
let page = { data: null, html: new Map(), builtAt: 0 };
let feed = { data: null, text: "", builtAt: 0 };

async function runChecks(env, at) {
  const db = env.DB;
  await ensureSchema(db);
  const plan = await loadPlan(db, at, defaults);
  if (at <= plan.checkedAt) return; // Cron can deliver the same minute twice.

  const { sites, timezone, requests } = plan.settings;
  // Once an hour is plenty for something measured in days.
  if (Math.floor(at / 60_000) % 60 === 0) await deleteOldRequests(db, at, requests.keepDays);
  const paused = sites.map((s) => s.id).filter((id) => plan.paused.has(id));
  const active = sites.filter((s) => !plan.paused.has(s.id));
  const results = await probeAll(active.filter((s) => !isHeartbeat(s)));
  for (const site of active.filter(isHeartbeat)) {
    const result = checkBeat(site, plan.beats[site.id], at);
    if (result) results[site.id] = result;
  }
  const limits = Object.fromEntries(sites.filter((s) => s.slowMs).map((s) => [s.id, s.slowMs]));
  const day = dayOf(at, timezone);
  const outcome = applyResults(await loadCounts(db, day), results, paused, at, limits);
  await saveCheck(db, { at, day, ...outcome });
  await sendAlerts(env, plan.settings, outcome.sites, at);
}

// The live view at /manage. `changes` are unsaved settings.
async function renderPreview(db, now, changes) {
  const data = await loadForPage(db, now, defaults);
  const settings = { ...data.settings, ...changes };
  return renderStatus(themes, settings, buildView(settings, data, now));
}

async function getPage(db, request) {
  const now = Date.now();
  // Keeps a rush of visitors during an outage from rebuilding the page each time.
  if (now - page.builtAt > PAGE_CACHE_MS) {
    page = { data: await loadForPage(db, now, defaults), html: new Map(), builtAt: now };
  }
  const { data, html, builtAt } = page;
  const { settings } = data;
  const choice = readChoice(request, settings, themes);
  const key = `${choice.theme}.${choice.mode}`;
  if (!html.has(key)) html.set(key, renderStatus(themes, settings, buildView(settings, data, builtAt), { script: liveJs, choice }));
  return html.get(key);
}

async function getFeed(db, origin) {
  const now = Date.now();
  if (now - feed.builtAt > PAGE_CACHE_MS) {
    const data = await loadForPage(db, now, defaults);
    const built = buildFeed(data.settings, data, now, `${origin}/`);
    feed = { data: built, text: JSON.stringify(built), builtAt: now };
  }
  return feed;
}

// A ping from something that Uplight can't reach. The key in the address is the
// only thing that says who it's from.
async function takeBeat(db, key) {
  const site = (await loadSettings(db, defaults)).sites.find((s) => isHeartbeat(s) && s.key === key);
  if (!site) return new Response("Unknown address\n", { status: 404 });
  await saveBeat(db, site.id, Date.now());
  return new Response("OK\n", { headers: { "Cache-Control": "no-store" } });
}

async function getDay(db, [text, siteId], request) {
  const now = Date.now();
  const data = await loadForPage(db, now, defaults);
  const view = buildDay(data.settings, data, textToDay(text), now, siteId);
  return view && renderDayPage(themes, data.settings, view, liveJs, readChoice(request, data.settings, themes));
}

async function serveLogo(db, siteId) {
  const logo = await db.prepare("SELECT type, data FROM assets WHERE name = ?").bind(siteId ? `site:${siteId}` : "logo").first();
  if (!logo) return new Response("Not found", { status: 404 });
  return new Response(Uint8Array.from(atob(logo.data), (c) => c.charCodeAt(0)), {
    headers: {
      "Content-Type": logo.type,
      "Cache-Control": "public, max-age=31536000, immutable", // The address changes with each upload.
      "X-Content-Type-Options": "nosniff",
      // An SVG can hold scripts. This stops them if someone opens it directly.
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    },
  });
}

export default {
  async scheduled(controller, env) {
    await runChecks(env, controller.scheduledTime);
  },

  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    if (pathname === "/manage" || pathname.startsWith("/manage/")) {
      return handleManage(request, env, {
        access: ctx.access,
        defaults,
        themes,
        serveLogo: (siteId) => serveLogo(env.DB, siteId),
        renderPreview: (changes) => renderPreview(env.DB, Date.now(), changes),
        onChange: () => {
          page.builtAt = feed.builtAt = 0;
        },
      });
    }
    if (pathname === "/request") {
      await ensureSchema(env.DB);
      return handleRequest(request, env, ctx, { settings: await loadSettings(env.DB, defaults), themes });
    }
    if (Object.hasOwn(FONTS, pathname)) {
      return new Response(FONTS[pathname], { headers: { "Content-Type": "font/woff2", "Cache-Control": "public, max-age=31536000, immutable" } });
    }
    if (pathname === "/favicon.ico") {
      // The owner's logo comes first. Ours is only for pages without one.
      await ensureSchema(env.DB);
      const logo = await serveLogo(env.DB);
      const response = logo.ok ? logo : new Response(uplightIcon("up"), { headers: { "Content-Type": "image/svg+xml" } });
      response.headers.set("Cache-Control", "public, max-age=300");
      return response;
    }
    // Open to every website, so they can show a banner or read the status.
    if (pathname === "/banner.js") {
      return new Response(bannerJs, { headers: { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "public, max-age=3600", "Access-Control-Allow-Origin": "*" } });
    }
    if (pathname === "/status.json") {
      await ensureSchema(env.DB);
      return new Response((await getFeed(env.DB, new URL(request.url).origin)).text, {
        headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=60", "Access-Control-Allow-Origin": "*" },
      });
    }
    const badgeOf = pathname.match(/^\/badge(?:\/([a-z0-9-]{1,60}))?\.svg$/);
    if (badgeOf) {
      await ensureSchema(env.DB);
      const { data } = await getFeed(env.DB, new URL(request.url).origin);
      const site = data.sites.find((s) => s.id === badgeOf[1]);
      if (badgeOf[1] && !site) return new Response("Not found", { status: 404 });
      // An old answer is no answer.
      const status = site && data.status !== "delayed" ? site.status : data.status;
      return new Response(badge(site?.name ?? data.title, status), {
        headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=60", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox" },
      });
    }
    const beat = pathname.match(/^\/beat\/([0-9a-f]{32})$/)?.[1];
    if (beat) {
      await ensureSchema(env.DB);
      return takeBeat(env.DB, beat);
    }
    const day = pathname.match(/^\/day\/([\d-]{10})(?:\/([a-z0-9-]{1,60}))?$/)?.slice(1);
    const logoOf = pathname.match(/^\/brand\/logo\/([a-z0-9-]{1,60})$/)?.[1];
    if (pathname !== "/" && pathname !== "/brand/logo" && !logoOf && !day) return new Response("Not found", { status: 404 });
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
    }
    await ensureSchema(env.DB);
    if (pathname === "/brand/logo" || logoOf) return serveLogo(env.DB, logoOf);
    const html = day ? await getDay(env.DB, day, request) : await getPage(env.DB, request);
    if (!html) return new Response("There is no history for that day.", { status: 404 });
    return new Response(html, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "private, max-age=15",
        Vary: "Cookie", // It can hold a theme the visitor picked.
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
      },
    });
  },
};
