const formatters = new Map();

// Building a formatter is slow, so each one is kept.
function formatter(locale, options) {
  const key = locale + JSON.stringify(options);
  if (!formatters.has(key)) formatters.set(key, new Intl.DateTimeFormat(locale, options));
  return formatters.get(key);
}

export function isTimezone(timezone) {
  try {
    return Boolean(timezone && new Intl.DateTimeFormat("en-US", { timeZone: timezone }));
  } catch {
    return false;
  }
}

export const formatTime = (ms, timezone) =>
  formatter("en-US", {
    month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
    hourCycle: "h23", timeZone: timezone, timeZoneName: "short",
  }).format(ms);

// "Dec 26, 02:47 to 02:49 CST", without repeating what both ends share.
export function formatRange(from, to, timezone) {
  const start = formatTime(from, timezone);
  const end = formatTime(to, timezone);
  const [startDay, startClock] = start.split(", ");
  const [endDay, endClock] = end.split(", ");
  if (startDay !== endDay) return `${start} to ${end}`;
  return `${startDay}, ${startClock.split(" ")[0]} to ${endClock}`;
}

// The value format of <input type="datetime-local">, such as 2026-12-26T01:53.
export const toInput = (ms, timezone) =>
  formatter("sv-SE", {
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: timezone,
  }).format(ms).replace(" ", "T");

const offsetAt = (ms, timezone) => {
  const minute = Math.floor(ms / 60_000) * 60_000;
  return Date.parse(`${toInput(minute, timezone)}Z`) - minute;
};

// Returns NaN if the value isn't a date.
export function fromInput(value, timezone) {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value)) return NaN;
  const asUtc = Date.parse(`${value}Z`);
  if (Number.isNaN(asUtc)) return NaN;
  // The second pass corrects times near a daylight saving change.
  const guess = asUtc - offsetAt(asUtc, timezone);
  return asUtc - offsetAt(guess, timezone);
}

// Days run midnight to midnight in the page's own time zone. A day is stored as
// the number of days since 1970-01-01.
export const dayOf = (ms, timezone) => Math.floor(Date.parse(`${toInput(ms, timezone)}Z`) / 86_400_000);
export const dayToText = (day) => new Date(day * 86_400_000).toISOString().slice(0, 10);
export const textToDay = (text) => (/^\d{4}-\d\d-\d\d$/.test(text) ? Date.parse(`${text}T00:00Z`) / 86_400_000 : NaN);

export function duration(ms) {
  const minutes = Math.max(1, Math.round(ms / 60_000));
  const d = Math.floor(minutes / 1440);
  const h = Math.floor((minutes % 1440) / 60);
  const m = minutes % 60;
  return [d && `${d}d`, h && `${h}h`, m && !d && `${m}m`].filter(Boolean).join(" ");
}
