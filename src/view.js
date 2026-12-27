import { groupSites } from "./config.js";
import { DAY_MS, HISTORY_DAYS } from "./store.js";
import { dayOf, dayToText, duration, formatRange, formatTime } from "./time.js";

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

const INCIDENTS_SHOWN = 20;
const dateText = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const longDate = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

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
export function plainReason(reason) {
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
  manageLink: settings.manageLink,
  requestsOpen: settings.requests.open,
});

function describeFolder(sites) {
  const count = (status) => sites.filter((s) => s.status === status).length;
  const down = count("down");
  const [folderStatus, folderText] =
    down ? ["down", down === sites.length ? "Down" : `${down} of ${sites.length} down`]
    : count("maintenance") ? ["maintenance", "Maintenance"]
    : count("up") ? ["up", "Up"]
    : ["pending", "Checking"];
  return { folderStatus, folderText };
}

const siteLogo = (site) => (site?.logo ? `/brand/logo/${site.id}?v=${site.logo}` : "");

const MARKED = "data removed";

// What one day looks like for one site.
function describeDay(counts, date) {
  const [total, down, removed] = counts ?? [0, 0];
  if (!total) return removed ? { status: "removed", ok: 0, label: `${date}: ${MARKED}` } : { status: "none", ok: 0, label: `${date}: no data` };
  // Any downtime takes up at least a quarter of the bar, so it can be seen.
  const ok = down === 0 ? 100 : Math.min(75, Math.floor((1 - down / total) * 100));
  const status = down === 0 ? "up" : down / total >= BAD_DAY ? "down" : "partial";
  return { status, ok, label: `${date}: ${percent(total, down)} uptime${removed ? `, some ${MARKED}` : ""}` };
}

function describeIncident(i, names, updates, settings, now) {
  const time = (ms) => formatTime(ms, settings.timezone);
  return {
    site: names.get(i.site_id),
    siteLogo: siteLogo(settings.sites.find((s) => s.id === i.site_id)),
    reason: plainReason(i.reason),
    startedAt: i.started_at,
    endedAt: i.ended_at ?? "",
    started: time(i.started_at),
    ended: i.ended_at ? time(i.ended_at) : "",
    when: i.ended_at ? formatRange(i.started_at, i.ended_at, settings.timezone) : time(i.started_at),
    duration: duration((i.ended_at ?? now) - i.started_at),
    ongoing: i.ended_at === null,
    href: `/day/${dayToText(dayOf(i.started_at, settings.timezone))}`,
    updates: updates.filter((u) => u.incident_id === i.id).map((u) => ({ at: u.posted_at, time: time(u.posted_at), message: u.message })),
  };
}

const visibleIncidents = (data, names, now) =>
  data.incidents.filter((i) => names.has(i.site_id) && (i.ended_at ?? now) > now - HISTORY_DAYS * DAY_MS);

// The daily bars, and the uptime they add up to.
function buildHistory(calendar, countsOf, infoOf) {
  let total = 0;
  let down = 0;
  let removed = 0;
  const days = calendar.map((entry) => {
    const counts = countsOf(entry);
    total += counts?.[0] ?? 0;
    down += counts?.[1] ?? 0;
    if (counts?.[2]) removed++;
    const described = describeDay(counts, entry.date);
    return {
      ...described,
      date: entry.date,
      text: entry.text,
      cut: described.ok > 0 && described.ok < 100,
      href: described.status === "none" ? "" : `/day/${entry.text}`,
      info: infoOf(entry),
      last: entry === calendar.at(-1),
    };
  });
  // Something new shouldn't claim 90 days of uptime on its first day.
  const first = days.findIndex((d) => d.status !== "none");
  const covered = first < 0 ? HISTORY_DAYS : HISTORY_DAYS - first;
  const period = covered === 1 ? "1 day" : `${covered} days`;
  return {
    uptime: total ? percent(total, down) : "No data",
    summary: total ? `${percent(total, down)} uptime over ${period}` : "No uptime data yet",
    period,
    days,
    removedNote: removed ? `Data removed from ${removed === 1 ? "1 day" : `${removed} days`}` : "",
  };
}

export function buildSites(settings, data, now) {
  const today = dayOf(now, settings.timezone);
  const calendar = Array.from({ length: HISTORY_DAYS }, (_, i) => {
    const day = today - HISTORY_DAYS + 1 + i;
    return { day, date: dateText.format(day * DAY_MS), text: dayToText(day), record: data.days.get(day) };
  });
  const names = new Map(settings.sites.map((s) => [s.id, s.name]));
  // "site day" -> what happened, for the pop-up on each bar.
  const happened = new Map();
  for (const i of visibleIncidents(data, names, now)) {
    const text = `${plainReason(i.reason)}, ${i.ended_at ? duration(i.ended_at - i.started_at) : "still ongoing"}`;
    const last = dayOf(i.ended_at ?? now, settings.timezone);
    for (let day = Math.max(today - HISTORY_DAYS + 1, dayOf(i.started_at, settings.timezone)); day <= last; day++) {
      const key = `${i.site_id} ${day}`;
      happened.set(key, [...(happened.get(key) ?? []), text]);
    }
  }

  const sites = settings.sites.map((site) => {
    const state = data.sites[site.id];
    const status = state?.status ?? "pending";
    return {
      id: site.id,
      name: site.name,
      folder: site.folder ?? "",
      link: site.link,
      siteLogo: siteLogo(site),
      about: site.about ?? "",
      status,
      statusText: SITE_TEXT[status],
      ...flags(status, ["up", "down", "maintenance", "pending"]),
      ...buildHistory(calendar, ({ record }) => record?.[site.id], ({ day }) => happened.get(`${site.id} ${day}`)?.join("; ") ?? ""),
      response: status === "up" && state.ms !== null ? `${state.ms} ms` : "",
      chart: buildChart(state?.recent) ?? false,
    };
  });

  // Each folder has one status and one history, with every check inside it added up.
  const folders = groupSites(sites).map((group) => ({
    ...group,
    ...describeFolder(group.sites),
    ...buildHistory(
      calendar,
      ({ record }) => {
        const all = group.sites.map((s) => record?.[s.id]).filter(Boolean);
        return all.length ? [0, 1, 2].map((i) => all.reduce((sum, counts) => sum + (counts[i] ?? 0), 0)) : undefined;
      },
      ({ day }) => group.sites.flatMap((s) => (happened.get(`${s.id} ${day}`) ?? []).map((text) => `${s.name}: ${text}`)).join("; "),
    ),
    historyDays: HISTORY_DAYS,
  }));
  return { sites, folders };
}

// The extra detail when a day page is about one site.
function describeServiceDay(settings, data, now, siteId, day) {
  const site = buildSites(settings, data, now).sites.find((s) => s.id === siteId);
  const [total, down, removed] = data.days.get(day)?.[siteId] ?? [0, 0];
  const text = dayToText(day);
  return {
    ...site,
    // One check a minute, so failed checks are minutes of downtime.
    figures: total
      ? [
          { value: percent(total, down), label: "uptime" },
          { value: total.toLocaleString("en-US"), label: total === 1 ? "check" : "checks" },
          { value: down ? duration(down * 60_000) : "None", label: "downtime" },
        ]
      : [],
    historyDays: HISTORY_DAYS,
    empty: total ? "" : removed ? "The data for this day was removed." : "There were no checks on this day.",
    days: site.days.map((d) => ({ ...d, href: d.href && `${d.href}/${siteId}`, here: d.text === text })),
    chart: day === dayOf(now, settings.timezone) && site.chart,
  };
}

// One day in detail, for every site or just one. Null if there is no such page.
export function buildDay(settings, data, day, now, siteId) {
  const today = dayOf(now, settings.timezone);
  if (!(day <= today && day > today - HISTORY_DAYS)) return null;
  const names = new Map(settings.sites.map((s) => [s.id, s.name]));
  if (siteId && !names.has(siteId)) return null;
  const record = data.days.get(day);
  const text = dayToText(day);
  const pageFor = (d) => `/day/${dayToText(d)}${siteId ? `/${siteId}` : ""}`;
  const incidents = visibleIncidents(data, names, now)
    .filter((i) => !siteId || i.site_id === siteId)
    .filter((i) => dayOf(i.started_at, settings.timezone) <= day && dayOf(i.ended_at ?? now, settings.timezone) >= day)
    .map((i) => describeIncident(i, names, data.updates, settings, now));
  const sites = settings.sites.map((site) => {
    const { status, ok, label } = describeDay(record?.[site.id], "");
    const summary = label.slice(2);
    return { name: site.name, folder: site.folder ?? "", siteLogo: siteLogo(site), href: `/day/${text}/${site.id}`, status, ok, cut: ok > 0 && ok < 100, summary: summary[0].toUpperCase() + summary.slice(1) };
  });
  return {
    ...buildBrand(settings),
    day: longDate.format(day * DAY_MS),
    isToday: day === today,
    dayHref: `/day/${text}`,
    service: siteId ? describeServiceDay(settings, data, now, siteId, day) : false,
    sites,
    folders: groupSites(sites),
    incidents,
    earlier: day - 1 > today - HISTORY_DAYS ? pageFor(day - 1) : "",
    later: day < today ? pageFor(day + 1) : "",
  };
}

// What other websites can read: /status.json, and the banner script that uses it.
export function buildFeed(settings, data, now, url) {
  const names = new Map(settings.sites.map((s) => [s.id, s.name]));
  const sites = settings.sites.map((s) => ({ id: s.id, name: s.name, folder: s.folder ?? "", status: data.sites[s.id]?.status ?? "pending" }));
  return {
    title: settings.title,
    url,
    status: overallStatus(sites, data.checkedAt, now),
    checkedAt: data.checkedAt && new Date(data.checkedAt).toISOString(),
    sites,
    maintenance: data.maintenance.map((m) => ({
      id: m.id,
      title: m.title,
      details: m.details,
      startsAt: new Date(m.starts_at).toISOString(),
      endsAt: new Date(m.ends_at).toISOString(),
      bannerFrom: new Date(m.starts_at - m.lead_days * DAY_MS).toISOString(),
      active: m.starts_at <= now,
      sites: JSON.parse(m.site_ids).filter((id) => names.has(id)).map((id) => ({ id, name: names.get(id) })),
    })),
  };
}

export function buildView(settings, data, now) {
  const time = (ms) => formatTime(ms, settings.timezone);
  const { sites, folders } = buildSites(settings, data, now);
  const names = new Map(settings.sites.map((s) => [s.id, s.name]));
  const incidents = visibleIncidents(data, names, now)
    .slice(0, INCIDENTS_SHOWN)
    .map((i) => describeIncident(i, names, data.updates, settings, now));

  const maintenance = data.maintenance.map((m) => ({
    title: m.title,
    details: m.details,
    startsAt: m.starts_at,
    endsAt: m.ends_at,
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
    updatedAt: data.checkedAt ?? "",
    updated: data.checkedAt ? time(data.checkedAt) : "",
    historyDays: HISTORY_DAYS,
    sites,
    folders,
    incidents,
    maintenance,
  };
}
