import { DAY_MS, HISTORY_DAYS } from "./store.js";

const DELAYED_AFTER_MS = 5 * 60_000;
const BAD_DAY = 0.05; // A day with 5% downtime or more is shown as down.

const HEADLINES = {
  up: "All systems are up",
  partial: "Some systems are down",
  down: "All systems are down",
  pending: "Waiting for the first check",
  delayed: "Checks are delayed, so this may be out of date",
};
const SITE_TEXT = { up: "Up", down: "Down", pending: "Checking" };

const dateText = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const timeText = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "UTC" });
const formatTime = (ms) => `${timeText.format(ms)} UTC`;

// Rounds down, so a site with any downtime never shows 100%.
export const percent = (total, down) =>
  `${(Math.floor((1 - Math.min(down, total) / total) * 10_000) / 100).toFixed(2).replace(/\.?0+$/, "")}%`;

export function duration(ms) {
  const minutes = Math.max(1, Math.round(ms / 60_000));
  const d = Math.floor(minutes / 1440);
  const h = Math.floor((minutes % 1440) / 60);
  const m = minutes % 60;
  return [d && `${d}d`, h && `${h}h`, m && !d && `${m}m`].filter(Boolean).join(" ");
}

function overallStatus(sites, checkedAt, now) {
  if (checkedAt === null) return "pending";
  if (now - checkedAt > DELAYED_AFTER_MS) return "delayed";
  const down = sites.filter((s) => s.status === "down").length;
  if (down === sites.length) return "down";
  if (down > 0) return "partial";
  return sites.some((s) => s.status === "up") ? "up" : "pending";
}

const flags = (status, names) => Object.fromEntries(names.map((n) => [`is${n[0].toUpperCase()}${n.slice(1)}`, n === status]));

export function buildView(config, data, now) {
  const today = Math.floor(now / DAY_MS);
  const calendar = Array.from({ length: HISTORY_DAYS }, (_, i) => {
    const day = today - HISTORY_DAYS + 1 + i;
    return { date: dateText.format(day * DAY_MS), record: data.days.get(day) };
  });

  const sites = config.sites.map((site) => {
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
    return {
      id: site.id,
      name: site.name,
      link: site.link,
      status,
      statusText: SITE_TEXT[status],
      ...flags(status, ["up", "down", "pending"]),
      uptime: total ? percent(total, down) : "No data",
      response: status === "up" && state.ms !== null ? `${state.ms} ms` : "",
      days,
    };
  });

  const names = new Map(config.sites.map((s) => [s.id, s.name]));
  const incidents = data.incidents
    .filter((i) => names.has(i.site_id) && (i.ended_at ?? now) > now - HISTORY_DAYS * DAY_MS)
    .map((i) => ({
      site: names.get(i.site_id),
      reason: i.reason,
      started: formatTime(i.started_at),
      ended: i.ended_at ? formatTime(i.ended_at) : "",
      duration: duration((i.ended_at ?? now) - i.started_at),
      ongoing: i.ended_at === null,
    }));

  const status = overallStatus(sites, data.checkedAt, now);
  return {
    title: config.title,
    description: config.description,
    status,
    headline: HEADLINES[status],
    ...flags(status, Object.keys(HEADLINES)),
    updated: data.checkedAt ? formatTime(data.checkedAt) : "",
    historyDays: HISTORY_DAYS,
    sites,
    incidents,
  };
}
