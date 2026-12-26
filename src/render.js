import { escapeHtml, compile } from "./template.js";
import { uplightIcon } from "./icon.js";
import { BASE_CSS, PARTIALS } from "./partials.js";
import { variableStyles } from "./variables.js";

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

export function renderStatus(themes, settings, view, { preview = false } = {}) {
  // A theme can be deleted from the code while it's still the saved choice.
  const theme = themes[settings.theme] ?? Object.values(themes)[0];
  return finish(compileOnce(theme.source)(view), settings, view, preview ? "" : '<meta http-equiv="refresh" content="60">');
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
  .problem { border-color: var(--down); } .back { display: inline-block; margin-top: 24px; }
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
  {{/sent}}
  {{^sent}}
  <h1>Submit a request</h1>
  <p class="soft">Report a problem or ask a question.</p>
  <form method="post" action="/request">
    {{#problem}}<p class="notice problem" role="alert">{{problem}}</p>{{/problem}}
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

export function renderRequestPage(themes, settings, view) {
  const theme = themes[settings.theme] ?? Object.values(themes)[0];
  return finish(compileOnce(REQUEST_PAGE.replace("VARIABLES", () => variableStyles(theme.source)))(view), settings, view);
}
