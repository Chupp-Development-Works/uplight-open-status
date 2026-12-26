// The free plan allows 50 outside requests per run. 40 leaves headroom.
export const MAX_SITES = 40;

const isHttpUrl = (value) => {
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
};

// Runs when the Worker loads, so a bad config fails the deploy, not the page.
export function validateConfig(config) {
  const fail = (message) => {
    throw new Error(`uplight.config.js: ${message}`);
  };
  if (!config.title) fail("title is required");
  if (typeof config.theme !== "string") fail("theme must be an imported .html file");
  if (!Array.isArray(config.sites) || config.sites.length === 0) fail("add at least one site");
  if (config.sites.length > MAX_SITES) fail(`${config.sites.length} sites listed, the limit is ${MAX_SITES}`);

  const seen = new Set();
  for (const site of config.sites) {
    if (!/^[a-z0-9-]+$/.test(site.id ?? "")) fail(`"${site.id}" is not a valid id (use a-z, 0-9 and dashes)`);
    if (seen.has(site.id)) fail(`id "${site.id}" is used twice`);
    seen.add(site.id);
    if (!site.name) fail(`site "${site.id}" needs a name`);
    if (!isHttpUrl(site.url)) fail(`site "${site.id}" needs an http(s) url`);
    if (site.link !== undefined && !isHttpUrl(site.link)) fail(`site "${site.id}" has an invalid link`);
    if (site.expect !== undefined && !Array.isArray(site.expect)) fail(`site "${site.id}": expect must be a list, like [200]`);
  }
  return config;
}
