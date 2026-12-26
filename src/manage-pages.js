import { MIN_PASSWORD_LENGTH } from "./auth.js";
import { MAX_SITES, METHODS } from "./config.js";
import { html } from "./html.js";
import { duration, formatTime, toInput } from "./time.js";

const MESSAGES = {
  saved: "Saved. The public page updates within a minute.",
  removed: "Removed.",
  posted: "Update posted.",
  ended: "Maintenance ended. Checks start again within a minute.",
};
const STATUS = { up: "Up", down: "Down", maintenance: "Maintenance", pending: "Checking" };

const CSS = html`<style>
  :root { --bg: #f5f6f8; --card: #fff; --ink: #1c2230; --soft: #5a6376; --line: #dce0e7; --field: #aab2c0; --accent: #24508f; --on: #fff; --good: #23704a; --bad: #b3261e; }
  @media (prefers-color-scheme: dark) { :root { color-scheme: dark; --bg: #15181e; --card: #1e222a; --ink: #e9ecf1; --soft: #a0a8b7; --line: #323844; --field: #596274; --accent: #8db4ec; --on: #11151b; --good: #69c394; --bad: #f28b82; } }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--ink); font: 16px/1.5 system-ui, sans-serif; }
  .wrap { max-width: 860px; margin: 0 auto; padding: 0 20px; }
  .top { background: var(--card); border-bottom: 1px solid var(--line); }
  .bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 20px; padding-top: 16px; }
  nav { display: flex; gap: 4px 24px; flex-wrap: wrap; margin-top: 10px; }
  nav a { padding: 8px 0; color: var(--soft); text-decoration: none; border-bottom: 3px solid transparent; } nav a:hover { color: var(--ink); }
  nav a[aria-current] { color: var(--ink); font-weight: 600; border-color: var(--accent); }
  main.wrap { padding-top: 28px; padding-bottom: 72px; }
  h1 { font-size: 1.5rem; margin: 0; } h2 { font-size: 1.15rem; margin: 36px 0 12px; } p { margin: 0 0 12px; }
  a { color: var(--accent); } .soft { color: var(--soft); font-size: .92rem; }
  .head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 18px; }
  .card { background: var(--card); border: 1px solid var(--line); border-radius: 8px; padding: 20px; }
  .list { padding: 0; } .item { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px; padding: 14px 20px; } .item + .item { border-top: 1px solid var(--line); }
  .item > div:first-child { flex: 1 1 240px; min-width: 0; overflow-wrap: anywhere; } .name { font-weight: 600; }
  .actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; } form { margin: 0; }
  .up { color: var(--good); } .down { color: var(--bad); font-weight: 600; } .pending, .maintenance { color: var(--soft); }
  label, legend { display: block; font-weight: 600; margin-bottom: 4px; padding: 0; } .field { margin-bottom: 20px; } fieldset { border: 0; padding: 0; margin: 0 0 20px; }
  .hint { color: var(--soft); font-size: .9rem; margin: 4px 0 0; }
  input:not([type=radio], [type=checkbox]), select, textarea { width: 100%; font: inherit; color: var(--ink); background: var(--bg); border: 1px solid var(--field); border-radius: 5px; padding: 9px 11px; }
  .two { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 0 20px; }
  .choice { display: flex; gap: 10px; align-items: baseline; padding: 5px 0; font-weight: normal; margin: 0; } .choice a { margin-left: auto; }
  button, .button { font: inherit; font-weight: 600; cursor: pointer; display: inline-block; text-decoration: none; padding: 8px 15px; border-radius: 5px; border: 1px solid var(--field); background: var(--card); color: var(--ink); }
  .primary { background: var(--accent); border-color: var(--accent); color: var(--on); } .danger { color: var(--bad); border-color: var(--bad); }
  button:disabled { opacity: .35; cursor: default; } .small { padding: 4px 10px; font-size: .92rem; }
  :focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
  .note { border-left: 4px solid var(--good); background: var(--card); padding: 11px 16px; margin-bottom: 20px; } .note.bad { border-color: var(--bad); }
  details { margin-top: 28px; } summary { cursor: pointer; color: var(--bad); margin-bottom: 10px; }
  .text { white-space: pre-line; overflow-wrap: anywhere; } .narrow { max-width: 420px; margin: 12vh auto 0; } code { font-size: .92em; }
</style>`;

const page = (title, body) => html`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>${title} - Uplight</title>${CSS}</head><body>${body}</body></html>`;

const TABS = [["sites", "/manage", "Sites"], ["incidents", "/manage/incidents", "Incidents"], ["maintenance", "/manage/maintenance", "Maintenance"], ["look", "/manage/look", "Look"]];

const problemNote = (problem) => problem && html`<p class="note bad" role="alert">${problem}</p>`;

function shell({ settings, account, tab, title, message, problem }, body) {
  return page(title, html`<div class="top"><div class="wrap">
    <div class="bar"><span class="name">${settings.title}</span><div class="actions"><a href="/" target="_blank">View public page</a>
      ${account ? html`<span class="soft">${account}</span><a class="button small" href="/cdn-cgi/access/logout">Sign out</a>` : html`<form method="post" action="/manage/logout"><button class="small">Sign out</button></form>`}</div></div>
    <nav aria-label="Manage">${TABS.map(([id, href, label]) => html`<a href="${href}"${id === tab ? html` aria-current="page"` : ""}>${label}</a>`)}</nav>
  </div></div>
  <main class="wrap">${MESSAGES[message] && html`<p class="note" role="status">${MESSAGES[message]}</p>`}${problemNote(problem)}${body}</main>`);
}

const removeBox = (summary, warning, action) => html`<details><summary>${summary}</summary>
  <p>${warning}</p><form method="post" action="${action}"><button class="danger">${summary}</button></form></details>`;

const audienceHelp = (aud) => html`<p>Cloudflare login is working. To finish, add a <strong>secret</strong> named <code>ACCESS_AUD</code> to this Worker with this value:</p><p><code class="text">${aud}</code></p>`;

export const setupPage = (tooShort, aud) => page("Set up sign-in", html`<main class="wrap narrow"><div class="card">
  <h1 style="margin-bottom:12px">Set up sign-in first</h1>
  ${aud ? audienceHelp(aud) : html`<p>${tooShort ? `The password is too short. It needs at least ${MIN_PASSWORD_LENGTH} characters.` : "This page stays off until you choose how to sign in."}</p>
  <p><strong>Cloudflare login:</strong> protect the path <code>/manage</code> with Cloudflare Access, then come back here. This page will show you the last step.</p>
  <p><strong>Password:</strong> in the Cloudflare dashboard, open this Worker's settings and add a <strong>secret</strong> named <code>ADMIN_PASSWORD</code> with at least ${MIN_PASSWORD_LENGTH} characters.</p>`}</div></main>`);

export const accessMissingPage = (aud) => page("Sign-in blocked", html`<main class="wrap narrow"><div class="card">
  <h1 style="margin-bottom:12px">Sign-in blocked</h1>
  ${aud ? html`<p>You're signed in to Cloudflare, but through a different Access application than the one in <code>ACCESS_AUD</code>. If you recreated the application, update that secret to:</p><p><code class="text">${aud}</code></p>`
    : html`<p>This page needs Cloudflare login, and Cloudflare Access isn't protecting this address. Open <code>/manage</code> on the address you set up in Access, or add this one there.</p>`}</div></main>`);

export const loginPage = (problem) => page("Sign in", html`<main class="wrap narrow"><div class="card">
  <h1 style="margin-bottom:18px">Sign in to Uplight</h1>${problemNote(problem)}
  <form method="post" action="/manage/login"><div class="field"><label for="password">Password</label>
    <input id="password" name="password" type="password" autocomplete="current-password" required autofocus></div>
    <button class="primary">Sign in</button></form></div></main>`);

export function sitesPage(ctx, states) {
  const { sites } = ctx.settings;
  return shell({ ...ctx, tab: "sites", title: "Sites" }, html`
  <div class="head"><h1>Sites</h1>${sites.length < MAX_SITES ? html`<a class="button primary" href="/manage/sites/new">Add a site</a>` : html`<span class="soft">You've reached the limit of ${MAX_SITES} sites.</span>`}</div>
  ${sites.length === 0 ? html`<div class="card"><p>No sites yet.</p><p class="soft">Add the first one and Uplight checks it every minute.</p></div>` : html`<div class="card list">${sites.map((site, i) => {
    const status = states[site.id]?.status ?? "pending";
    return html`<div class="item"><div><span class="name">${site.name}</span> <span class="${status}">${STATUS[status]}</span><br><span class="soft">${site.url}</span></div>
      <form class="actions" method="post" action="/manage/sites/${site.id}/move">
        <button class="small" name="by" value="-1" aria-label="Move ${site.name} up"${i === 0 && html` disabled`}>Move up</button>
        <button class="small" name="by" value="1" aria-label="Move ${site.name} down"${i === sites.length - 1 && html` disabled`}>Move down</button>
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

export function lookPage(ctx, values, themes) {
  return shell({ ...ctx, tab: "look", title: "Look" }, html`
  <div class="head"><h1>Look</h1></div>
  <form class="card" method="post" action="/manage/look">
    <div class="field"><label for="title">Title</label><input id="title" name="title" value="${values.title}" maxlength="80" required></div>
    <div class="field"><label for="description">Description</label><input id="description" name="description" value="${values.description}" maxlength="300"></div>
    <fieldset><legend>Theme</legend>${themes.map((t) => html`<div class="choice"><input type="radio" id="theme-${t}" name="theme" value="${t}"${t === values.theme && html` checked`}><label for="theme-${t}" class="choice" style="flex:1">${t[0].toUpperCase() + t.slice(1)}</label><a href="/manage/preview/${t}" target="_blank" aria-label="Preview ${t}">Preview</a></div>`)}</fieldset>
    <div class="field"><label for="timezone">Time zone</label><select id="timezone" name="timezone">${[...new Set(["UTC", values.timezone, ...Intl.supportedValuesOf("timeZone")])].map((z) => html`<option${z === values.timezone && html` selected`}>${z}</option>`)}</select>
      <p class="hint">Used for every time on the status page and here. Daily history bars always run midnight to midnight UTC.</p></div>
    <button class="primary">Save</button>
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

export const notFoundPage = (ctx) => shell({ ...ctx, title: "Not found" }, html`<h1>Not found</h1><p style="margin-top:12px">That page doesn't exist, or the item was removed. <a href="/manage">Go to sites</a></p>`);
