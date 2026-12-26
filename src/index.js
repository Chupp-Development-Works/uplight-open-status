import themes from "../themes/index.js";
import userConfig from "../uplight.config.js";
import sansFont from "./fonts/sans.woff2";
import serifFont from "./fonts/serif.woff2";
import { applyResults, probeAll } from "./check.js";
import { validateConfig } from "./config.js";
import { uplightIcon } from "./icon.js";
import { handleManage } from "./manage.js";
import { renderStatus } from "./render.js";
import { handleRequest } from "./requests.js";
import { DAY_MS, ensureSchema, loadForCheck, loadForPage, loadSettings, saveCheck } from "./store.js";
import { buildView } from "./view.js";

const FONTS = { "/fonts/sans.woff2": sansFont, "/fonts/serif.woff2": serifFont };

const defaults = validateConfig(userConfig, themes);

const PAGE_CACHE_MS = 15_000;
let page = { html: "", builtAt: 0 };

async function runChecks(db, at) {
  await ensureSchema(db);
  const day = Math.floor(at / DAY_MS);
  const before = await loadForCheck(db, day, at, defaults);
  if (at <= before.checkedAt) return; // Cron can deliver the same minute twice.

  const { sites } = before.settings;
  const paused = sites.map((s) => s.id).filter((id) => before.paused.has(id));
  const results = await probeAll(sites.filter((s) => !before.paused.has(s.id)));
  await saveCheck(db, { at, day, ...applyResults(before, results, paused, at) });
}

// `changes` are unsaved settings, for the live view at /manage.
async function renderPublic(db, now, changes) {
  const data = await loadForPage(db, now, defaults);
  const settings = { ...data.settings, ...changes };
  return renderStatus(themes, settings, buildView(settings, data, now), { preview: Boolean(changes) });
}

async function getPage(db) {
  const now = Date.now();
  // Keeps a rush of visitors during an outage from rebuilding the page each time.
  if (now - page.builtAt > PAGE_CACHE_MS) {
    page = { html: await renderPublic(db, now), builtAt: now };
  }
  return page.html;
}

async function serveLogo(db) {
  const logo = await db.prepare("SELECT type, data FROM assets WHERE name = 'logo'").first();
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
    await runChecks(env.DB, controller.scheduledTime);
  },

  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    if (pathname === "/manage" || pathname.startsWith("/manage/")) {
      return handleManage(request, env, {
        access: ctx.access,
        defaults,
        themes,
        renderPreview: (changes) => renderPublic(env.DB, Date.now(), changes),
        onChange: () => {
          page.builtAt = 0;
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
    if (pathname !== "/" && pathname !== "/brand/logo") return new Response("Not found", { status: 404 });
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
    }
    await ensureSchema(env.DB);
    if (pathname === "/brand/logo") return serveLogo(env.DB);
    return new Response(await getPage(env.DB), {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "public, max-age=15",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
      },
    });
  },
};
