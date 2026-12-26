// Workers allow six connections waiting on headers at once. Seven rounds of
// 8 seconds is the worst case for 40 sites, so a run ends before the next.
const CONCURRENCY = 6;
const TIMEOUT_MS = 8000;
const FAILURES_BEFORE_DOWN = 2;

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
    await response.body?.cancel();
    const ok = site.expect
      ? site.expect.includes(response.status)
      : response.status >= 200 && response.status < 400;
    return ok ? { ok, ms } : { ok, ms, reason: `HTTP ${response.status}` };
  } catch (error) {
    const timedOut = error?.name === "TimeoutError";
    return { ok: false, ms: null, reason: timedOut ? "Timed out" : "Could not connect" };
  }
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
export function advance(previous, result, at) {
  if (result.ok) {
    return {
      state: { status: "up", fails: 0, ms: result.ms },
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
// (removed, or in maintenance) have any open incident closed.
export function applyResults(before, results, paused, at) {
  const sites = {};
  const today = { ...before.today };
  const opened = [];
  const closed = Object.keys(before.sites).filter((id) => before.sites[id].status === "down" && !results[id]);

  for (const id of paused) sites[id] = { status: "maintenance", fails: 0, ms: null, recent: before.sites[id]?.recent };
  for (const [id, result] of Object.entries(results)) {
    const { state, event, downChecks } = advance(before.sites[id], result, at);
    // -1 marks a failed check.
    const recent = [...(before.sites[id]?.recent ?? []), result.ok ? result.ms : -1].slice(-RECENT_CHECKS);
    sites[id] = { ...state, recent };
    const [total, down, removed] = today[id] ?? [0, 0];
    today[id] = [total + 1, Math.min(total + 1, down + downChecks), ...(removed ? [1] : [])];
    if (event === "down") opened.push({ siteId: id, reason: result.reason, startedAt: state.failingSince });
    if (event === "recovered") closed.push(id);
  }
  return { sites, today, opened, closed };
}
