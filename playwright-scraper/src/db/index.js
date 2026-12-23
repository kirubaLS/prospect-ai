// Postgres access. The app runs without a database (everything in memory, one
// process, no accounts) when DATABASE_URL is not set; with it, searches,
// accounts and usage are stored and several API and worker processes can share them.
const fs = require('fs');
const path = require('path');
const { AsyncLocalStorage } = require('async_hooks');
const logger = require('../logger');

let pool = null;
const enabled = () => !!process.env.DATABASE_URL;

function getPool() {
  if (!enabled()) throw new Error('DATABASE_URL is not set');
  if (!pool) {
    const { Pool } = require('pg');
    const url = process.env.DATABASE_URL;
    const ssl = /sslmode=require/.test(url) || process.env.PGSSL === '1' ? { rejectUnauthorized: process.env.PGSSL_VERIFY !== '0' } : undefined;
    pool = new Pool({ connectionString: url, max: parseInt(process.env.PG_POOL_MAX || '10', 10), idleTimeoutMillis: 30000, connectionTimeoutMillis: 10000, ...(ssl ? { ssl } : {}) });
    pool.on('error', (err) => logger.error(`database connection error: ${err.message}`));
  }
  return pool;
}

// Who the current work is done for. Inside asWorkspace(id, fn) every query can
// see only that workspace's rows (row-level security, migration 002). Outside
// it - workers, clean-up, admin tasks - queries run as the system.
const scope = new AsyncLocalStorage();
const asWorkspace = (workspaceId, fn) => scope.run({ workspaceId: String(workspaceId) }, fn);
const asSystem = (fn) => scope.run({ system: true }, fn);
async function setScope(client) {
  const s = scope.getStore();
  if (s && s.workspaceId) await client.query("select set_config('app.workspace_id', $1, true), set_config('app.system', 'off', true)", [s.workspaceId]);
  else await client.query("select set_config('app.system', 'on', true)");
}

// One statement, run with the current scope (the scope setting lasts for this statement's transaction only).
async function query(text, params) {
  const client = await getPool().connect();
  try {
    await client.query('begin');
    await setScope(client);
    const out = await client.query(text, params);
    await client.query('commit');
    return out;
  } catch (err) {
    try { await client.query('rollback'); } catch { /* connection already gone */ }
    throw err;
  } finally {
    client.release();
  }
}
const one = async (text, params) => (await query(text, params)).rows[0] || null;

// Runs fn inside one transaction; rolls back when it throws.
async function tx(fn) {
  const client = await getPool().connect();
  try {
    await client.query('begin');
    await setScope(client);
    const out = await fn(client);
    await client.query('commit');
    return out;
  } catch (err) {
    try { await client.query('rollback'); } catch { /* connection already gone */ }
    throw err;
  } finally {
    client.release();
  }
}

// Applies src/db/migrations/*.sql in name order, each once. Safe to run from
// several processes at start: an advisory lock lets one go first.
async function migrate() {
  const dir = path.join(__dirname, 'migrations');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  const client = await getPool().connect();
  try {
    await client.query('select pg_advisory_lock(727274)');
    await client.query('create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())');
    const done = new Set((await client.query('select name from schema_migrations')).rows.map((r) => r.name));
    for (const f of files) {
      if (done.has(f)) continue;
      await client.query('begin');
      try {
        await client.query(fs.readFileSync(path.join(dir, f), 'utf8'));
        await client.query('insert into schema_migrations(name) values ($1)', [f]);
        await client.query('commit');
        logger.info(`database: applied ${f}`);
      } catch (err) { await client.query('rollback'); throw new Error(`migration ${f} failed: ${err.message}`); }
    }
  } finally {
    try { await client.query('select pg_advisory_unlock(727274)'); } catch { /* ignore */ }
    client.release();
  }
}

async function ping() { await getPool().query('select 1'); return true; }
// Row-level security does not bind a superuser or a BYPASSRLS role.
async function rlsInEffect() {
  const r = (await getPool().query('select rolsuper or rolbypassrls as skips from pg_roles where rolname = current_user')).rows[0];
  return !(r && r.skips);
}
async function close() { if (pool) { const p = pool; pool = null; await p.end(); } }

module.exports = { enabled, query, one, tx, migrate, ping, close, asWorkspace, asSystem, rlsInEffect };
