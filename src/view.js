import { DAY_MS, HISTORY_DAYS } from "./store.js";
import { duration, formatTime } from "./time.js";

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
      if (!counts) return { date, status: "none", label: `${date}: no data` };
      total += counts[0];
      down += counts[1];
      const dayStatus = counts[1] === 0 ? "up" : counts[1] / counts[0] >= BAD_DAY ? "down" : "partial";
      return { date, status: dayStatus, label: `${date}: ${percent(counts[0], counts[1])} uptime` };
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
    };
  });

  const names = new Map(settings.sites.map((s) => [s.id, s.name]));
  const incidents = data.incidents
    .filter((i) => names.has(i.site_id) && (i.ended_at ?? now) > now - HISTORY_DAYS * DAY_MS)
    .map((i) => ({
      site: names.get(i.site_id),
      reason: i.reason,
      started: time(i.started_at),
      ended: i.ended_at ? time(i.ended_at) : "",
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
    active: m.starts_at <= now,
    affects: JSON.parse(m.site_ids).map((id) => names.get(id)).filter(Boolean).join(", "),
  }));

  const status = overallStatus(sites, data.checkedAt, now);
  return {
    ...buildBrand(settings),
    status,
    headline: HEADLINES[status],
    ...flags(status, Object.keys(HEADLINES)),
    updated: data.checkedAt ? time(data.checkedAt) : "",
    historyDays: HISTORY_DAYS,
    sites,
    incidents,
    maintenance,
  };
}
