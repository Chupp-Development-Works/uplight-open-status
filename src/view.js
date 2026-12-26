import { DAY_MS, HISTORY_DAYS } from "./store.js";
import { duration, formatRange, formatTime } from "./time.js";

const DELAYED_AFTER_MS = 5 * 60_000;
const BAD_DAY = 0.05; // A day with 5% downtime or more is shown as down.

const HEADLINES = {
  up: "All systems are up",
  partial: "Some systems are down",
  down: "All systems are down",
  maintenance: "Maintenance in progress",
  pending: "Waiting for the first check",
  delayed: "Checks are delayed, so this may be out of date",
};
// Reads better than "All systems" when there is only one.
const ONE_SITE = { up: "is up", down: "is down" };
const SITE_TEXT = { up: "Up", down: "Down", maintenance: "Maintenance", pending: "Checking" };

const dateText = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

// Rounds down, so a site with any downtime never shows 100%.
export const percent = (total, down) =>
  `${(Math.floor((1 - Math.min(down, total) / total) * 10_000) / 100).toFixed(2).replace(/\.?0+$/, "")}%`;

function overallStatus(sites, checkedAt, now) {
  if (checkedAt === null) return "pending";
  if (now - checkedAt > DELAYED_AFTER_MS) return "delayed";
  const down = sites.filter((s) => s.status === "down").length;
  if (down > 0 && down === sites.length) return "down";
  if (down > 0) return "partial";
  if (sites.some((s) => s.status === "maintenance")) return "maintenance";
  return sites.some((s) => s.status === "up") ? "up" : "pending";
}

// The saved reason stays short and exact. Visitors get it in plain words.
function plainReason(reason) {
  const code = Number(reason.match(/^HTTP (\d{3})$/)?.[1]);
  if (!code) return reason;
  if (code >= 520 && code <= 530) return `Server couldn't be reached (HTTP ${code})`;
  if (code >= 500) return `Server error (HTTP ${code})`;
  if (code === 404 || code === 410) return `Page not found (HTTP ${code})`;
  if (code === 401 || code === 403) return `Access refused (HTTP ${code})`;
  return `Unexpected answer (HTTP ${code})`;
}

const CHART = { width: 600, height: 100, slots: 60 };

// Turns the last hour of checks into SVG paths. Returns null until there are
// two answers to draw a line between.
export function buildChart(recent = []) {
  const answered = recent.filter((ms) => ms >= 0);
  if (answered.length < 2) return null;
  const top = Math.max(...answered) * 1.25 || 1;
  const step = CHART.width / (CHART.slots - 1);
  const x = (i) => Math.round((CHART.slots - recent.length + i) * step * 10) / 10;
  const y = (ms) => Math.round((1 - ms / top) * CHART.height * 10) / 10;
  let line = "";
  let area = "";
  const gaps = [];
  let run = [];
  const endRun = () => {
    if (run.length) {
      const points = run.map(([px, py]) => `${px} ${py}`).join("L");
      line += `M${points}${run.length === 1 ? "h.1" : ""}`;
      area += `M${run[0][0]} ${CHART.height}L${points}L${run.at(-1)[0]} ${CHART.height}Z`;
    }
    run = [];
  };
  recent.forEach((ms, i) => {
    if (ms >= 0) return run.push([x(i), y(ms)]);
    endRun();
    // Failures in a row are drawn as one block.
    if (recent[i - 1] < 0) gaps.at(-1).wide = Math.round((gaps.at(-1).wide + step) * 10) / 10;
    else gaps.push({ at: Math.round((x(i) - step / 2) * 10) / 10, wide: Math.round(step * 10) / 10 });
  });
  endRun();
  const average = Math.round(answered.reduce((sum, ms) => sum + ms, 0) / answered.length);
  return { line, area, gaps, average: `${average} ms`, slowest: `${Math.max(...answered)} ms` };
}

const flags = (status, names) => Object.fromEntries(names.map((n) => [`is${n[0].toUpperCase()}${n.slice(1)}`, n === status]));

export const buildBrand = (settings) => ({
  title: settings.title,
  description: settings.description,
  logo: settings.logo ? `/brand/logo?v=${settings.logo}` : "",
  home: settings.home,
  footer: settings.footer,
  poweredBy: settings.poweredBy,
  manageLink: settings.manageLink,
  requestsOpen: settings.requests.open,
});

export function buildView(settings, data, now) {
  const time = (ms) => formatTime(ms, settings.timezone);
  const today = Math.floor(now / DAY_MS);
  const calendar = Array.from({ length: HISTORY_DAYS }, (_, i) => {
    const day = today - HISTORY_DAYS + 1 + i;
    return { date: dateText.format(day * DAY_MS), record: data.days.get(day) };
  });

  const sites = settings.sites.map((site) => {
    const state = data.sites[site.id];
    const status = state?.status ?? "pending";
    let total = 0;
    let down = 0;
    const days = calendar.map(({ date, record }) => {
      const counts = record?.[site.id];
      if (!counts) return { date, status: "none", ok: 0, label: `${date}: no data` };
      total += counts[0];
      down += counts[1];
      // Any downtime takes up at least a quarter of the bar, so it can be seen.
      const ok = counts[1] === 0 ? 100 : Math.min(75, Math.floor((1 - counts[1] / counts[0]) * 100));
      const dayStatus = counts[1] === 0 ? "up" : counts[1] / counts[0] >= BAD_DAY ? "down" : "partial";
      return { date, status: dayStatus, ok, label: `${date}: ${percent(counts[0], counts[1])} uptime` };
    });
    // A new site shouldn't claim 90 days of uptime on its first day.
    const first = days.findIndex((d) => d.status !== "none");
    const covered = first < 0 ? HISTORY_DAYS : HISTORY_DAYS - first;
    return {
      id: site.id,
      name: site.name,
      link: site.link,
      status,
      statusText: SITE_TEXT[status],
      ...flags(status, ["up", "down", "maintenance", "pending"]),
      uptime: total ? percent(total, down) : "No data",
      period: covered === 1 ? "1 day" : `${covered} days`,
      response: status === "up" && state.ms !== null ? `${state.ms} ms` : "",
      days,
      chart: buildChart(state?.recent) ?? false,
    };
  });

  const names = new Map(settings.sites.map((s) => [s.id, s.name]));
  const incidents = data.incidents
    .filter((i) => names.has(i.site_id) && (i.ended_at ?? now) > now - HISTORY_DAYS * DAY_MS)
    .map((i) => ({
      site: names.get(i.site_id),
      reason: plainReason(i.reason),
      started: time(i.started_at),
      ended: i.ended_at ? time(i.ended_at) : "",
      when: i.ended_at ? formatRange(i.started_at, i.ended_at, settings.timezone) : `Since ${time(i.started_at)}`,
      duration: duration((i.ended_at ?? now) - i.started_at),
      ongoing: i.ended_at === null,
      updates: data.updates
        .filter((u) => u.incident_id === i.id)
        .map((u) => ({ time: time(u.posted_at), message: u.message })),
    }));

  const maintenance = data.maintenance.map((m) => ({
    title: m.title,
    details: m.details,
    starts: time(m.starts_at),
    ends: time(m.ends_at),
    when: formatRange(m.starts_at, m.ends_at, settings.timezone),
    active: m.starts_at <= now,
    affects: JSON.parse(m.site_ids).map((id) => names.get(id)).filter(Boolean).join(", "),
  }));

  const status = overallStatus(sites, data.checkedAt, now);
  return {
    ...buildBrand(settings),
    // Themes give each site more room when there are only a few.
    size: sites.length <= 1 ? "one" : sites.length <= 3 ? "few" : "many",
    status,
    headline: sites.length === 1 && ONE_SITE[status] ? `${sites[0].name} ${ONE_SITE[status]}` : HEADLINES[status],
    ...flags(status, Object.keys(HEADLINES)),
    updated: data.checkedAt ? time(data.checkedAt) : "",
    historyDays: HISTORY_DAYS,
    sites,
    incidents,
    maintenance,
  };
}
