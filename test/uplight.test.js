import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { createSession, hasAccess, isSignedIn, passwordMatches } from "../src/auth.js";
import { badge } from "../src/badge.js";
import { advance, applyResults, checkBeat, probe, probeAll } from "../src/check.js";
import { DEFAULTS, newSiteId, requestsProblem, siteProblem, validateConfig } from "../src/config.js";
import { CODE, DAY_MS, newCode } from "../src/store.js";
import { renderStatus, textOn } from "../src/render.js";
import { compile } from "../src/template.js";
import { VARIABLES, variableDefaults, variableValues } from "../src/variables.js";
import { dayOf, dayToText, duration, formatRange, fromInput, textToDay, toInput } from "../src/time.js";
import { applyMode, readChoice } from "../src/visitor.js";
import { ICON_ID, requestEmail } from "../src/email.js";
import { html } from "../src/html.js";
import { buildChart, buildDay, buildFeed, buildView, percent } from "../src/view.js";

const OK = { ok: true, ms: 20 };
const BAD = { ok: false, ms: null, reason: "Timed out" };
const NOW = Date.UTC(2026, 11, 26, 12);
const site = (id, extra) => ({ id, name: id, url: "https://example.com/", ...extra });
const view = (sites, data) => buildView({ ...DEFAULTS, title: "T", sites }, { checkedAt: NOW, sites: {}, days: new Map(), incidents: [], updates: [], maintenance: [], ...data }, NOW);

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
  assert.equal(s.period, "2 days");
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
  const check = (sites) => () => validateConfig({ title: "T", theme: "a", sites }, { a: "" });
  assert.doesNotThrow(check([site("a")]));
  assert.throws(check([site("a", { expect: ["x"] })]), /Status codes/);
  assert.throws(check([site("a"), site("a")]), /twice/);
  assert.throws(check([site("a", { url: "example.com" })]), /http/);
  assert.throws(check([site("a", { link: "javascript:alert(1)" })]), /link/);
  assert.throws(check(Array.from({ length: 41 }, (_, i) => site(`s${i}`))), /limit is 40/);
});

const themeFiles = readdirSync("themes").filter((f) => f.endsWith(".html"));
const settings = { ...DEFAULTS, title: "T", footer: "Foot", sites: [site("a")] };

test("every theme renders everything, with no tags left over", () => {
  for (const file of themeFiles) {
    const source = readFileSync(`themes/${file}`, "utf8");
    const html = renderStatus({ standard: { source } }, settings, view([site("a")], {
      sites: { a: { status: "down", ms: null } },
      maintenance: [{ title: "Upgrade", details: "Soon", starts_at: NOW + 1, ends_at: NOW + 2, site_ids: '["a"]' }],
      updates: [{ incident_id: 7, posted_at: NOW, message: "Looking into it" }],
      incidents: [{ id: 7, site_id: "a", reason: "HTTP 500", started_at: NOW - 60_000, ended_at: null }],
    }));
    assert.doesNotMatch(html, /\{\{|undefined/, file);
    const expected = [/Upgrade/, /Affects a/, /Submit a request/, /href="\/manage"/, /Powered by Uplight/];
    if (file !== "board.html") expected.push(/Server error \(HTTP 500\)/, /Looking into it/); // The wall display leaves incidents out.
    for (const text of expected) assert.match(html, text, file);
  }
});

test("every theme sets every variable", () => {
  for (const file of themeFiles) {
    const values = variableDefaults(readFileSync(`themes/${file}`, "utf8"));
    for (const [name] of VARIABLES) assert.ok(values[name], `${file} is missing ${name}`);
  }
});

test("text colors in every theme are readable", () => {
  const lum = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((t, c, i) => t + c * [0.2126, 0.7152, 0.0722][i], 0);
  const contrast = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
  for (const file of themeFiles) {
    const source = readFileSync(`themes/${file}`, "utf8");
    const light = variableDefaults(source);
    const dark = { ...light };
    for (const [, name, value] of (source.split("prefers-color-scheme")[1]?.split("</style>")[0] ?? "").matchAll(/(--[\w-]+): ([^;]+);/g)) dark[name] = value;
    for (const v of [light, dark]) {
      const pairs = [["--ink", "--bg"], ["--ink", "--card"], ["--soft", "--bg"], ["--soft", "--card"], ["--up", "--bg"], ["--down", "--bg"], ["--partial", "--bg"], ["--partial", "--card"], ["--on-accent", "--accent"], ["--on-status", "--up"], ["--on-status", "--down"], ["--on-status", "--partial"], ["--on-status", "--soft"], ["--on-notice", "--notice"]];
      for (const [a, b] of pairs) assert.ok(contrast(v[a], v[b]) >= 4.5, `${file} ${v === dark ? "dark" : "light"} ${a} on ${b}: ${contrast(v[a], v[b]).toFixed(2)}`);
    }
  }
});

test("brand color and custom CSS come after the theme", () => {
  const source = readFileSync("themes/standard.html", "utf8");
  const html = renderStatus({ standard: { source } }, { ...settings, accent: "#ffcc00", css: ".x{--a:'$&'}" }, view([site("a")], {}));
  assert.ok(html.indexOf("--accent:#ffcc00;--on-accent:#000000") > html.indexOf('id="variables"'));
  assert.ok(html.indexOf(".x{--a:'$&'}") > html.indexOf("--accent:#ffcc00"));
  assert.equal(textOn("#1f4e8c"), "#ffffff");
});

test("branding and forwarding are checked", () => {
  const check = (extra) => () => validateConfig({ title: "T", theme: "a", sites: [], ...extra }, { a: "" });
  assert.throws(check({ css: "a{}</STYLE><script>" }), /style/);
  assert.throws(check({ accent: "red" }), /brand color/);
  assert.throws(check({ home: "javascript:alert(1)" }), /website/);
  assert.equal(requestsProblem({ emailTo: "", emailFrom: "", webhook: "" }), null);
  assert.match(requestsProblem({ emailTo: "", emailFrom: "", webhook: "", keepDays: { done: 1 } }), /how long/);
  assert.match(requestsProblem({ emailTo: "a@b.co", emailFrom: "", webhook: "" }), /both/);
  assert.match(requestsProblem({ emailTo: "a@b.co\nBcc: x@y.z", emailFrom: "c@d.co", webhook: "" }), /To address/);
});

test("sites in maintenance are not counted, and an open incident is closed", () => {
  const before = { sites: { a: { status: "down", fails: 3 }, b: { status: "up", fails: 0 } }, today: { a: [5, 3] } };
  const after = applyResults(before, { b: OK }, ["a"], 9);
  assert.equal(after.sites.a.status, "maintenance");
  assert.deepEqual(after.today, { a: [5, 3], b: [1, 0] });
  assert.deepEqual(after.closed, ["a"]);
  assert.equal(view([site("a"), site("b")], { sites: after.sites }).status, "maintenance");
});

test("no sites is not an outage", () => assert.equal(view([], {}).status, "pending"));

test("local times convert both ways, across daylight saving", () => {
  const tz = "America/Chicago";
  assert.equal(fromInput("2026-12-26T01:53", tz), Date.UTC(2026, 11, 26, 7, 53));
  assert.equal(fromInput("2026-07-01T01:53", tz), Date.UTC(2026, 6, 1, 6, 53));
  assert.equal(fromInput("2026-03-08T03:30", tz), Date.UTC(2026, 2, 8, 8, 30));
  assert.equal(toInput(Date.UTC(2026, 11, 26, 7, 53), tz), "2026-12-26T01:53");
  assert.ok(Number.isNaN(fromInput("soon", tz)));
});

test("site ids are made from names and never clash", () => {
  assert.equal(newSiteId("My Café!", []), "my-cafe");
  assert.equal(newSiteId("API", [site("api"), site("api-2")]), "api-3");
  assert.equal(newSiteId("日本", []), "site");
});

test("passwords and sessions", async () => {
  const password = "correct horse battery";
  assert.equal(await passwordMatches(password, password), true);
  assert.equal(await passwordMatches("wrong", password), false);
  assert.equal(await passwordMatches("", password), false);
  const signedIn = (cookie, pw = password, at = NOW) => isSignedIn(new Request("https://x/", { headers: { Cookie: `uplight_session=${cookie}` } }), pw, at);
  const session = await createSession(password, NOW);
  assert.equal(await signedIn(session), true);
  assert.equal(await signedIn(session, "a different password"), false);
  assert.equal(await signedIn(session, password, NOW + 8 * DAY_MS), false);
  assert.equal(await signedIn(`${Number(session.split(".")[0]) + 1}.${session.split(".")[1]}`), false);
});

test("manage pages escape values", () => {
  assert.equal(html`<b>${"<i>"}</b>${[html`<p>`, "&"]}${false}${undefined}`.text, "<b>&lt;i&gt;</b><p>&amp;");
});

test("Cloudflare login only counts for the chosen Access application", () => {
  assert.equal(hasAccess({ aud: "abc" }, "abc"), true);
  assert.equal(hasAccess({ aud: "other" }, "abc"), false);
  assert.equal(hasAccess(undefined, "abc"), false);
  assert.equal(hasAccess({ aud: "" }, ""), false);
  assert.equal(hasAccess(undefined, undefined), false);
});

test("the response chart breaks at failures and joins them into one block", () => {
  assert.equal(buildChart([]), null);
  assert.equal(buildChart([-1, 20]), null);
  const chart = buildChart([10, 20, -1, -1, 30]);
  assert.equal(chart.line.match(/M/g).length, 2);
  assert.equal(chart.gaps.length, 1);
  assert.equal(chart.average, "20 ms");
  assert.ok(chart.line.includes("600 ")); // The newest check sits at the right edge.
});

test("only the last hour of checks is kept", () => {
  let before = { sites: {}, today: {} };
  for (let i = 0; i < 70; i++) before = { sites: applyResults(before, { a: i === 69 ? BAD : OK }, [], i).sites, today: {} };
  assert.equal(before.sites.a.recent.length, 60);
  assert.equal(before.sites.a.recent.at(-1), -1);
});

test("time ranges don't repeat the day", () => {
  assert.equal(formatRange(NOW, NOW + 120_000, "UTC"), "Dec 26, 12:00 to 12:02 UTC");
  assert.equal(formatRange(NOW, NOW + DAY_MS, "UTC"), "Dec 26, 12:00 UTC to Dec 27, 12:00 UTC");
});

test("the variables table offers both light and dark colors", () => {
  const values = variableValues(readFileSync("themes/standard.html", "utf8"));
  assert.match(values["--bg"], /^light-dark\(#\w{6}, #\w{6}\)$/);
  assert.equal(values["--radius"], "12px");
});

test("days follow the page's time zone", () => {
  const lateEvening = Date.UTC(2026, 11, 27, 4); // 10 PM on the 26th in Chicago
  assert.equal(dayToText(dayOf(lateEvening, "America/Chicago")), "2026-12-26");
  assert.equal(dayToText(dayOf(lateEvening, "UTC")), "2026-12-27");
  assert.equal(textToDay("2026-12-26"), dayOf(NOW, "UTC"));
  assert.ok(Number.isNaN(textToDay("yesterday")));
});

test("removed days are marked, not counted, and stay marked", () => {
  const today = dayOf(NOW, "UTC");
  const days = new Map([[today, { a: [100, 0] }], [today - 1, { a: [0, 0, 1] }], [today - 2, { a: [100, 50] }]]);
  const [s] = view([site("a")], { days }).sites;
  assert.deepEqual(s.days.slice(-3).map((d) => d.status), ["down", "removed", "up"]);
  assert.match(s.days.at(-2).label, /Dec 25, 2026: data removed/);
  assert.equal(s.uptime, "75%");
  assert.equal(s.removedNote, "Data removed from 1 day");
  const { today: next } = applyResults({ sites: {}, today: { a: [0, 0, 1] } }, { a: OK }, [], 1);
  assert.deepEqual(next.a, [1, 0, 1]);
});

test("a day page shows what happened, only within the history", () => {
  const today = dayOf(NOW, "UTC");
  const data = { checkedAt: NOW, sites: {}, days: new Map([[today, { a: [100, 2] }]]), updates: [], maintenance: [], incidents: [{ id: 1, site_id: "a", reason: "HTTP 530", started_at: NOW - 60_000, ended_at: NOW }] };
  const day = buildDay(settings, data, today, NOW);
  assert.equal(day.day, "Saturday, December 26, 2026");
  assert.equal(day.sites[0].summary, "98% uptime");
  assert.match(day.incidents[0].reason, /couldn't be reached/);
  assert.equal(day.later, "");
  for (const bad of [today - 90, today + 1, NaN]) assert.equal(buildDay(settings, data, bad, NOW), null);
});

test("the public feed names affected sites and gives away no addresses", () => {
  const data = { checkedAt: NOW, sites: { a: { status: "up" } }, incidents: [], maintenance: [{ id: 3, title: "Upgrade", details: "", starts_at: NOW - 1, ends_at: NOW + 1, lead_days: 30, site_ids: '["a","gone"]' }] };
  const feed = buildFeed(settings, data, NOW, "https://status.example.com/");
  assert.deepEqual(feed.maintenance[0].sites, [{ id: "a", name: "a" }]);
  assert.equal(feed.maintenance[0].active, true);
  assert.equal(feed.maintenance[0].bannerFrom, new Date(NOW - 1 - 30 * DAY_MS).toISOString());
  assert.doesNotMatch(JSON.stringify(feed), /example\.com\/"[^}]*"url"|"url":"https:\/\/example\.com/);
});

test("a site's logo and description show in every theme, escaped", async () => {
  const branded = view([site("web", { logo: 7, about: "Orders <now>" }), site("api")], { incidents: [{ id: 1, site_id: "web", reason: "Timed out", started_at: NOW - 60_000, ended_at: null }] });
  assert.equal(branded.sites[0].siteLogo, "/brand/logo/web?v=7");
  assert.equal(branded.sites[1].siteLogo, "");
  assert.equal(branded.incidents[0].siteLogo, "/brand/logo/web?v=7");
  for (const file of readdirSync(new URL("../themes/", import.meta.url)).filter((f) => f.endsWith(".html"))) {
    const source = readFileSync(new URL(`../themes/${file}`, import.meta.url), "utf8");
    const out = renderStatus({ t: { source } }, { ...DEFAULTS, theme: "t" }, branded);
    assert.ok(out.includes('class="site-logo" src="/brand/logo/web?v=7"'), file);
    assert.ok(out.includes("Orders &lt;now&gt;"), file);
    assert.ok(!out.includes("/brand/logo/api"), file);
  }
});

test("a day page can be about one site", () => {
  const today = dayOf(NOW, "UTC");
  const settings = { ...DEFAULTS, title: "T", sites: [site("web"), site("api")] };
  const incident = (id, site_id) => ({ id, site_id, reason: "Timed out", started_at: NOW - 60_000, ended_at: NOW });
  const data = { checkedAt: NOW, sites: {}, days: new Map([[today, { web: [100, 5], api: [100, 0] }]]), incidents: [incident(2, "api"), incident(1, "web")], updates: [], maintenance: [] };
  const all = buildDay(settings, data, today, NOW);
  assert.deepEqual([all.service, all.incidents.length, all.sites[0].href], [false, 2, `/day/${dayToText(today)}/web`]);
  const one = buildDay(settings, data, today, NOW, "web");
  assert.deepEqual(one.incidents.map((i) => i.site), ["web"]);
  assert.deepEqual(one.service.figures.map((f) => f.value), ["95%", "100", duration(5 * 60_000)]);
  assert.equal(one.earlier, `/day/${dayToText(today - 1)}/web`);
  assert.equal(one.service.days.at(-1).href, `/day/${dayToText(today)}/web`);
  assert.equal(buildDay(settings, data, today, NOW, "nope"), null);
});

test("request emails escape what visitors type and link to the manager", () => {
  const settings = { ...DEFAULTS, title: "Acme & Co" };
  const request = { id: "7K4M2QXD", about: "API", email: "a@b.co", message: "<script>x</script>\nline two", sentAt: new Date(NOW).toISOString() };
  const mail = requestEmail(settings, request, "https://status.example.com");
  assert.ok(!mail.html.includes("<script>") && mail.html.includes("&lt;script&gt;"));
  assert.ok(mail.html.includes('href="https://status.example.com/manage/requests/7K4M2QXD"') && mail.html.includes(`cid:${ICON_ID}`));
  assert.ok(mail.text.startsWith("<script>x</script>\nline two") && mail.text.includes("Reply to this email to answer a@b.co."));
  assert.equal(mail.subject, "Acme & Co: request 7K4M2QXD about API");
  assert.ok(!requestEmail(settings, { ...request, email: "" }, "https://x.co").html.includes("mailto:"));
});

test("request codes are eight characters, mixed, and don't repeat", () => {
  const codes = Array.from({ length: 5000 }, newCode);
  assert.ok(codes.every((code) => CODE.test(code) && /\d/.test(code) && /[A-Z]/.test(code)));
  assert.equal(new Set(codes).size, codes.length);
});

test("every theme credits Uplight, even for settings saved when that could be turned off", () => {
  for (const file of readdirSync(new URL("../themes/", import.meta.url)).filter((f) => f.endsWith(".html"))) {
    const source = readFileSync(new URL(`../themes/${file}`, import.meta.url), "utf8");
    const settings = { ...DEFAULTS, title: "T", theme: "t", sites: [site("web")], poweredBy: false };
    const data = { checkedAt: NOW, sites: {}, days: new Map(), incidents: [], updates: [], maintenance: [] };
    assert.ok(renderStatus({ t: { source } }, settings, buildView(settings, data, NOW)).includes("Powered by Uplight</a>"), file);
  }
});

test("folders group sites in every theme, with one status each", () => {
  const settings = { ...DEFAULTS, title: "T", sites: [site("a", { folder: "Shop" }), site("b"), site("c", { folder: "Shop" }), site("d", { folder: "<Lab>" })] };
  const states = { a: { status: "up", ms: 5 }, b: { status: "up", ms: 5 }, c: { status: "down", ms: null }, d: { status: "maintenance", ms: null } };
  const data = { checkedAt: NOW, sites: states, days: new Map(), incidents: [], updates: [], maintenance: [] };
  const result = buildView(settings, data, NOW);
  assert.deepEqual(result.folders.map((f) => [f.folder, f.sites.map((s) => s.id).join(), f.folderText]), [["", "b", "Up"], ["Shop", "a,c", "1 of 2 down"], ["<Lab>", "d", "Maintenance"]]);
  for (const file of readdirSync(new URL("../themes/", import.meta.url)).filter((f) => f.endsWith(".html"))) {
    const out = renderStatus({ t: { source: readFileSync(new URL(`../themes/${file}`, import.meta.url), "utf8") } }, { ...settings, theme: "t" }, result);
    assert.equal(out.match(/<details class="folder"/g).length, 2, file);
    assert.equal(out.match(/<details/g).length, out.match(/<\/details>/g).length, file);
    assert.ok(out.includes("&lt;Lab&gt;") && !out.includes("<Lab>"), file);
  }
});

test("a visitor's theme is read from the cookie, and only if it's allowed", () => {
  const themes = { standard: {}, compact: {} };
  const read = (cookie, visitorThemes = true) => readChoice({ headers: new Headers(cookie ? { Cookie: cookie } : {}) }, { visitorThemes }, themes);
  assert.deepEqual(read("a=1; uplight=compact.dark"), { theme: "compact", mode: "dark" });
  assert.deepEqual(read("uplight=.light"), { theme: "", mode: "light" });
  for (const cookie of ["", "uplight=nope.", "uplight=constructor.", "uplight=<b>.dark", "xuplight=compact.dark"]) assert.equal(read(cookie).theme, "", cookie);
  assert.deepEqual(read("uplight=compact.dark", false), { theme: "", mode: "" });
  assert.equal(applyMode("@media (prefers-color-scheme: dark) {}", "light"), "@media (max-width: 0) {}");
});

test("a folder's daily bars add up everything inside it", () => {
  const today = dayOf(NOW, "UTC");
  const settings = { ...DEFAULTS, title: "T", sites: [site("a", { name: "A", folder: "Shop" }), site("b", { name: "B", folder: "Shop" })] };
  const days = new Map([[today - 2, { a: [100, 0] }], [today - 1, { a: [100, 100], b: [100, 0] }], [today, { a: [100, 0], b: [100, 0] }]]);
  const incidents = [{ id: 1, site_id: "a", reason: "Timed out", started_at: NOW - DAY_MS, ended_at: NOW - DAY_MS + 60_000 }];
  const [shop] = buildView(settings, { checkedAt: NOW, sites: {}, days, incidents, updates: [], maintenance: [] }, NOW).folders;
  assert.deepEqual(shop.days.slice(-4).map((d) => [d.status, d.ok]), [["none", 0], ["up", 100], ["down", 50], ["up", 100]]);
  assert.ok(shop.days.at(-2).info.startsWith("A: "));
  assert.deepEqual([shop.uptime, shop.period, shop.days.length], ["80%", "3 days", 90]);
});

test("three slow checks in a row warn, and one fast one clears it", () => {
  let state;
  const seen = [3000, 3000, 3000, 3000, 50].map((ms) => {
    state = advance(state, { ok: true, ms }, 1, 2000).state;
    return [state.status, Boolean(state.slow)];
  });
  assert.deepEqual(seen, [["up", false], ["up", false], ["up", true], ["up", true], ["up", false]]);
  assert.equal(advance({ status: "up", slowInARow: 9 }, { ok: true, ms: 9000 }, 1).state.slow, undefined);
  const slow = view([site("a"), site("b")], { sites: { a: { status: "up", ms: 3000, slow: true }, b: { status: "up", ms: 5 } } });
  assert.deepEqual([slow.status, slow.headline, slow.sites[0].statusText, slow.sites[0].response], ["slow", "Some systems are slow", "Slow", "3000 ms"]);
});

test("words on the page are found, even split between two pieces", async () => {
  const original = globalThis.fetch;
  const answer = (parts, status = 200) => {
    globalThis.fetch = async () => new Response(new ReadableStream({ start(c) { for (const p of parts) c.enqueue(new TextEncoder().encode(p)); c.close(); } }), { status });
  };
  const check = () => probe(site("a", { contains: "Sign in" }));
  try {
    answer(["<h1>Welcome</h1> Si", "gn in"]);
    assert.equal((await check()).ok, true);
    answer(["<h1>Database error</h1>"]);
    assert.deepEqual([(await check()).ok, (await check()).reason], [false, "The page loaded without its usual content"]);
    answer(["Sign in"], 500);
    assert.equal((await check()).reason, "HTTP 500");
    answer([]);
    assert.equal((await check()).ok, false);
  } finally {
    globalThis.fetch = original;
  }
});

test("pings: nothing to judge before the first, then down when they stop", () => {
  const s = { every: 5 };
  assert.equal(checkBeat(s, undefined, NOW), null);
  assert.equal(checkBeat(s, NOW - 6 * 60_000, NOW).ok, true);
  assert.equal(checkBeat(s, NOW - 6 * 60_000 - 1, NOW).ok, false);
  assert.equal(siteProblem({ id: "a", name: "A", every: 5 }), null);
  assert.ok(siteProblem({ id: "a", name: "A", every: 7 }));
  assert.ok(siteProblem(site("a", { slowMs: NaN })) && siteProblem(site("a", { slowMs: 9000 })) && siteProblem(site("a", { method: "HEAD", contains: "x" })));
  const { sites } = applyResults({ sites: {}, today: {} }, { a: checkBeat(s, 1, NOW) }, [], NOW);
  assert.deepEqual(sites.a.recent, []);
});

test("a posted incident changes the status it names, and never improves one", () => {
  const post = (extra) => ({ id: 9, site_id: "", reason: "", title: "Logins; are <failing>", impact: "slow", site_ids: '["a","b","gone"]', started_at: NOW - 300_000, ended_at: null, ...extra });
  const sites = { a: { status: "up", ms: 5 }, b: { status: "down", ms: null }, c: { status: "up", ms: 5 } };
  const all = [site("a"), site("b"), site("c")];
  const shown = view(all, { sites, incidents: [post()] });
  assert.deepEqual(shown.sites.map((s) => s.status), ["slow", "down", "up"]);
  assert.deepEqual([shown.incidents[0].site, shown.incidents[0].reason, shown.incidents[0].took], ["Logins; are <failing>", "Affects a, b", "Slow for 5m so far"]);
  assert.equal(shown.sites[0].days.at(-1).info, "Logins, are <failing>, still ongoing");
  assert.equal(shown.sites[0].uptime, "No data"); // Uptime only comes from checks.
  assert.deepEqual(view(all, { sites, incidents: [post({ impact: "down" })] }).sites.map((s) => s.status), ["down", "down", "up"]);
  assert.deepEqual(view(all, { sites, incidents: [post({ ended_at: NOW })] }).sites.map((s) => s.status), ["up", "down", "up"]);
  assert.equal(view([site("z")], { incidents: [post()] }).incidents.length, 0);
});

test("badges are escaped and say what they show", () => {
  const svg = badge("A & <B>", "down");
  assert.ok(svg.includes("A &amp; &lt;B&gt;: down") && !svg.includes("<B>"));
  assert.ok(badge("x", "delayed").includes("x: unknown"));
});
