import { channelsIn, deliver } from "./notify.js";
import { DAY_MS } from "./store.js";
import { duration, formatTime } from "./time.js";
import { plainReason } from "./view.js";

const HOUR_MS = DAY_MS / 24;

// What the owner has been told about an incident, as stored in `told`.
const NOTHING = 0;
const DOWN = 1;
const ALL = 2;
const CLOSED = 3; // Added when nothing more will be sent: 3 if nothing was, 4 if only the first alert.

const joinNames = (names) => (names.length <= 3 ? names.join(", ").replace(/, ([^,]*)$/, " and $1") : `${names.length} sites`);
const verb = (names, one, many) => (names.length === 1 ? one : many);

// One message for everything that changed in a run, so an outage that takes
// down forty sites doesn't send forty of them.
export function composeAlert(settings, events) {
  const down = events.filter((e) => e.isDown);
  const back = events.filter((e) => !e.isDown);
  const names = (list) => joinNames(list.map((e) => e.name));
  const headline = [
    down.length && `${names(down)} ${verb(down, "is", "are")} down`,
    back.length && `${names(back)} ${verb(back, "is", "are")} back up`,
  ].filter(Boolean).join(", ");
  return {
    headline,
    isDown: down.length > 0,
    lines: [...down, ...back].map((e) => ({
      name: e.name,
      isDown: e.isDown,
      detail: e.isDown
        ? `${plainReason(e.reason)}. Down since ${formatTime(e.startedAt, settings.timezone)}.`
        : `Up again after ${duration(e.endedAt - e.startedAt)}. The problem was: ${plainReason(e.reason)}.`,
    })),
    // Straight to the incident when there's only one.
    path: events.length === 1 ? `/manage/incidents/${events[0].id}` : "/manage/incidents",
  };
}

export const TEST_ALERT = {
  headline: "Alerts are working",
  isDown: false,
  lines: [{ name: "Nothing is wrong", isDown: false, detail: "This is a test. You'll get a message like this when a site goes down, and another when it's back." }],
  path: "/manage/alerts",
};

// Runs after each check. It reads what still has to be said from the incidents
// themselves, so an alert that fails to send is tried again a minute later.
export async function sendAlerts(env, settings, sites, at) {
  const { alerts } = settings;
  const channels = channelsIn(alerts);
  if (channels === 0) return;
  const db = env.DB;
  const { results } = await db.prepare("SELECT id, site_id, reason, started_at, ended_at, told FROM incidents WHERE site_id != '' AND told < ? AND ((ended_at IS NULL AND told = 0) OR ended_at > ?) ORDER BY id")
    .bind(ALL, at - HOUR_MS).all();

  const events = [];
  const skipped = [];
  for (const row of results) {
    const site = settings.sites.find((s) => s.id === row.site_id);
    const isDown = row.ended_at === null;
    // An incident also closes when its site is removed or goes into maintenance.
    // That isn't a recovery.
    const isBack = !isDown && sites[row.site_id]?.status === "up" && (alerts.recovery || row.told === NOTHING);
    if (site && (isDown || isBack)) events.push({ id: row.id, name: site.name, isDown, reason: row.reason, startedAt: row.started_at, endedAt: row.ended_at });
    else if (!isDown) skipped.push(row);
  }

  const mark = (id, told, problem) => db.prepare("UPDATE incidents SET told = ?, alert_problem = ? WHERE id = ?").bind(told, problem, id);
  const updates = skipped.map((row) => db.prepare("UPDATE incidents SET told = ? WHERE id = ?").bind(CLOSED + row.told, row.id));
  if (events.length) {
    const problems = await deliver(env, settings, composeAlert(settings, events));
    // If one of two channels worked, you've been told. Trying again would only
    // repeat it there.
    const failed = problems.length === channels;
    const told = new Map(results.map((row) => [row.id, row.told]));
    for (const e of events) updates.push(mark(e.id, failed ? told.get(e.id) : e.isDown ? DOWN : ALL, problems.join(" ")));
  }
  if (updates.length) await db.batch(updates);
}
