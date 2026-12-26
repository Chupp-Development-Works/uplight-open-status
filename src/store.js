export const HISTORY_DAYS = 90;
export const DAY_MS = 86_400_000;
const INCIDENTS_SHOWN = 20;

let schemaReady;

// Creating tables here means there is no migration step to run or forget.
export function ensureSchema(db) {
  schemaReady ??= db
    .batch([
      db.prepare("CREATE TABLE IF NOT EXISTS state (id INTEGER PRIMARY KEY, checked_at INTEGER NOT NULL, sites TEXT NOT NULL)"),
      db.prepare("CREATE TABLE IF NOT EXISTS days (day INTEGER PRIMARY KEY, sites TEXT NOT NULL)"),
      db.prepare("CREATE TABLE IF NOT EXISTS incidents (id INTEGER PRIMARY KEY, site_id TEXT NOT NULL, reason TEXT NOT NULL, started_at INTEGER NOT NULL, ended_at INTEGER)"),
      db.prepare("CREATE TABLE IF NOT EXISTS updates (id INTEGER PRIMARY KEY, incident_id INTEGER NOT NULL, posted_at INTEGER NOT NULL, message TEXT NOT NULL)"),
      db.prepare("CREATE TABLE IF NOT EXISTS maintenance (id INTEGER PRIMARY KEY, title TEXT NOT NULL, details TEXT NOT NULL, starts_at INTEGER NOT NULL, ends_at INTEGER NOT NULL, site_ids TEXT NOT NULL)"),
      db.prepare("CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY, data TEXT NOT NULL)"),
      db.prepare("CREATE TABLE IF NOT EXISTS requests (id INTEGER PRIMARY KEY, created_at INTEGER NOT NULL, about TEXT NOT NULL, email TEXT NOT NULL, message TEXT NOT NULL, done INTEGER NOT NULL, problem TEXT NOT NULL)"),
      db.prepare("CREATE TABLE IF NOT EXISTS assets (name TEXT PRIMARY KEY, type TEXT NOT NULL, data TEXT NOT NULL) WITHOUT ROWID"),
      db.prepare("CREATE TABLE IF NOT EXISTS logins (ip TEXT PRIMARY KEY, attempts INTEGER NOT NULL, since INTEGER NOT NULL) WITHOUT ROWID"),
    ])
    .catch((error) => {
      schemaReady = undefined; // Let the next request try again.
      throw error;
    });
  return schemaReady;
}

const readSettings = (result, defaults) =>
  result.results[0] ? { ...defaults, ...JSON.parse(result.results[0].data) } : defaults;

const SETTINGS = "SELECT data FROM settings WHERE id = 1";

export async function loadSettings(db, defaults) {
  return readSettings(await db.prepare(SETTINGS).all(), defaults);
}

export async function saveSettings(db, settings) {
  await db.prepare("INSERT INTO settings (id, data) VALUES (1, ?1) ON CONFLICT (id) DO UPDATE SET data = ?1")
    .bind(JSON.stringify(settings)).run();
}

export async function loadForCheck(db, day, at, defaults) {
  const [state, today, settings, maintenance] = await db.batch([
    db.prepare("SELECT checked_at, sites FROM state WHERE id = 1"),
    db.prepare("SELECT sites FROM days WHERE day = ?").bind(day),
    db.prepare(SETTINGS),
    db.prepare("SELECT site_ids FROM maintenance WHERE starts_at <= ?1 AND ends_at > ?1").bind(at),
  ]);
  const row = state.results[0];
  return {
    settings: readSettings(settings, defaults),
    paused: new Set(maintenance.results.flatMap((m) => JSON.parse(m.site_ids))),
    checkedAt: row?.checked_at ?? 0,
    sites: row ? JSON.parse(row.sites) : {},
    today: today.results[0] ? JSON.parse(today.results[0].sites) : {},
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
  const firstDay = Math.floor(now / DAY_MS) - HISTORY_DAYS + 1;
  const [state, days, incidents, updates, maintenance, settings] = await db.batch([
    db.prepare("SELECT checked_at, sites FROM state WHERE id = 1"),
    db.prepare("SELECT day, sites FROM days WHERE day >= ?").bind(firstDay),
    db.prepare("SELECT id, site_id, reason, started_at, ended_at FROM incidents ORDER BY id DESC LIMIT ?").bind(INCIDENTS_SHOWN),
    db.prepare("SELECT incident_id, posted_at, message FROM updates WHERE incident_id IN (SELECT id FROM incidents ORDER BY id DESC LIMIT ?) ORDER BY id DESC").bind(INCIDENTS_SHOWN),
    db.prepare("SELECT title, details, starts_at, ends_at, site_ids FROM maintenance WHERE ends_at > ? ORDER BY starts_at").bind(now),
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
