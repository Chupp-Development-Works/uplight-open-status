import { MIN_PASSWORD_LENGTH } from "./auth.js";
import { MAX_SITES, METHODS } from "./config.js";
import { html, raw } from "./html.js";
import { FONT_CSS } from "./partials.js";
import { thumbnail } from "./thumbnails.js";
import { duration, formatTime, toInput } from "./time.js";
import { VARIABLES } from "./variables.js";

const MESSAGES = {
  saved: "Saved. Visitors see it within a minute.",
  removed: "Removed.",
  done: "Marked as done.",
  reopened: "Reopened.",
  sent: "Test sent. Check that it arrived.",
  posted: "Update posted.",
  ended: "Maintenance ended. Checks start again within a minute.",
};
const STATUS = { up: "Up", down: "Down", maintenance: "Maintenance", pending: "Checking" };

const CSS = html`<style>${raw(FONT_CSS)}
  :root { --bg: #f2f4f8; --card: #fff; --well: #f6f8fb; --side: #101722; --ink: #131b28; --soft: #56617a; --line: #dfe4ec; --field: #b4bdcc; --accent: #131b28; --on: #fff; --pick: #2456c4; --good: #0f7d57; --bad: #c22f3d; --font: "Uplight Sans", system-ui, sans-serif; }
  @media (prefers-color-scheme: dark) { :root { color-scheme: dark; --bg: #0e131b; --card: #171e29; --well: #0f151e; --side: #090d13; --ink: #eef2f8; --soft: #99a5ba; --line: #28324380; --field: #45526a; --accent: #eef2f8; --on: #0e131b; --pick: #8fb4ff; --good: #52cf9b; --bad: #ff8585; } }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--ink); font: 1rem/1.5 var(--font); font-variant-numeric: tabular-nums; -webkit-font-smoothing: antialiased; }
  .app { height: 100vh; height: 100dvh; display: grid; grid-template-columns: 224px minmax(440px, 1fr) minmax(400px, 1.1fr); }
  .side { background: var(--side); color: #c3cddd; padding: 24px 14px 20px; display: flex; flex-direction: column; gap: 28px; overflow: auto; }
  .who { display: flex; align-items: center; gap: 12px; padding: 0 10px; color: #fff; font-weight: 600; line-height: 1.25; } .who img { width: 34px; height: 34px; object-fit: contain; flex: none; } .who span { min-width: 0; overflow-wrap: break-word; }
  nav { display: flex; flex-direction: column; gap: 3px; }
  nav a { padding: 10px 12px; border-radius: 8px; color: inherit; text-decoration: none; display: flex; justify-content: space-between; gap: 8px; } nav a:hover { color: #fff; background: #ffffff0d; }
  nav a[aria-current] { background: #ffffff1a; color: #fff; font-weight: 600; } .count { background: #52cf9b; color: #08110d; border-radius: 99px; padding: 0 8px; font-size: .875rem; line-height: 1.5; font-weight: 600; align-self: center; }
  .side-end { margin-top: auto; padding: 0 12px; display: grid; gap: 10px; font-size: .95rem; overflow-wrap: anywhere; } .side-end a, .side-end button { color: #fff; }
  .side-end button { background: none; border: 0; padding: 0; font: inherit; text-decoration: underline; text-align: left; } .side-end :is(a, button) { text-underline-offset: .22em; text-decoration-color: #ffffff66; }
  main { overflow: auto; padding: 32px clamp(20px, 2.6vw, 40px) 0; position: relative; } main > * { max-width: 780px; } main::after { content: ""; display: block; height: 48px; }
  .view { display: flex; flex-direction: column; min-width: 0; padding: 18px 18px 18px 0; gap: 14px; }
  .view-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding-left: 4px; min-height: 36px; }
  .stage { flex: 1; overflow: hidden; position: relative; border-radius: 12px; border: 1px solid var(--line); background: var(--card); } .stage iframe { position: absolute; top: 0; left: 50%; border: 0; transform-origin: 0 0; }
  .seg { display: flex; background: var(--line); border-radius: 9px; padding: 3px; } .seg button { border: 0; background: none; border-radius: 7px; color: var(--soft); padding: 4px 13px; }
  .seg button[aria-pressed=true] { background: var(--card); color: var(--ink); }
  @media (max-width: 1140px) { .app { height: auto; min-height: 100vh; display: block; } .side { gap: 14px; padding: 16px 14px; } nav { flex-direction: row; flex-wrap: wrap; } nav a { padding: 7px 11px; } .side-end { margin: 0; display: flex; flex-wrap: wrap; gap: 6px 18px; } main { overflow: visible; } main > * { max-width: none; } .view { height: 85vh; padding: 18px; } }
  h1 { font-size: 1.9rem; line-height: 1.15; letter-spacing: -.025em; font-weight: 600; margin: 0; } h2 { font-size: 1.25rem; font-weight: 600; letter-spacing: -.01em; margin: 40px 0 14px; } p { margin: 0 0 12px; }
  a { color: inherit; text-underline-offset: .22em; text-decoration-color: var(--field); } a:hover { text-decoration-color: currentColor; } .soft { color: var(--soft); }
  .head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 20px; }
  .card { background: var(--card); border-radius: 12px; padding: 24px; }
  .list { padding: 6px 0; } .item .actions { flex: none; } .item { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 20px; padding: 16px 24px; } .item + .item { border-top: 1px solid var(--line); }
  .item > div:first-child { flex: 1 1 150px; min-width: 0; overflow-wrap: anywhere; } .name { font-weight: 600; font-size: 1.06rem; }
  .spark { width: 120px; height: 34px; flex: none; } .spark path { fill: none; stroke: var(--good); stroke-width: 1.75; stroke-linejoin: round; stroke-linecap: round; vector-effect: non-scaling-stroke; } .spark rect { fill: var(--bad); opacity: .4; }
  .actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; } form { margin: 0; }
  .state { font-weight: 600; display: inline-flex; align-items: center; gap: .45em; margin-left: 6px; } .state::before { content: ""; width: .55em; height: .55em; border-radius: 50%; background: currentColor; }
  .up { color: var(--good); } .down { color: var(--bad); font-weight: 600; } .pending, .maintenance { color: var(--soft); }
  label, legend { display: block; font-weight: 600; margin-bottom: 6px; padding: 0; } .field { margin-bottom: 22px; } fieldset { border: 0; padding: 0; margin: 0 0 20px; min-width: 0; }
  .hint { color: var(--soft); font-size: .95rem; margin: 6px 0 0; }
  input:not([type=radio], [type=checkbox], [type=color]), select, textarea { width: 100%; font: inherit; color: var(--ink); background: var(--well); border: 1px solid var(--field); border-radius: 8px; padding: 10px 13px; }
  input[type=checkbox] { accent-color: var(--pick); width: 17px; height: 17px; flex: none; position: relative; top: 2px; }
  input[type=color] { width: 60px; height: 42px; padding: 3px; border: 1px solid var(--field); border-radius: 8px; background: var(--well); }
  input::file-selector-button { font: inherit; font-weight: 600; color: var(--ink); background: var(--card); border: 1px solid var(--field); border-radius: 6px; padding: 4px 11px; margin-right: 12px; }
  textarea.code { font: .95rem/1.55 ui-monospace, "Cascadia Code", Consolas, monospace; tab-size: 2; }
  .two { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 0 20px; }
  .choice { display: flex; gap: 11px; align-items: baseline; padding: 6px 0; font-weight: normal; margin: 0; }
  .themes { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 14px; }
  .theme { font-weight: normal; margin: 0; cursor: pointer; position: relative; } .theme input { position: absolute; opacity: 0; }
  .theme svg { display: block; width: 100%; border-radius: 10px; margin-bottom: 9px; box-shadow: 0 0 0 1px var(--field); } .theme b { font-weight: 600; } .theme .soft { display: block; font-size: .92rem; line-height: 1.35; }
  .theme:hover svg { box-shadow: 0 0 0 2px var(--soft); } .theme input:checked + svg { box-shadow: 0 0 0 3px var(--pick); } .theme input:focus-visible + svg { outline: 3px solid var(--pick); outline-offset: 5px; }
  button, .button { font: inherit; font-weight: 600; cursor: pointer; display: inline-block; text-decoration: none; padding: 9px 17px; border-radius: 8px; border: 1px solid var(--field); background: var(--card); color: var(--ink); } button:hover, .button:hover { border-color: var(--soft); }
  .primary { background: var(--accent); border-color: var(--accent); color: var(--on); } .danger { color: var(--bad); }
  button:disabled { opacity: .3; cursor: default; } .small { padding: 5px 12px; } .icon { padding: 7px 9px; line-height: 0; } .icon svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  :focus-visible { outline: 3px solid var(--pick); outline-offset: 2px; } .side :focus-visible { outline-color: #fff; }
  .note { border-radius: 10px; background: color-mix(in srgb, var(--good) 14%, var(--card)); padding: 13px 18px; margin-bottom: 22px; } .note.bad { background: color-mix(in srgb, var(--bad) 15%, var(--card)); }
  .save { position: sticky; bottom: 0; background: var(--bg); padding: 16px 0; margin-top: 24px; z-index: 1; border-top: 1px solid var(--line); }
  details { margin-top: 32px; } summary { cursor: pointer; margin-bottom: 10px; font-weight: 600; } details.remove summary { color: var(--bad); }
  .scroll { overflow-x: auto; } table { width: 100%; border-collapse: collapse; } th { font-weight: 500; color: var(--soft); } th, td { text-align: left; padding: 10px 14px 10px 0; border-bottom: 1px solid var(--line); vertical-align: middle; } td code { overflow-wrap: anywhere; } td .small { padding: 3px 10px; }
  .swatch { display: inline-block; width: 16px; height: 16px; border: 1px solid var(--field); border-radius: 4px; vertical-align: -3px; margin-right: 8px; } .swatch:not([style]) { display: none; }
  .logo-now { max-height: 52px; max-width: 200px; display: block; margin-bottom: 10px; }
  .text { white-space: pre-line; overflow-wrap: anywhere; } .narrow { max-width: 460px; margin: 0 auto; padding: 12vh 20px; } .narrow .card { padding: 34px; } .narrow h1 { font-size: 1.6rem; } .mark { display: block; width: 52px; height: 52px; object-fit: contain; margin-bottom: 22px; } code { font: .93em ui-monospace, "Cascadia Code", Consolas, monospace; }
</style>`;

const page = (title, body) => html`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><link rel="icon" href="/favicon.ico"><title>${title}: Uplight</title>${CSS}</head><body>${body}</body></html>`;

const TABS = [["sites", "/manage", "Sites"], ["incidents", "/manage/incidents", "Incidents"], ["maintenance", "/manage/maintenance", "Maintenance"], ["requests", "/manage/requests", "Requests"], ["look", "/manage/look", "Look"]];

const problemNote = (problem) => problem && html`<p class="note bad" role="alert">${problem}</p>`;

function shell({ settings, account, tab, title, message, problem, waiting }, body) {
  return page(title, html`<div class="app">
  <div class="side"><div class="who"><img src="/favicon.ico" alt=""><span>${settings.title}</span></div>
    <nav aria-label="Manage">${TABS.map(([id, href, label]) => html`<a href="${href}"${id === tab ? html` aria-current="page"` : ""}>${label}${id === "requests" && waiting > 0 && html`<span class="count" aria-label="${waiting} open">${waiting}</span>`}</a>`)}</nav>
    <div class="side-end">${account && html`<span>${account}</span>`}<a href="/" target="_blank">Open status page</a>
      ${account ? html`<a href="/cdn-cgi/access/logout">Sign out</a>` : html`<form method="post" action="/manage/logout"><button>Sign out</button></form>`}</div></div>
  <main>${MESSAGES[message] && html`<p class="note" role="status">${MESSAGES[message]}</p>`}${problemNote(problem)}${body}</main>
  <section class="view" aria-label="Live view"><div class="view-bar"><span><span class="name">Live view</span> <span class="soft" id="view-note" role="status"></span></span>
    <div class="seg"><button type="button" class="small" data-width="1280" aria-pressed="true">Desktop</button><button type="button" class="small" data-width="390" aria-pressed="false">Phone</button></div></div>
    <div class="stage"><iframe id="view" title="Status page preview" sandbox="allow-same-origin"></iframe></div></section>
  </div><script src="/manage/app.js"></script>`);
}

const removeBox = (summary, warning, action) => html`<details class="remove"><summary>${summary}</summary>
  <p>${warning}</p><form method="post" action="${action}"><button class="danger">${summary}</button></form></details>`;

const audienceHelp = (aud) => html`<p>Cloudflare login is working. To finish, add a <strong>secret</strong> named <code>ACCESS_AUD</code> to this Worker with this value:</p><p><code class="text">${aud}</code></p>`;

export const setupPage = (tooShort, aud) => page("Set up sign-in", html`<main class="narrow"><div class="card">
  <img class="mark" src="/favicon.ico" alt=""><h1 style="margin-bottom:12px">Set up sign-in first</h1>
  ${aud ? audienceHelp(aud) : html`<p>${tooShort ? `The password is too short. It needs at least ${MIN_PASSWORD_LENGTH} characters.` : "This page stays off until you choose how to sign in."}</p>
  <p><strong>Cloudflare login:</strong> protect the path <code>/manage</code> with Cloudflare Access, then come back here. This page will show you the last step.</p>
  <p><strong>Password:</strong> in the Cloudflare dashboard, open this Worker's settings and add a <strong>secret</strong> named <code>ADMIN_PASSWORD</code> with at least ${MIN_PASSWORD_LENGTH} characters.</p>`}</div></main>`);

export const accessMissingPage = (aud) => page("Sign-in blocked", html`<main class="narrow"><div class="card">
  <img class="mark" src="/favicon.ico" alt=""><h1 style="margin-bottom:12px">Sign-in blocked</h1>
  ${aud ? html`<p>You're signed in to Cloudflare, but through a different Access application than the one in <code>ACCESS_AUD</code>. If you recreated the application, update that secret to:</p><p><code class="text">${aud}</code></p>`
    : html`<p>This page needs Cloudflare login, and Cloudflare Access isn't protecting this address. Open <code>/manage</code> on the address you set up in Access, or add this one there.</p>`}</div></main>`);

export const loginPage = (problem) => page("Sign in", html`<main class="narrow"><div class="card">
  <img class="mark" src="/favicon.ico" alt=""><h1 style="margin-bottom:18px">Sign in to Uplight</h1>${problemNote(problem)}
  <form method="post" action="/manage/login"><div class="field"><label for="password">Password</label>
    <input id="password" name="password" type="password" autocomplete="current-password" required autofocus></div>
    <button class="primary">Sign in</button></form></div></main>`);

const ARROW = { up: html`<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13V3M3.5 7.500 8 3l4.500 4.500"/></svg>`, down: html`<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M3.5 8.500 8 13l4.500-4.500"/></svg>` };

export function sitesPage(ctx, states, charts) {
  const { sites } = ctx.settings;
  return shell({ ...ctx, tab: "sites", title: "Sites" }, html`
  <div class="head"><h1>Sites</h1>${sites.length < MAX_SITES ? html`<a class="button primary" href="/manage/sites/new">Add a site</a>` : html`<span class="soft">You've reached the limit of ${MAX_SITES} sites.</span>`}</div>
  ${sites.length === 0 ? html`<div class="card"><p>No sites yet.</p><p class="soft">Add the first one and Uplight checks it every minute.</p></div>` : html`<div class="card list">${sites.map((site, i) => {
    const status = states[site.id]?.status ?? "pending";
    return html`<div class="item"><div><span class="name">${site.name}</span> <span class="state ${status}">${STATUS[status]}</span><br><span class="soft">${site.url}</span></div>
      ${charts[site.id] && html`<svg class="spark" viewBox="0 0 600 100" preserveAspectRatio="none" role="img" aria-label="Response time, last hour. Average ${charts[site.id].average}."><title>Average ${charts[site.id].average} over the last hour</title>${charts[site.id].gaps.map((g) => html`<rect x="${g.at}" y="0" width="${g.wide}" height="100"/>`)}<path d="${charts[site.id].line}"/></svg>`}
      <form class="actions" method="post" action="/manage/sites/${site.id}/move">
        <button class="icon" name="by" value="-1" title="Move up" aria-label="Move ${site.name} up"${i === 0 && html` disabled`}>${ARROW.up}</button>
        <button class="icon" name="by" value="1" title="Move down" aria-label="Move ${site.name} down"${i === sites.length - 1 && html` disabled`}>${ARROW.down}</button>
        <a class="button small" href="/manage/sites/${site.id}" aria-label="Edit ${site.name}">Edit</a></form></div>`;
  })}</div>`}`);
}

export function sitePage(ctx, site, { id, result } = {}) {
  const title = id ? "Edit site" : "Add a site";
  const expect = Array.isArray(site.expect) ? site.expect.join(", ") : site.expect;
  return shell({ ...ctx, tab: "sites", title }, html`
  <div class="head"><h1>${title}</h1><a href="/manage">Back to sites</a></div>
  ${result && html`<p class="note ${!result.ok && "bad"}" role="status">${result.ok ? `It works. The site answered in ${result.ms} ms.` : `The check failed: ${result.reason}.`} Nothing has been saved yet.</p>`}
  <form class="card" method="post" action="/manage/sites/${id ?? "new"}">
    <div class="field"><label for="name">Name</label><input id="name" name="name" value="${site.name}" maxlength="60" required></div>
    <div class="field"><label for="url">Address to check</label><input id="url" name="url" type="url" value="${site.url}" placeholder="https://example.com/" required>
      <p class="hint">Visitors don't see this. Use the final address, because a redirect counts as up.</p></div>
    <div class="field"><label for="link">Public link (optional)</label><input id="link" name="link" type="url" value="${site.link}">
      <p class="hint">Makes the name clickable on the status page.</p></div>
    <div class="two"><div class="field"><label for="method">Request method</label><select id="method" name="method">${METHODS.map((m) => html`<option${m === (site.method ?? "GET") && html` selected`}>${m}</option>`)}</select></div>
    <div class="field"><label for="expect">Status codes that count as up (optional)</label><input id="expect" name="expect" value="${expect}" placeholder="200, 401"><p class="hint">Leave empty for anything from 200 to 399.</p></div></div>
    <div class="actions"><button class="primary" name="action" value="save">Save</button><button name="action" value="test">Test now</button></div>
  </form>
  ${id && removeBox("Remove this site", "It disappears from the status page. If you add a site with the same name later, it picks up the old history.", `/manage/sites/${id}/remove`)}`);
}

const checkbox = (name, checked, label) => html`<label class="choice"><input type="checkbox" name="${name}" value="1"${checked && html` checked`}>${label}</label>`;

const isColor = (value) => /^(#|light-dark)/.test(value ?? "");

// `themes` is a list of { id, about, colors, values }. `colors` are light-mode
// values for the drawing, and `values` are what the variables table shows.
export function lookPage(ctx, values, themes) {
  const current = themes.find((t) => t.id === values.theme) ?? themes[0];
  return shell({ ...ctx, tab: "look", title: "Look" }, html`
  <div class="head"><h1>Look</h1></div>
  <p class="soft">The live view shows your changes as you make them. Visitors don't see them until you save.</p>
  <form id="look" method="post" action="/manage/look" enctype="multipart/form-data">
    <h2>Theme</h2>
    <fieldset class="card themes" aria-label="Theme">${themes.map((t) => html`<label class="theme"><input type="radio" name="theme" value="${t.id}"${t === current && html` checked`}>${raw(thumbnail(t.id, t.colors))}<b>${t.id[0].toUpperCase() + t.id.slice(1)}</b><span class="soft">${t.about}</span></label>`)}</fieldset>
    <h2>Branding</h2>
    <div class="card">
      <div class="field"><label for="title">Name</label><input id="title" name="title" value="${values.title}" maxlength="80" required></div>
      <div class="field"><label for="description">Description</label><input id="description" name="description" value="${values.description}" maxlength="300"></div>
      <div class="field"><label for="logo">Logo</label>${values.logo && html`<img class="logo-now" src="/brand/logo?v=${values.logo}" alt="Current logo">`}
        <input id="logo" name="logo" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml">
        <p class="hint">PNG, JPEG, WebP or SVG, up to 200 KB. It becomes the icon in the browser tab and here in the manager. A new logo appears after you save.</p>
        ${values.logo && checkbox("removeLogo", false, "Remove the logo")}</div>
      <div class="field"><span class="name">Brand color</span>${checkbox("useAccent", values.accent, "Use my own color for buttons and links")}
        <input type="color" name="accent" aria-label="Brand color" value="${values.accent || "#1f4e8c"}"></div>
      <div class="field"><label for="home">Your website (optional)</label><input id="home" name="home" type="url" value="${values.home}" placeholder="https://example.com/"><p class="hint">Your name and logo link here.</p></div>
      <div class="field"><label for="footer">Footer text (optional)</label><input id="footer" name="footer" value="${values.footer}" maxlength="300"></div>
      ${checkbox("poweredBy", values.poweredBy, "Show \"Powered by Uplight\" in the footer")}
      ${checkbox("manageLink", values.manageLink, "Show a Manage link in the footer")}
    </div>
    <h2>Time zone</h2>
    <div class="card"><label for="timezone">Time zone</label><select id="timezone" name="timezone">${[...new Set(["UTC", values.timezone, ...Intl.supportedValuesOf("timeZone")])].map((z) => html`<option${z === values.timezone && html` selected`}>${z}</option>`)}</select>
      <p class="hint">Used for every time on the status page and here. Daily history bars always run midnight to midnight UTC.</p></div>
    <h2>Custom CSS</h2>
    <div class="card"><label for="css">CSS</label><textarea id="css" name="css" class="code" rows="12" spellcheck="false" maxlength="20000" placeholder=":root {&#10;  --radius: 0;&#10;}">${values.css}</textarea>
      <p class="hint">Runs after the theme, so it overrides anything, in light and dark mode alike. For a color, light-dark(a, b) sets the light one and then the dark one. These variables work in every theme:</p>
      <div class="scroll"><table style="margin-top:14px"><thead><tr><th>Variable</th><th>What it sets</th><th>In this theme</th><th></th></tr></thead><tbody>
      ${VARIABLES.map(([name, about]) => {
        const value = current.values[name];
        return html`<tr data-name="${name}" data-values="${JSON.stringify(Object.fromEntries(themes.map((t) => [t.id, t.values[name]])))}"><td><code>${name}</code></td><td>${about}</td><td><span class="swatch"${isColor(value) && html` style="background:${value}"`}></span><code class="value">${value}</code></td><td><button type="button" class="small insert" aria-label="Insert ${name}">Insert</button></td></tr>`;
      })}</tbody></table></div>
      <p class="hint" style="margin-top:12px">Useful classes: <code>.brand</code> <code>.logo</code> <code>.headline</code> <code>.site</code> <code>.name</code> <code>.state</code> <code>.days</code> <code>.notice</code> <code>.incident</code> <code>.button</code> <code>.foot</code>. The page's <code>body</code> also has a class for the overall status: <code>up</code>, <code>partial</code>, <code>down</code>, <code>maintenance</code>, <code>delayed</code> or <code>pending</code>.</p></div>
    <div class="save actions"><button class="primary">Save</button><span class="soft" id="unsaved" role="status"></span></div>
  </form>`);
}

const siteName = (settings, id) => settings.sites.find((s) => s.id === id)?.name ?? `${id} (removed)`;

export function incidentsPage(ctx, incidents, now) {
  const { settings } = ctx;
  return shell({ ...ctx, tab: "incidents", title: "Incidents" }, html`
  <div class="head"><h1>Incidents</h1></div>
  <p class="soft">Uplight opens and closes these by itself. Open one to post an update for visitors or correct the details.</p>
  ${incidents.length === 0 ? html`<div class="card">No incidents yet.</div>` : html`<div class="card list">${incidents.map((i) => html`<div class="item"><div><span class="name">${siteName(settings, i.site_id)}</span> <span class="${!i.ended_at && "down"}">${!i.ended_at && "Ongoing, "}${duration((i.ended_at ?? now) - i.started_at)}</span><br><span class="soft">${i.reason}. ${formatTime(i.started_at, settings.timezone)}</span></div>
    <a class="button small" href="/manage/incidents/${i.id}" aria-label="Open incident for ${siteName(settings, i.site_id)}">Open</a></div>`)}</div>`}`);
}

export function incidentPage(ctx, incident, updates, draft = {}) {
  const { settings } = ctx;
  const tz = settings.timezone;
  const base = `/manage/incidents/${incident.id}`;
  return shell({ ...ctx, tab: "incidents", title: "Incident" }, html`
  <div class="head"><h1>${siteName(settings, incident.site_id)}</h1><a href="/manage/incidents">Back to incidents</a></div>
  <form class="card" method="post" action="${base}/updates">
    <div class="field"><label for="message">Post an update</label><textarea id="message" name="message" rows="3" maxlength="1000" required placeholder="We're investigating and will post again soon.">${draft.message}</textarea></div>
    <button class="primary">Post update</button></form>
  ${updates.length > 0 && html`<h2>Updates</h2><div class="card list">${updates.map((u) => html`<div class="item"><div><p class="text" style="margin:0">${u.message}</p><span class="soft">${formatTime(u.posted_at, tz)}</span></div>
    <form method="post" action="${base}/updates/${u.id}/remove"><button class="small danger">Remove</button></form></div>`)}</div>`}
  <h2>Details</h2>
  <form class="card" method="post" action="${base}">
    <div class="field"><label for="reason">Reason</label><input id="reason" name="reason" value="${draft.reason ?? incident.reason}" maxlength="200" required></div>
    <div class="two"><div class="field"><label for="started">Started</label><input id="started" name="started" type="datetime-local" value="${draft.started ?? toInput(incident.started_at, tz)}" required></div>
    ${incident.ended_at ? html`<div class="field"><label for="ended">Ended</label><input id="ended" name="ended" type="datetime-local" value="${draft.ended ?? toInput(incident.ended_at, tz)}" required></div>` : html`<div class="field"><span class="name">Ended</span><p class="soft">Still ongoing. It closes when the site recovers.</p></div>`}</div>
    <p class="hint" style="margin-bottom:16px">Times are in ${tz}. Editing or removing an incident doesn't change the uptime figures.</p>
    <button>Save details</button></form>
  ${removeBox("Remove this incident", "It disappears from the status page along with its updates.", `${base}/remove`)}`);
}

export function maintenancePage(ctx, items, now) {
  const tz = ctx.settings.timezone;
  return shell({ ...ctx, tab: "maintenance", title: "Maintenance" }, html`
  <div class="head"><h1>Maintenance</h1><a class="button primary" href="/manage/maintenance/new">Schedule maintenance</a></div>
  <p class="soft">Visitors see the notice right away. During the window, the sites you pick aren't checked, so planned downtime doesn't count against them.</p>
  ${items.length === 0 ? html`<div class="card">Nothing scheduled.</div>` : html`<div class="card list">${items.map((m) => {
    const state = m.ends_at <= now ? "Finished" : m.starts_at <= now ? "In progress" : "Scheduled";
    return html`<div class="item"><div><span class="name">${m.title}</span> ${state}<br><span class="soft">${formatTime(m.starts_at, tz)} to ${formatTime(m.ends_at, tz)}</span></div>
      <div class="actions">${state === "In progress" && html`<form method="post" action="/manage/maintenance/${m.id}/end"><button class="small">End now</button></form>`}<a class="button small" href="/manage/maintenance/${m.id}" aria-label="Edit ${m.title}">Edit</a></div></div>`;
  })}</div>`}`);
}

export function maintenanceForm(ctx, values, id) {
  const { settings } = ctx;
  const title = id ? "Edit maintenance" : "Schedule maintenance";
  return shell({ ...ctx, tab: "maintenance", title }, html`
  <div class="head"><h1>${title}</h1><a href="/manage/maintenance">Back to maintenance</a></div>
  <form class="card" method="post" action="/manage/maintenance/${id ?? "new"}">
    <div class="field"><label for="title">Title</label><input id="title" name="title" value="${values.title}" maxlength="120" required placeholder="Database upgrade"></div>
    <div class="field"><label for="details">Details (optional)</label><textarea id="details" name="details" rows="3" maxlength="1000">${values.details}</textarea></div>
    <div class="two"><div class="field"><label for="starts">Starts</label><input id="starts" name="starts" type="datetime-local" value="${values.starts}" required></div>
    <div class="field"><label for="ends">Ends</label><input id="ends" name="ends" type="datetime-local" value="${values.ends}" required></div></div>
    <p class="hint" style="margin-bottom:16px">Times are in ${settings.timezone}. You can change that under Look.</p>
    <fieldset><legend>Affected sites</legend>${settings.sites.map((s) => html`<label class="choice"><input type="checkbox" name="sites" value="${s.id}"${values.sites.includes(s.id) && html` checked`}>${s.name}</label>`)}
      <p class="hint">Pick none to show the notice without pausing any checks.</p></fieldset>
    <button class="primary">Save</button></form>
  ${id && removeBox("Remove this maintenance", "The notice disappears from the status page.", `/manage/maintenance/${id}/remove`)}`);
}

export function requestsPage(ctx, items) {
  const { requests, timezone } = ctx.settings;
  const goesTo = [requests.emailTo && `email to ${requests.emailTo}`, requests.webhook && "your webhook"].filter(Boolean).join(" and ");
  return shell({ ...ctx, tab: "requests", title: "Requests" }, html`
  <div class="head"><h1>Requests</h1><a class="button" href="/manage/requests/settings">Form and forwarding</a></div>
  <p class="soft">${!requests.open ? "The request form is off." : goesTo ? `New requests are saved here and sent by ${goesTo}.` : "New requests are saved here. They aren't being sent anywhere else yet."}</p>
  ${items.length === 0 ? html`<div class="card">No requests yet.</div>` : html`<div class="card list">${items.map((r) => html`<div class="item"><div>
      <span class="name">${r.about}</span> ${r.done ? html`<span class="soft">Done</span>` : ""}<br>
      <span class="soft">${r.email ? html`<a href="mailto:${r.email}">${r.email}</a>, ` : "No email, "}${formatTime(r.created_at, timezone)}</span>
      <p class="text" style="margin:8px 0 0">${r.message}</p>${r.problem && html`<p class="down" style="margin:8px 0 0">Not forwarded: ${r.problem}</p>`}</div>
    <form class="actions" method="post" action="/manage/requests/${r.id}"><button class="small" name="action" value="${r.done ? "reopen" : "done"}">${r.done ? "Reopen" : "Mark done"}</button><button class="small danger" name="action" value="remove">Delete</button></form></div>`)}</div>`}`);
}

export function requestSettingsPage(ctx, values) {
  return shell({ ...ctx, tab: "requests", title: "Form and forwarding" }, html`
  <div class="head"><h1>Form and forwarding</h1><a href="/manage/requests">Back to requests</a></div>
  <form method="post" action="/manage/requests/settings">
    <div class="card">${checkbox("open", values.open, "Show the \"Submit a request\" button on the status page")}
      <p class="hint">Requests are always saved here. A hidden field, a timer and a limit per visitor keep most spam out.</p></div>
    <h2>Send by email</h2>
    <div class="card"><p class="soft">Uses Cloudflare's email service. The From address must be on a domain you've set up under Email in the Cloudflare dashboard. The To address must be one of your verified destination addresses there.</p>
      <div class="two"><div class="field"><label for="emailTo">To</label><input id="emailTo" name="emailTo" type="email" value="${values.emailTo}" placeholder="you@example.com"></div>
      <div class="field"><label for="emailFrom">From</label><input id="emailFrom" name="emailFrom" type="email" value="${values.emailFrom}" placeholder="status@yourdomain.com"></div></div>
      <p class="hint">Leave both empty to turn email off. Replies go to the visitor if they gave an address.</p></div>
    <h2>Send to an automation</h2>
    <div class="card"><label for="webhook">Webhook address</label><input id="webhook" name="webhook" type="url" value="${values.webhook}" placeholder="https://">
      <p class="hint">Works with Discord, Slack, Zapier, Make, n8n or another Cloudflare Worker. Each request is sent as JSON.</p></div>
    <div class="save actions"><button class="primary" name="action" value="save">Save</button><button name="action" value="test">Save and send a test</button></div>
  </form>`);
}

export const notFoundPage = (ctx) => shell({ ...ctx, title: "Not found" }, html`<h1>Not found</h1><p style="margin-top:12px">That page doesn't exist, or the item was removed. <a href="/manage">Go to sites</a></p>`);
