import { dayToText } from "./time.js";

export const HISTORY_DAYS = 90;
export const DAY_MS = 86_400_000;
const INCIDENTS_LOADED = 200;

// Left out: 0, 1, I, L, O and U, which are easy to misread or misspell.
const CODE_CHARACTERS = "23456789ABCDEFGHJKMNPQRSTVWXYZ";
export const CODE = /^[2-9A-HJKMNP-TV-Z]{8}$/;

// What a request is called, such as 7K4M2QXD. Always a mix of numbers and letters.
export function newCode() {
  let code;
  do {
    // Bytes from 240 up are skipped, so every character is equally likely.
    const bytes = [...crypto.getRandomValues(new Uint8Array(24))].filter((byte) => byte < 240);
    code = bytes.slice(0, 8).map((byte) => CODE_CHARACTERS[byte % 30]).join("");
  } while (code.length < 8 || !/\d/.test(code) || !/[A-Z]/.test(code));
  return code;
}

let schemaReady;

// Creating tables here means there is no migration step to run or forget.
export function ensureSchema(db) {
  schemaReady ??= createTables(db).catch((error) => {
    schemaReady = undefined; // Let the next request try again.
    throw error;
  });
  return schemaReady;
}

async function createTables(db) {
  const results = await db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS state (id INTEGER PRIMARY KEY, checked_at INTEGER NOT NULL, sites TEXT NOT NULL)"),
    db.prepare("CREATE TABLE IF NOT EXISTS days (day INTEGER PRIMARY KEY, sites TEXT NOT NULL)"),
    db.prepare("CREATE TABLE IF NOT EXISTS incidents (id INTEGER PRIMARY KEY, site_id TEXT NOT NULL, reason TEXT NOT NULL, started_at INTEGER NOT NULL, ended_at INTEGER, told INTEGER NOT NULL DEFAULT 0, alert_problem TEXT NOT NULL DEFAULT '', title TEXT NOT NULL DEFAULT '', impact TEXT NOT NULL DEFAULT '', site_ids TEXT NOT NULL DEFAULT '[]')"),
    db.prepare("CREATE TABLE IF NOT EXISTS beats (site_id TEXT PRIMARY KEY, at INTEGER NOT NULL) WITHOUT ROWID"),
    db.prepare("CREATE TABLE IF NOT EXISTS updates (id INTEGER PRIMARY KEY, incident_id INTEGER NOT NULL, posted_at INTEGER NOT NULL, message TEXT NOT NULL)"),
    db.prepare("CREATE TABLE IF NOT EXISTS maintenance (id INTEGER PRIMARY KEY, title TEXT NOT NULL, details TEXT NOT NULL, starts_at INTEGER NOT NULL, ends_at INTEGER NOT NULL, site_ids TEXT NOT NULL, lead_days INTEGER NOT NULL DEFAULT 7)"),
    db.prepare("CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY, data TEXT NOT NULL)"),
    db.prepare("CREATE TABLE IF NOT EXISTS requests (id INTEGER PRIMARY KEY, created_at INTEGER NOT NULL, about TEXT NOT NULL, email TEXT NOT NULL, message TEXT NOT NULL, done INTEGER NOT NULL, problem TEXT NOT NULL, moved_at INTEGER NOT NULL DEFAULT 0, seen INTEGER NOT NULL DEFAULT 0, code TEXT UNIQUE)"),
    db.prepare("CREATE TABLE IF NOT EXISTS assets (name TEXT PRIMARY KEY, type TEXT NOT NULL, data TEXT NOT NULL) WITHOUT ROWID"),
    db.prepare("CREATE TABLE IF NOT EXISTS activity (id INTEGER PRIMARY KEY, at INTEGER NOT NULL, who TEXT NOT NULL, what TEXT NOT NULL)"),
    db.prepare("CREATE TABLE IF NOT EXISTS logins (ip TEXT PRIMARY KEY, attempts INTEGER NOT NULL, since INTEGER NOT NULL) WITHOUT ROWID"),
    db.prepare("SELECT name FROM pragma_table_info('requests') UNION SELECT name FROM pragma_table_info('maintenance') UNION SELECT name FROM pragma_table_info('incidents')"),
  ]);
  const has = (column) => results.at(-1).results.some((row) => row.name === column);
  // Columns added after the first release, for installs that predate them.
  if (!has("lead_days")) await db.prepare("ALTER TABLE maintenance ADD COLUMN lead_days INTEGER NOT NULL DEFAULT 7").run();
  if (!has("seen")) await db.prepare("ALTER TABLE requests ADD COLUMN seen INTEGER NOT NULL DEFAULT 0").run();
  if (!has("told")) {
    await db.batch([
      db.prepare("ALTER TABLE incidents ADD COLUMN told INTEGER NOT NULL DEFAULT 0"),
      db.prepare("ALTER TABLE incidents ADD COLUMN alert_problem TEXT NOT NULL DEFAULT ''"),
      db.prepare("UPDATE incidents SET told = 3 WHERE ended_at IS NOT NULL"), // Too old to announce.
    ]);
  }
  // Incidents the owner posts. Those have no site_id, and list theirs in site_ids.
  if (!has("impact")) {
    await db.batch([
      db.prepare("ALTER TABLE incidents ADD COLUMN title TEXT NOT NULL DEFAULT ''"),
      db.prepare("ALTER TABLE incidents ADD COLUMN impact TEXT NOT NULL DEFAULT ''"),
      db.prepare("ALTER TABLE incidents ADD COLUMN site_ids TEXT NOT NULL DEFAULT '[]'"),
    ]);
  }
  if (!has("code")) {
    const { results: old } = await db.prepare("SELECT id FROM requests").all();
    await db.batch([
      db.prepare("ALTER TABLE requests ADD COLUMN code TEXT"),
      ...old.map(({ id }) => db.prepare("UPDATE requests SET code = ? WHERE id = ?").bind(newCode(), id)),
      db.prepare("CREATE UNIQUE INDEX requests_code ON requests (code)"),
    ]);
  }
  if (!has("moved_at")) {
    await db.batch([
      db.prepare("ALTER TABLE requests ADD COLUMN moved_at INTEGER NOT NULL DEFAULT 0"),
      db.prepare("UPDATE requests SET moved_at = ? WHERE done = 1").bind(Date.now()),
    ]);
  }
}

const readSettings = (result, defaults) => {
  if (!result.results[0]) return defaults;
  const saved = JSON.parse(result.results[0].data);
  // Options added in a later version get their default.
  return { ...defaults, ...saved, requests: { ...defaults.requests, ...saved.requests }, alerts: { ...defaults.alerts, ...saved.alerts } };
};

const SETTINGS = "SELECT data FROM settings WHERE id = 1";

export async function loadSettings(db, defaults) {
  return readSettings(await db.prepare(SETTINGS).all(), defaults);
}

export async function saveSettings(db, settings) {
  await db.prepare("INSERT INTO settings (id, data) VALUES (1, ?1) ON CONFLICT (id) DO UPDATE SET data = ?1")
    .bind(JSON.stringify(settings)).run();
}

export async function loadPlan(db, at, defaults) {
  const [state, settings, maintenance, beats] = await db.batch([
    db.prepare("SELECT checked_at FROM state WHERE id = 1"),
    db.prepare(SETTINGS),
    db.prepare("SELECT site_ids FROM maintenance WHERE starts_at <= ?1 AND ends_at > ?1").bind(at),
    db.prepare("SELECT site_id, at FROM beats"),
  ]);
  return {
    settings: readSettings(settings, defaults),
    paused: new Set(maintenance.results.flatMap((m) => JSON.parse(m.site_ids))),
    checkedAt: state.results[0]?.checked_at ?? 0,
    beats: Object.fromEntries(beats.results.map((b) => [b.site_id, b.at])),
  };
}

// Skips the write if one came in the last 20 seconds, so a script stuck in a
// loop can't use up the day's writes.
export async function saveBeat(db, siteId, at) {
  await db.prepare("INSERT INTO beats (site_id, at) VALUES (?1, ?2) ON CONFLICT (site_id) DO UPDATE SET at = ?2 WHERE at < ?2 - 20000").bind(siteId, at).run();
}

// What the manager's list of sites needs.
export async function loadStates(db) {
  const [state, open, beats] = await db.batch([
    db.prepare("SELECT sites FROM state WHERE id = 1"),
    db.prepare("SELECT site_id, impact, site_ids, ended_at FROM incidents WHERE site_id = '' AND ended_at IS NULL"),
    db.prepare("SELECT site_id, at FROM beats"),
  ]);
  return {
    sites: state.results[0] ? JSON.parse(state.results[0].sites) : {},
    incidents: open.results,
    beats: Object.fromEntries(beats.results.map((b) => [b.site_id, b.at])),
  };
}

// Read after the checks have run, which can take most of a minute, so data
// removed at /manage in the meantime isn't written back.
export async function loadCounts(db, day) {
  const [state, today] = await db.batch([
    db.prepare("SELECT sites FROM state WHERE id = 1"),
    db.prepare("SELECT sites FROM days WHERE day = ?").bind(day),
  ]);
  return {
    sites: state.results[0] ? JSON.parse(state.results[0].sites) : {},
    today: today.results[0] ? JSON.parse(today.results[0].sites) : {},
  };
}

// Keeps a mark, [0, 0, 1], for every day it empties, so the public page can
// show that something was there.
export async function removeData(db, { siteIds, from, to, today, incidentsFrom, incidentsTo, incidents }) {
  const { results } = await db.prepare("SELECT day, sites FROM days WHERE day BETWEEN ? AND ?").bind(from, to).all();
  const statements = [];
  let removed = 0;
  for (const row of results) {
    const sites = JSON.parse(row.sites);
    const hit = siteIds.filter((id) => sites[id]?.[0] > 0);
    if (!hit.length) continue;
    for (const id of hit) sites[id] = [0, 0, 1];
    removed += hit.length;
    statements.push(db.prepare("UPDATE days SET sites = ? WHERE day = ?").bind(JSON.stringify(sites), row.day));
  }
  if (from <= today && to >= today) {
    const state = await db.prepare("SELECT sites FROM state WHERE id = 1").first();
    if (state) {
      const sites = JSON.parse(state.sites);
      for (const id of siteIds) if (sites[id]) sites[id].recent = [];
      statements.push(db.prepare("UPDATE state SET sites = ? WHERE id = 1").bind(JSON.stringify(sites)));
    }
  }
  if (incidents) {
    for (const id of siteIds) {
      const range = "site_id = ? AND started_at >= ? AND started_at < ?";
      statements.push(
        db.prepare(`DELETE FROM updates WHERE incident_id IN (SELECT id FROM incidents WHERE ${range})`).bind(id, incidentsFrom, incidentsTo),
        db.prepare(`DELETE FROM incidents WHERE ${range}`).bind(id, incidentsFrom, incidentsTo),
      );
    }
  }
  if (statements.length) await db.batch(statements);
  return removed;
}

// Where a request is, as stored in its `done` column.
export const AREAS = { inbox: 0, archive: 2, done: 1 };

const REQUESTS_SHOWN = 50;

// One screen of requests, newest first, and how many match in each area.
export async function findRequests(db, { area, search, about, unread, before }) {
  const where = "(?1 = '' OR instr(lower(message || ' ' || email || ' ' || about || ' ' || code), lower(?1)) > 0) AND (?2 = '' OR about = ?2) AND (?3 = 0 OR seen = 0)";
  const filters = [search, about, unread ? 1 : 0];
  const [items, counts, abouts] = await db.batch([
    db.prepare(`SELECT id, code, created_at, about, email, substr(message, 1, 240) AS start, problem, seen FROM requests WHERE ${where} AND done = ?4 AND id < ?5 ORDER BY id DESC LIMIT ?6`)
      .bind(...filters, AREAS[area], before || Number.MAX_SAFE_INTEGER, REQUESTS_SHOWN + 1),
    db.prepare(`SELECT done, COUNT(*) AS n FROM requests WHERE ${where} GROUP BY done`).bind(...filters),
    db.prepare("SELECT DISTINCT about FROM requests ORDER BY about"),
  ]);
  const shown = items.results.slice(0, REQUESTS_SHOWN);
  return {
    items: shown,
    older: items.results.length > REQUESTS_SHOWN ? shown.at(-1).id : null,
    counts: Object.fromEntries(Object.entries(AREAS).map(([name, done]) => [name, counts.results.find((row) => row.done === done)?.n ?? 0])),
    abouts: abouts.results.map((row) => row.about),
  };
}

// Counted from when a request arrived in the area it's in now.
export async function deleteOldRequests(db, now, keepDays) {
  const areas = Object.keys(AREAS).filter((area) => keepDays[area] > 0);
  if (areas.length === 0) return;
  await db.batch(areas.map((area) =>
    db.prepare("DELETE FROM requests WHERE done = ? AND MAX(moved_at, created_at) < ?").bind(AREAS[area], now - keepDays[area] * DAY_MS)));
}

// Changes whenever something the manager shows might have. An open tab asks for
// it every few seconds, so it's one small query.
export async function loadVersion(db, now) {
  const row = await db.prepare(`SELECT
    (SELECT checked_at FROM state WHERE id = 1) AS checked,
    (SELECT MAX(id) FROM activity) AS activity,
    (SELECT MAX(id) FROM requests) AS request,
    (SELECT COUNT(*) FROM requests WHERE done = 0 AND seen = 0) AS waiting`).first();
  const late = row.checked !== null && now - row.checked > 5 * 60_000;
  return { version: [row.checked, late, row.activity, row.request, row.waiting].join("-") };
}

// Uploaded images. The owner's is called "logo", a site's is "site:" and its id.
export async function saveAsset(db, name, file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  await db.prepare("INSERT INTO assets (name, type, data) VALUES (?1, ?2, ?3) ON CONFLICT (name) DO UPDATE SET type = ?2, data = ?3").bind(name, file.type, btoa(binary)).run();
}

export async function removeAsset(db, name) {
  await db.prepare("DELETE FROM assets WHERE name = ?").bind(name).run();
}

const ACTIVITY_KEPT = 200;

export async function logActivity(db, at, who, what) {
  await db.batch([
    db.prepare("INSERT INTO activity (at, who, what) VALUES (?, ?, ?)").bind(at, who, what),
    db.prepare("DELETE FROM activity WHERE id <= (SELECT MAX(id) FROM activity) - ?").bind(ACTIVITY_KEPT),
  ]);
}

export async function exportAll(db) {
  const [days, incidents, updates, maintenance, requests] = await db.batch(
    ["days", "incidents", "updates", "maintenance", "requests"].map((t) => db.prepare(`SELECT * FROM ${t}`)),
  );
  return {
    days: days.results.map((d) => ({ day: dayToText(d.day), sites: Object.fromEntries(Object.entries(JSON.parse(d.sites)).map(([id, [checks, failed, removed]]) => [id, { checks, failed, removed: Boolean(removed) }])) })),
    incidents: incidents.results, updates: updates.results, maintenance: maintenance.results, requests: requests.results,
  };
}

// One transaction, normally two row writes a minute: about 2,900 a day out of
// the 100,000 the free plan allows.
export async function saveCheck(db, { at, day, sites, today, opened, closed }) {
  await db.batch([
    db.prepare("INSERT INTO state (id, checked_at, sites) VALUES (1, ?1, ?2) ON CONFLICT (id) DO UPDATE SET checked_at = ?1, sites = ?2")
      .bind(at, JSON.stringify(sites)),
    db.prepare("INSERT INTO days (day, sites) VALUES (?1, ?2) ON CONFLICT (day) DO UPDATE SET sites = ?2")
      .bind(day, JSON.stringify(today)),
    ...opened.map(({ siteId, reason, startedAt }) =>
      db.prepare("INSERT INTO incidents (site_id, reason, started_at) VALUES (?, ?, ?)").bind(siteId, reason, startedAt)),
    ...closed.map((siteId) =>
      db.prepare("UPDATE incidents SET ended_at = ? WHERE site_id = ? AND ended_at IS NULL").bind(at, siteId)),
  ]);
}

export async function loadForPage(db, now, defaults) {
  const firstDay = Math.floor(now / DAY_MS) - HISTORY_DAYS; // One spare, for time zones behind UTC.
  const [state, days, incidents, updates, maintenance, settings] = await db.batch([
    db.prepare("SELECT checked_at, sites FROM state WHERE id = 1"),
    db.prepare("SELECT day, sites FROM days WHERE day >= ?").bind(firstDay),
    db.prepare("SELECT id, site_id, reason, started_at, ended_at, title, impact, site_ids FROM incidents ORDER BY id DESC LIMIT ?").bind(INCIDENTS_LOADED),
    db.prepare("SELECT incident_id, posted_at, message FROM updates WHERE incident_id IN (SELECT id FROM incidents ORDER BY id DESC LIMIT ?) ORDER BY id DESC").bind(INCIDENTS_LOADED),
    db.prepare("SELECT id, title, details, starts_at, ends_at, site_ids, lead_days FROM maintenance WHERE ends_at > ? ORDER BY starts_at").bind(now),
    db.prepare(SETTINGS),
  ]);
  const row = state.results[0];
  return {
    checkedAt: row?.checked_at ?? null,
    sites: row ? JSON.parse(row.sites) : {},
    days: new Map(days.results.map((d) => [d.day, JSON.parse(d.sites)])),
    incidents: incidents.results,
    updates: updates.results,
    maintenance: maintenance.results,
    settings: readSettings(settings, defaults),
  };
}
