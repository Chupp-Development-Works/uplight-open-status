import { isTimezone } from "./time.js";

// The free plan allows 50 outside requests per run. 40 leaves headroom.
export const MAX_SITES = 40;
export const METHODS = ["GET", "HEAD", "POST"];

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
  if (!isHttpUrl(site.url)) return "Enter a full address to check, starting with https:// or http://.";
  if (site.link !== undefined && !isHttpUrl(site.link)) return "The public link must start with https:// or http://.";
  if (site.method !== undefined && !METHODS.includes(site.method)) return `The method must be one of ${METHODS.join(", ")}.`;
  if (site.expect !== undefined && !(Array.isArray(site.expect) && site.expect.length > 0 && site.expect.every((c) => Number.isInteger(c) && c >= 100 && c <= 599))) {
    return "Status codes must be numbers from 100 to 599, like 200, 401.";
  }
  return null;
}

export function lookProblem({ title, description, theme, timezone }, themes) {
  if (!title) return "Enter a title.";
  if (title.length > 80) return "Keep the title under 80 characters.";
  if (description && description.length > 300) return "Keep the description under 300 characters.";
  if (!Object.hasOwn(themes, theme)) return `There is no theme called "${theme}".`;
  if (!isTimezone(timezone)) return `"${timezone}" is not a time zone.`;
  return null;
}

// Runs when the Worker loads, so a bad config fails the deploy, not the page.
export function validateConfig(config, themes) {
  const fail = (message) => {
    throw new Error(`uplight.config.js: ${message}`);
  };
  const settings = { description: "", timezone: "UTC", ...config };
  const problem = lookProblem(settings, themes);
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
