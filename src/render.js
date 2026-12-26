import { escapeHtml, compile } from "./template.js";
import { uplightIcon } from "./icon.js";
import { BASE_CSS, PARTIALS } from "./partials.js";
import { variableStyles } from "./variables.js";
import { applyMode, settingsDialog } from "./visitor.js";

const compiled = new Map();
function compileOnce(source) {
  if (!compiled.has(source)) compiled.set(source, compile(source, PARTIALS));
  return compiled.get(source);
}

// Black or white, whichever is easier to read on the color (WCAG luminance).
export function textOn(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? "#000000" : "#ffffff";
}

// Order matters: base, theme, brand color, then custom CSS, so each can
// override the one before it.
function finish(html, settings, view, extraHead = "") {
  const accent = settings.accent ? `<style>:root{--accent:${settings.accent};--on-accent:${textOn(settings.accent)}}</style>` : "";
  const icon = view.logo
    ? `<link rel="icon" href="${escapeHtml(view.logo)}">`
    : `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,${encodeURIComponent(uplightIcon(view.status))}">`;
  const css = settings.css ? `<style>${settings.css}</style>` : "";
  return html
    .replace("<head>", () => `<head><style>${BASE_CSS}</style>`)
    .replace("</head>", () => `${icon}${extraHead}${accent}${css}</head>`);
}

// `script` keeps the page current and adds the pop-ups. Without scripts, the
// page reloads itself instead. `choice` is the visitor's own theme, if any.
export function renderStatus(themes, settings, view, { script = "", choice = { theme: "", mode: "" } } = {}) {
  const canSwitch = Boolean(settings.visitorThemes && script);
  // A theme can be deleted from the code while it's still the saved choice.
  const theme = themes[choice.theme || settings.theme] ?? Object.values(themes)[0];
  const html = finish(compileOnce(theme.source)({ ...view, canSwitch }), settings, view, script && `<noscript><meta http-equiv="refresh" content="60"></noscript><script type="module">${script}</script>`);
  return applyMode(canSwitch ? html.replace("</body>", () => `${settingsDialog(themes, settings, choice)}</body>`) : html, choice.mode);
}

const REQUEST_PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Submit a request: {{title}}</title>
<style>VARIABLES</style>
<style>
  main { max-width: 620px; padding-block: clamp(28px, 6vh, 64px) 56px; }
  h1 { font-size: clamp(1.9rem, 5vw, 2.6rem); line-height: 1.12; letter-spacing: -.02em; margin: clamp(28px, 6vh, 56px) 0 8px; }
  form { margin-top: 28px; } .field { margin-bottom: 20px; } label { display: block; font-weight: 600; margin-bottom: 5px; }
  input, select, textarea { width: 100%; font: inherit; color: var(--ink); background: var(--card); border: 1px solid var(--soft); border-radius: var(--radius); padding: 10px 12px; }
  .problem { border: 2px solid var(--down); border-radius: var(--radius); padding: 14px 18px; margin-bottom: 20px; } .back { display: inline-block; margin-top: 24px; }
  /* Off screen, not display:none, because some bots skip hidden fields. */
  .extra { position: absolute; left: -9999px; width: 1px; height: 1px; overflow: hidden; }
</style>
</head>
<body>
<main class="wrap">
  <p>{{>brand}}</p>
  {{#sent}}
  <h1>Request sent</h1>
  <p>Thanks. Your message has reached us.</p>
  {{#code}}<p>Your request code is <strong>{{code}}</strong>. Mention it if you contact us about this again.</p>{{/code}}
  {{/sent}}
  {{^sent}}
  <h1>Submit a request</h1>
  <p class="soft">Report a problem or ask a question.</p>
  <form method="post" action="/request">
    {{#problem}}<p class="problem" role="alert">{{problem}}</p>{{/problem}}
    <div class="field"><label for="site">What is this about?</label>
      <select id="site" name="site"><option value="">Something else</option>{{#choices}}<option value="{{id}}"{{#selected}} selected{{/selected}}>{{name}}</option>{{/choices}}</select></div>
    <div class="field"><label for="email">Your email (optional)</label>
      <input id="email" name="email" type="email" maxlength="200" autocomplete="email" value="{{email}}"><p class="soft">Add it if you'd like a reply.</p></div>
    <div class="field"><label for="message">Message</label>
      <textarea id="message" name="message" rows="6" maxlength="4000" required>{{message}}</textarea></div>
    <div class="extra" aria-hidden="true"><label for="website">Leave this empty</label><input id="website" name="website" tabindex="-1" autocomplete="off"></div>
    <input type="hidden" name="opened" value="{{opened}}">
    <button class="button">Send request</button>
  </form>
  {{/sent}}
  <a class="back" href="/">Back to the status page</a>
</main>
</body>
</html>`;

// A day for every site, or for one when `service` is set.
const DAY_PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{{#service}}{{name}}, {{/service}}{{day}}: {{title}}</title>
<style>VARIABLES</style>
<style>
  main { max-width: 820px; padding-block: clamp(28px, 5vh, 52px) 56px; }
  h1 { font-size: clamp(2rem, 5.5vw, 3.2rem); line-height: 1.06; letter-spacing: -.03em; margin: clamp(28px, 6vh, 56px) 0 20px; }
  .move { display: flex; flex-wrap: wrap; gap: 8px 26px; } .move a:last-child { margin-left: auto; }
  h2 { margin: 48px 0 16px; } .on-folder { margin: 30px 0 10px; font-size: 1.15rem; } .on-day { display: flex; justify-content: space-between; align-items: center; gap: 20px; padding: 16px 0; border-top: 1px solid var(--line); }
  .on-day a { text-decoration-color: transparent; } .on-day a:hover { text-decoration-color: currentColor; } .service { font-size: 1.35rem; margin: clamp(28px, 6vh, 56px) 0 6px; } .service + h1 { margin-top: 0; }
  .figures { display: flex; flex-wrap: wrap; gap: 14px 56px; margin: 36px 0; } .figures b { display: block; font-size: 2rem; line-height: 1.15; letter-spacing: -.02em; font-weight: 600; } .chart { margin-top: 32px; }
  .on-day .days { width: 12px; height: 34px; flex: none; margin-right: 18px; } .on-day .name { margin-right: auto; }
</style>
</head>
<body>
<main class="wrap">
  <p>{{>brand}}</p>
  {{#service}}<div class="service name">{{>siteName}}</div>{{/service}}
  <h1>{{day}}</h1>
  <nav class="move" aria-label="Days">{{#earlier}}<a href="{{earlier}}">Day before</a>{{/earlier}}{{#later}}<a href="{{later}}">Day after</a>{{/later}}{{#service}}<a href="{{dayHref}}">All services this day</a>{{/service}}<a href="/">Back to the status page</a></nav>
  {{#service}}
  {{#empty}}<p class="figures">{{empty}}</p>{{/empty}}
  {{^empty}}<div class="figures">{{#figures}}<div><b>{{value}}</b><span class="soft">{{label}}</span></div>{{/figures}}</div>{{/empty}}
  {{>days}}
  {{>chart}}
  {{/service}}
  {{^service}}<h2>Services</h2>
  {{#folders}}{{#folder}}<h3 class="on-folder">{{folder}}</h3>{{/folder}}{{#sites}}<div class="on-day"><span class="days" aria-hidden="true"><span class="{{status}}"{{#cut}} style="--ok:{{ok}}%"{{/cut}}></span></span><span class="name">{{>siteLogo}}<a href="{{href}}">{{name}}</a></span><span class="soft">{{summary}}</span></div>{{/sites}}{{/folders}}{{/service}}
  <h2>What happened</h2>
  {{^incidents}}<p class="soft">No incidents on this day.</p>{{/incidents}}
  {{#incidents}}<article class="incident {{#ongoing}}ongoing{{/ongoing}}">
    <div class="row"><h3>{{>siteLogo}}{{site}}</h3><span class="took">{{#ongoing}}Down for {{duration}} so far{{/ongoing}}{{^ongoing}}Resolved after {{duration}}{{/ongoing}}</span></div>
    <p>{{reason}}</p><p class="soft">{{>when}}</p>{{>updates}}
  </article>{{/incidents}}
</main>
</body>
</html>`;

export function renderDayPage(themes, settings, view, script, choice) {
  const theme = themes[choice.theme || settings.theme] ?? Object.values(themes)[0];
  return applyMode(finish(compileOnce(DAY_PAGE.replace("VARIABLES", () => variableStyles(theme.source)))(view), settings, view, `<script type="module">${script}</script>`), choice.mode);
}

export function renderRequestPage(themes, settings, view, choice) {
  const theme = themes[choice.theme || settings.theme] ?? Object.values(themes)[0];
  return applyMode(finish(compileOnce(REQUEST_PAGE.replace("VARIABLES", () => variableStyles(theme.source)))(view), settings, view), choice.mode);
}
