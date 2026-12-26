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
    ])
    .catch((error) => {
      schemaReady = undefined; // Let the next request try again.
      throw error;
    });
  return schemaReady;
}

export async function loadForCheck(db, day) {
  const [state, today] = await db.batch([
    db.prepare("SELECT checked_at, sites FROM state WHERE id = 1"),
    db.prepare("SELECT sites FROM days WHERE day = ?").bind(day),
  ]);
  const row = state.results[0];
  return {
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

export async function loadForPage(db, now) {
  const firstDay = Math.floor(now / DAY_MS) - HISTORY_DAYS + 1;
  const [state, days, incidents] = await db.batch([
    db.prepare("SELECT checked_at, sites FROM state WHERE id = 1"),
    db.prepare("SELECT day, sites FROM days WHERE day >= ?").bind(firstDay),
    db.prepare("SELECT site_id, reason, started_at, ended_at FROM incidents ORDER BY id DESC LIMIT ?").bind(INCIDENTS_SHOWN),
  ]);
  const row = state.results[0];
  return {
    checkedAt: row?.checked_at ?? null,
    sites: row ? JSON.parse(row.sites) : {},
    days: new Map(days.results.map((d) => [d.day, JSON.parse(d.sites)])),
    incidents: incidents.results,
  };
}
