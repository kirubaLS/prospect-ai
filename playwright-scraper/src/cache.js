// Lookup cache: public facts checked recently (web-search answers, LinkedIn
// activity labels) are reused in place of a new paid call. Stored in Postgres
// and shared by every workspace and worker; a small in-memory map without a database.
const db = require('./db');
const mem = new Map();
const stats = { hits: 0, misses: 0, writes: 0 };

async function get(key) {
  try {
    if (!db.enabled()) { const e = mem.get(key); if (e && e.exp > Date.now()) { stats.hits++; return e.value; } stats.misses++; return null; }
    const r = await db.one('select value from lookup_cache where key = $1 and expires_at > now()', [key]);
    if (r) { stats.hits++; return r.value; }
  } catch { /* the cache never breaks a search */ }
  stats.misses++;
  return null;
}
async function set(key, value, ttlSeconds) {
  try {
    stats.writes++;
    if (!db.enabled()) { if (mem.size > 5000) mem.clear(); mem.set(key, { value, exp: Date.now() + ttlSeconds * 1000 }); return; }
    await db.query("insert into lookup_cache (key, value, expires_at) values ($1, $2, now() + ($3 || ' seconds')::interval) on conflict (key) do update set value = excluded.value, created_at = now(), expires_at = excluded.expires_at", [key, JSON.stringify(value), String(ttlSeconds)]);
  } catch { /* ignore */ }
}
async function sweep() { if (db.enabled()) { const r = await db.query('delete from lookup_cache where expires_at < now()'); return r.rowCount; } return 0; }

module.exports = { get, set, sweep, stats };
