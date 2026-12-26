import { escapeHtml } from "./template.js";
import { thumbnail } from "./thumbnails.js";
import { variableDefaults, variableStyles } from "./variables.js";

// What a visitor picked under Settings on the status page. It lives in a cookie
// that only their browser has, such as "uplight=compact.dark". An empty part
// means "whatever the owner chose" or "whatever the device uses".
const COOKIE = /(?:^|;\s*)uplight=([a-z0-9-]*)\.(light|dark)?(?:;|$)/;

export function readChoice(request, settings, themes) {
  const [, theme = "", mode = ""] = (settings.visitorThemes && request.headers.get("Cookie")?.match(COOKIE)) || [];
  return { theme: Object.hasOwn(themes, theme) ? theme : "", mode };
}

// Makes every light or dark rule on the page follow the visitor instead of the
// device. One of the two sizes is always true, and the other never is.
export const applyMode = (html, mode) =>
  mode ? html.replace(/\(\s*prefers-color-scheme:\s*(light|dark)\s*\)/g, (_, wanted) => (wanted === mode ? "(min-width: 0)" : "(max-width: 0)")) : html;

const capital = (text) => text[0].toUpperCase() + text.slice(1);
const pictures = new Map();
function picture(id, source) {
  if (!pictures.has(id)) pictures.set(id, thumbnail(id, variableDefaults(source)));
  return pictures.get(id);
}

export function settingsDialog(themes, settings, choice) {
  const current = choice.theme || settings.theme;
  const hasModes = variableStyles((themes[current] ?? Object.values(themes)[0]).source).includes("prefers-color-scheme");
  const radio = (name, value, checked, label) => `<label><input type="radio" name="${name}" value="${value}"${checked ? " checked" : ""}>${label}</label>`;
  return `<dialog class="settings" id="settings" aria-labelledby="settings-title"><form method="dialog">
  <div class="row"><h2 id="settings-title">Settings</h2><button class="button">Done</button></div>
  <fieldset${hasModes ? "" : " disabled"}><legend>Colors</legend><div class="modes">${[["", "Automatic"], ["light", "Light"], ["dark", "Dark"]].map(([value, label]) => radio("mode", value, value === choice.mode, `<span>${label}</span>`)).join("")}</div>${hasModes ? "" : `<p class="soft">This theme has one set of colors.</p>`}</fieldset>
  <fieldset><legend>Theme</legend><div class="looks">${Object.entries(themes).map(([id, { source }]) => radio("theme", id === settings.theme ? "" : id, id === current, `${picture(id, source)}<span>${escapeHtml(capital(id))}${id === settings.theme ? ` <span class="soft">Default</span>` : ""}</span>`)).join("")}</div></fieldset>
  <p class="soft">Only changes what you see, in this browser.</p></form></dialog>`;
}
