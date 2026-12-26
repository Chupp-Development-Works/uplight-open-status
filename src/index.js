import themes from "../themes/index.js";
import userConfig from "../uplight.config.js";
import { applyResults, probeAll } from "./check.js";
import { validateConfig } from "./config.js";
import { handleManage } from "./manage.js";
import { DAY_MS, ensureSchema, loadForCheck, loadForPage, saveCheck } from "./store.js";
import { compile } from "./template.js";
import { buildView } from "./view.js";

const defaults = validateConfig(userConfig, themes);

const PAGE_CACHE_MS = 15_000;
let page = { html: "", builtAt: 0 };

const compiled = new Map();
function renderTheme(name, view) {
  // A theme can be deleted from the code while it's still the saved choice.
  const key = Object.hasOwn(themes, name) ? name : Object.keys(themes)[0];
  if (!compiled.has(key)) compiled.set(key, compile(themes[key]));
  return compiled.get(key)(view);
}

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

async function renderPublic(db, now, theme) {
  const data = await loadForPage(db, now, defaults);
  return renderTheme(theme ?? data.settings.theme, buildView(data.settings, data, now));
}

async function getPage(db) {
  const now = Date.now();
  // Keeps a rush of visitors during an outage from rebuilding the page each time.
  if (now - page.builtAt > PAGE_CACHE_MS) {
    await ensureSchema(db);
    page = { html: await renderPublic(db, now), builtAt: now };
  }
  return page.html;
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
        renderPublic: (theme) => renderPublic(env.DB, Date.now(), theme),
        onChange: () => {
          page.builtAt = 0;
        },
      });
    }
    if (pathname !== "/") return new Response("Not found", { status: 404 });
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
    }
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
