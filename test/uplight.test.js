import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { advance, probeAll } from "../src/check.js";
import { validateConfig } from "../src/config.js";
import { DAY_MS } from "../src/store.js";
import { compile } from "../src/template.js";
import { buildView, duration, percent } from "../src/view.js";

const OK = { ok: true, ms: 20 };
const BAD = { ok: false, ms: null, reason: "Timed out" };
const NOW = Date.UTC(2026, 11, 26, 12);
const site = (id, extra) => ({ id, name: id, url: "https://example.com/", ...extra });
const view = (sites, data) => buildView({ title: "T", sites }, { checkedAt: NOW, sites: {}, days: new Map(), incidents: [], ...data }, NOW);

test("one failure is ignored, two mark a site down from the first failure", () => {
  const up = advance(undefined, OK, 1).state;
  const first = advance(up, BAD, 2);
  assert.deepEqual([first.state.status, first.event, first.downChecks], ["up", null, 0]);
  const second = advance(first.state, BAD, 3);
  assert.deepEqual([second.state.status, second.event, second.downChecks, second.state.failingSince], ["down", "down", 2, 2]);
  const third = advance(second.state, BAD, 4);
  assert.deepEqual([third.event, third.downChecks], [null, 1]);
  const back = advance(third.state, OK, 5);
  assert.deepEqual([back.state.status, back.event, back.state.failingSince], ["up", "recovered", undefined]);
});

test("a blip that recovers resets the failure count", () => {
  const blip = advance(advance(undefined, OK, 1).state, BAD, 2).state;
  assert.equal(advance(advance(blip, OK, 3).state, BAD, 4).state.status, "up");
});

test("probes every site, never more than six at once", async () => {
  let active = 0, most = 0;
  const sites = Array.from({ length: 40 }, (_, i) => site(`s${i}`));
  const results = await probeAll(sites, async () => {
    most = Math.max(most, ++active);
    await new Promise((r) => setTimeout(r, 1));
    active--;
    return OK;
  });
  assert.equal(Object.keys(results).length, 40);
  assert.equal(most, 6);
});

test("overall status", () => {
  const sites = [site("a"), site("b")];
  const up = { status: "up", ms: 1 }, down = { status: "down", ms: null };
  assert.equal(view(sites, { sites: { a: up, b: up } }).status, "up");
  assert.equal(view(sites, { sites: { a: up, b: down } }).status, "partial");
  assert.equal(view(sites, { sites: { a: down, b: down } }).status, "down");
  assert.equal(view(sites, { checkedAt: null }).status, "pending");
  assert.equal(view(sites, { sites: { a: up, b: up }, checkedAt: NOW - 6 * 60_000 }).status, "delayed");
});

test("history covers 90 days and ends today", () => {
  const today = Math.floor(NOW / DAY_MS);
  const [s] = view([site("a")], { days: new Map([[today, { a: [100, 10] }], [today - 1, { a: [100, 0] }]]) }).sites;
  assert.equal(s.days.length, 90);
  assert.deepEqual(s.days.slice(-3).map((d) => d.status), ["none", "up", "down"]);
  assert.equal(s.uptime, "95%");
});

test("number formatting", () => {
  assert.equal(percent(100_000, 1), "99.99%");
  assert.equal(percent(100, 0), "100%");
  assert.equal(percent(100, 100), "0%");
  assert.equal(duration(65 * 60_000), "1h 5m");
  assert.equal(duration(1500 * 60_000), "1d 1h");
});

test("templates escape values and handle sections", () => {
  assert.equal(compile("{{x}}")({ x: `<a b="c">&'` }), "&lt;a b=&quot;c&quot;&gt;&amp;&#39;");
  assert.equal(compile("{{#l}}{{n}}{{t}},{{/l}}{{^e}}none{{/e}}")({ t: "!", l: [{ n: 1 }, { n: 2 }], e: [] }), "1!,2!,none");
  assert.throws(() => compile("{{#a}}{{/b}}"), /does not close/);
  assert.throws(() => compile("{{#a}}"), /never closed/);
});

test("bad configs are rejected", () => {
  const check = (sites) => () => validateConfig({ title: "T", theme: "", sites });
  assert.doesNotThrow(check([site("a")]));
  assert.throws(check([]), /at least one/);
  assert.throws(check([site("a"), site("a")]), /twice/);
  assert.throws(check([site("a", { url: "example.com" })]), /http/);
  assert.throws(check([site("a", { link: "javascript:alert(1)" })]), /link/);
  assert.throws(check(Array.from({ length: 41 }, (_, i) => site(`s${i}`))), /limit is 40/);
});

test("every included theme renders with no tags left over", () => {
  for (const file of readdirSync("themes")) {
    const html = compile(readFileSync(`themes/${file}`, "utf8"))(view([site("a")], {
      sites: { a: { status: "down", ms: null } },
      incidents: [{ site_id: "a", reason: "HTTP 500", started_at: NOW - 60_000, ended_at: null }],
    }));
    assert.doesNotMatch(html, /\{\{|undefined/, file);
    assert.match(html, /HTTP 500/, file);
  }
});
