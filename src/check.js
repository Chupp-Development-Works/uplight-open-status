// Workers allow six connections waiting on headers at once. Seven rounds of
// 8 seconds is the worst case for 40 sites, so a run ends before the next.
const CONCURRENCY = 6;
const TIMEOUT_MS = 8000;
const FAILURES_BEFORE_DOWN = 2;
const SLOW_BEFORE_WARNING = 3;
const MOST_READ = 256 * 1024; // The free plan allows little processing time.

// Reads only as far as it has to.
async function hasText(body, wanted) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let tail = "";
  let read = 0;
  try {
    while (read < MOST_READ) {
      const { done, value } = await reader.read();
      if (done) return false;
      read += value.length;
      const text = tail + decoder.decode(value, { stream: true });
      if (text.includes(wanted)) return true;
      // The words can be split between two pieces.
      tail = wanted.length > 1 ? text.slice(1 - wanted.length) : "";
    }
    return false;
  } finally {
    await reader.cancel().catch(() => {});
  }
}

export async function probe(site) {
  const started = Date.now();
  try {
    const response = await fetch(site.url, {
      method: site.method ?? "GET",
      // Every hop of a redirect counts against the request limit, so a
      // redirect is treated as an answer instead of being followed.
      redirect: "manual",
      cache: "no-store",
      headers: { "User-Agent": "Uplight" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const ms = Date.now() - started;
    const ok = site.expect
      ? site.expect.includes(response.status)
      : response.status >= 200 && response.status < 400;
    if (ok && site.contains) {
      if (response.body && (await hasText(response.body, site.contains))) return { ok, ms };
      return { ok: false, ms, reason: "The page loaded without its usual content" };
    }
    await response.body?.cancel();
    return ok ? { ok, ms } : { ok, ms, reason: `HTTP ${response.status}` };
  } catch (error) {
    const timedOut = error?.name === "TimeoutError";
    return { ok: false, ms: null, reason: timedOut ? "Timed out" : "Could not connect" };
  }
}

const MINUTE_MS = 60_000;

// The same kind of result, for something that sends pings. `last` is when the
// latest one came. Until the first, there is nothing to judge. The extra minute
// allows for a ping that arrives a little late.
export function checkBeat(site, last, at) {
  if (!last) return null;
  const ok = at - last <= (site.every + 1) * MINUTE_MS;
  return { ok, ms: null, isBeat: true, ...(!ok && { reason: "No ping received" }) };
}

export async function probeAll(sites, check = probe) {
  const results = {};
  const queue = [...sites];
  const worker = async () => {
    for (let site = queue.shift(); site; site = queue.shift()) {
      results[site.id] = await check(site);
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  return results;
}

// Works out a site's next state from its last one and a new result.
// `downChecks` is how many checks to add to the day's downtime: a lone failure
// adds nothing, and a confirmed one also counts the failure that came before.
export function advance(previous, result, at, slowMs) {
  if (result.ok) {
    // One slow answer says little. A few in a row are worth a warning.
    const slowInARow = slowMs && result.ms > slowMs ? (previous?.slowInARow ?? 0) + 1 : 0;
    return {
      state: { status: "up", fails: 0, ms: result.ms, ...(slowInARow && { slowInARow }), ...(slowInARow >= SLOW_BEFORE_WARNING && { slow: true }) },
      event: previous?.status === "down" ? "recovered" : null,
      downChecks: 0,
    };
  }
  const fails = (previous?.fails ?? 0) + 1;
  const failingSince = previous?.failingSince ?? at;
  const isDown = fails >= FAILURES_BEFORE_DOWN;
  const justWentDown = fails === FAILURES_BEFORE_DOWN;
  return {
    state: {
      status: isDown ? "down" : (previous?.status ?? "pending"),
      fails,
      failingSince,
      ms: result.ms,
    },
    event: justWentDown ? "down" : null,
    downChecks: justWentDown ? FAILURES_BEFORE_DOWN : isDown ? 1 : 0,
  };
}

const RECENT_CHECKS = 60; // One hour, for the response time chart.

// Combines a run's results with what was stored before. Sites without a result
// (removed, or in maintenance) have any open incident closed. `limits` has the
// number of milliseconds that counts as slow, for sites with one.
export function applyResults(before, results, paused, at, limits = {}) {
  const sites = {};
  const today = { ...before.today };
  const opened = [];
  const closed = Object.keys(before.sites).filter((id) => before.sites[id].status === "down" && !results[id]);

  for (const id of paused) sites[id] = { status: "maintenance", fails: 0, ms: null, recent: before.sites[id]?.recent };
  for (const [id, result] of Object.entries(results)) {
    const { state, event, downChecks } = advance(before.sites[id], result, at, limits[id]);
    // -1 marks a failed check. Pings have no response time, so no chart.
    const recent = result.isBeat ? [] : [...(before.sites[id]?.recent ?? []), result.ok ? result.ms : -1].slice(-RECENT_CHECKS);
    sites[id] = { ...state, recent };
    const [total, down, removed] = today[id] ?? [0, 0];
    today[id] = [total + 1, Math.min(total + 1, down + downChecks), ...(removed ? [1] : [])];
    if (event === "down") opened.push({ siteId: id, reason: result.reason, startedAt: state.failingSince });
    if (event === "recovered") closed.push(id);
  }
  return { sites, today, opened, closed };
}
