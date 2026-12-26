import { version } from "../package.json";

export { version };
export const HOME = "https://github.com/Chupp-Development-Works/uplight-open-status";
const LATEST = "https://raw.githubusercontent.com/Chupp-Development-Works/uplight-open-status/main/package.json";

// True if version `a` is newer than `b`. Anything that isn't a version isn't.
export function isNewer(a, b) {
  const parts = (text) => /^\d+\.\d+\.\d+$/.test(text) && text.split(".").map(Number);
  const [x, y] = [parts(a), parts(b)];
  if (!x || !y) return false;
  const i = x.findIndex((n, at) => n !== y[at]);
  return i >= 0 && x[i] > y[i];
}

// The newest version on GitHub, or null if it can't be read just now. Only the
// manager asks. Cloudflare keeps the answer for an hour, so GitHub rarely sees it.
export async function latestVersion() {
  try {
    const response = await fetch(LATEST, { signal: AbortSignal.timeout(5000), cf: { cacheTtl: 3600, cacheEverything: true } });
    if (!response.ok) return null;
    const { version: latest } = await response.json();
    return /^\d+\.\d+\.\d+$/.test(latest) ? latest : null;
  } catch {
    return null;
  }
}
