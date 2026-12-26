import userConfig from "../uplight.config.js";
import { advance, probeAll } from "./check.js";
import { validateConfig } from "./config.js";
import { DAY_MS, ensureSchema, loadForCheck, loadForPage, saveCheck } from "./store.js";
import { compile } from "./template.js";
import { buildView } from "./view.js";

const config = validateConfig(userConfig);
const renderTheme = compile(config.theme);

const PAGE_CACHE_MS = 15_000;
let page = { html: "", builtAt: 0 };

async function runChecks(db, at) {
  await ensureSchema(db);
  const day = Math.floor(at / DAY_MS);
  const before = await loadForCheck(db, day);
  if (at <= before.checkedAt) return; // Cron can deliver the same minute twice.

  const results = await probeAll(config.sites);
  const sites = {};
  const today = before.today;
  const opened = [];
  // A site removed from the config while down would otherwise stay open forever.
  const closed = Object.keys(before.sites).filter(
    (id) => before.sites[id].status === "down" && !results[id],
  );

  for (const [id, result] of Object.entries(results)) {
    const { state, event, downChecks } = advance(before.sites[id], result, at);
    sites[id] = state;
    const [total, down] = today[id] ?? [0, 0];
    today[id] = [total + 1, Math.min(total + 1, down + downChecks)];
    if (event === "down") opened.push({ siteId: id, reason: result.reason, startedAt: state.failingSince });
    if (event === "recovered") closed.push(id);
  }
  await saveCheck(db, { at, day, sites, today, opened, closed });
}

async function getPage(db) {
  const now = Date.now();
  // Keeps a rush of visitors during an outage from rebuilding the page each time.
  if (now - page.builtAt > PAGE_CACHE_MS) {
    await ensureSchema(db);
    page = { html: renderTheme(buildView(config, await loadForPage(db, now), now)), builtAt: now };
  }
  return page.html;
}

export default {
  async scheduled(controller, env) {
    await runChecks(env.DB, controller.scheduledTime);
  },

  async fetch(request, env) {
    if (new URL(request.url).pathname !== "/") return new Response("Not found", { status: 404 });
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
