import { isTimezone } from "./time.js";

// The free plan allows 50 outside requests per run. 40 leaves headroom.
export const MAX_SITES = 40;
export const METHODS = ["GET", "HEAD", "POST"];
// How often something that pings Uplight does so, in minutes.
export const BEAT_EVERY = [1, 5, 10, 15, 30, 60, 360, 720, 1440, 10080];

// These send pings to Uplight instead of being checked at an address.
export const isHeartbeat = (site) => site.every !== undefined;

const MAX_CSS = 20_000;

export const DEFAULTS = {
  description: "",
  timezone: "UTC",
  theme: "standard",
  accent: "", // A color like "#1f4e8c". Empty uses the theme's own.
  home: "", // Where your name and logo link to.
  footer: "",
  manageLink: true,
  visitorThemes: true, // Visitors can pick another theme for themselves.
  css: "",
  folders: [], // Names, in order. Kept so a folder can be empty.
  logo: null, // Set by uploading one at /manage.
  requests: { open: true, emailTo: "", emailFrom: "", webhook: "", keepDays: { inbox: 0, archive: 0, done: 30 } },
  // `address` is where your status page is, so alerts can link to it.
  alerts: { emailTo: "", emailFrom: "", webhook: "", recovery: true, address: "" },
};

export const MAX_FOLDER_NAME = 40;

// Sites by folder, in order. Ones without a folder come first, under "".
export function groupSites(sites) {
  const folders = new Map([["", []]]);
  for (const site of sites) {
    const name = site.folder ?? "";
    if (!folders.has(name)) folders.set(name, []);
    folders.get(name).push(site);
  }
  return [...folders].map(([folder, inside]) => ({ folder, sites: inside })).filter(({ sites: inside }) => inside.length > 0);
}

export const folderNames = ({ sites, folders }) => [...new Set([...folders, ...sites.map((s) => s.folder).filter(Boolean)])];

// The same for the manager: every folder, in its own order, even empty ones.
export const allGroups = (settings) =>
  ["", ...folderNames(settings)].map((folder) => ({ folder, sites: settings.sites.filter((s) => (s.folder ?? "") === folder) }));

export const isEmail = (value) => value.length <= 200 && /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(value);

const isHttpUrl = (value) => {
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
};

// These return a message for the person fixing it, or null if all is well.
export function siteProblem(site) {
  if (!/^[a-z0-9-]{1,60}$/.test(site.id ?? "")) return `"${site.id}" is not a valid id. Use a-z, 0-9 and dashes.`;
  if (!site.name) return "Enter a name.";
  if (site.name.length > 60) return "Keep the name under 60 characters.";
  if (site.about !== undefined && site.about.length > 120) return "Keep the description under 120 characters.";
  if (site.folder !== undefined && site.folder.length > MAX_FOLDER_NAME) return `Keep the folder name under ${MAX_FOLDER_NAME} characters.`;
  if (site.link !== undefined && !isHttpUrl(site.link)) return "The public link must start with https:// or http://.";
  if (isHeartbeat(site)) return BEAT_EVERY.includes(site.every) ? null : "Choose how often it pings.";
  if (!isHttpUrl(site.url)) return "Enter a full address to check, starting with https:// or http://.";
  if (site.contains !== undefined && (!site.contains || site.contains.length > 200)) return "Keep the words to look for under 200 characters.";
  if (site.contains !== undefined && site.method === "HEAD") return "HEAD doesn't fetch the page, so there are no words to look for. Use GET.";
  if (site.slowMs !== undefined && !(site.slowMs >= 100 && site.slowMs <= 8000)) return "Slow must be from 0.1 to 8 seconds. After 8 seconds a check counts as failed.";
  if (site.method !== undefined && !METHODS.includes(site.method)) return `The method must be one of ${METHODS.join(", ")}.`;
  if (site.expect !== undefined && !(Array.isArray(site.expect) && site.expect.length > 0 && site.expect.every((c) => Number.isInteger(c) && c >= 100 && c <= 599))) {
    return "Status codes must be numbers from 100 to 599, like 200, 401.";
  }
  return null;
}

export function lookProblem({ title, description, theme, timezone, accent, home, footer, css }, themes) {
  if (!title) return "Enter a title.";
  if (title.length > 80) return "Keep the title under 80 characters.";
  if (description && description.length > 300) return "Keep the description under 300 characters.";
  if (!Object.hasOwn(themes, theme)) return `There is no theme called "${theme}".`;
  if (!isTimezone(timezone)) return `"${timezone}" is not a time zone.`;
  if (accent && !/^#[0-9a-f]{6}$/i.test(accent)) return "The brand color must look like #1f4e8c.";
  if (home && !isHttpUrl(home)) return "Your website must start with https:// or http://.";
  if (footer.length > 300) return "Keep the footer text under 300 characters.";
  if (css.length > MAX_CSS) return `Keep the custom CSS under ${MAX_CSS} characters.`;
  // Would end the style tag early and turn the rest into HTML.
  if (/<\/style/i.test(css)) return "Custom CSS can't contain </style>.";
  return null;
}

// How long requests stay in an area. 0 keeps them for good.
export const KEEP_DAYS = [30, 60, 90, 0];

export function requestsProblem({ emailTo, emailFrom, webhook, keepDays = {} }) {
  if (emailTo && !isEmail(emailTo)) return "Check the To address.";
  if (emailFrom && !isEmail(emailFrom)) return "Check the From address.";
  if (Boolean(emailTo) !== Boolean(emailFrom)) return "Email needs both a To and a From address.";
  if (!Object.values(keepDays).every((days) => KEEP_DAYS.includes(days))) return "Choose how long to keep requests in each area.";
  if (webhook && !isHttpUrl(webhook)) return "The webhook must start with https:// or http://.";
  return null;
}

// How many days ahead a maintenance banner can appear on other websites.
export const LEAD_DAYS = [0, 1, 3, 7, 14, 30];

// Runs when the Worker loads, so a bad config fails the deploy, not the page.
export function validateConfig(config, themes) {
  const fail = (message) => {
    throw new Error(`uplight.config.js: ${message}`);
  };
  const settings = { ...DEFAULTS, ...config, requests: { ...DEFAULTS.requests, ...config.requests }, alerts: { ...DEFAULTS.alerts, ...config.alerts } };
  const problem = lookProblem(settings, themes) ?? requestsProblem(settings.requests) ?? requestsProblem(settings.alerts);
  if (problem) fail(problem);
  if (!Array.isArray(settings.sites)) fail("sites must be a list");
  if (settings.sites.length > MAX_SITES) fail(`${settings.sites.length} sites listed, the limit is ${MAX_SITES}`);
  const seen = new Set();
  for (const site of settings.sites) {
    const issue = siteProblem(site);
    if (issue) fail(`site "${site.id}": ${issue}`);
    if (seen.has(site.id)) fail(`id "${site.id}" is used twice`);
    seen.add(site.id);
  }
  return settings;
}

export function newSiteId(name, sites) {
  const taken = new Set(sites.map((s) => s.id));
  const base = name.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "site";
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
  return id;
}
