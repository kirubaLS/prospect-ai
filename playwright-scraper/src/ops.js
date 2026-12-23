// Running the service safely: audit trail, error reports, removal requests,
// retention clean-up and account deletion.
const db = require('./db');
const cache = require('./cache');
const logger = require('./logger');

const RETENTION_DAYS = parseInt(process.env.RETENTION_DAYS || '180', 10); // searches older than this are deleted (0 = keep)
const ERROR_WEBHOOK_URL = process.env.ERROR_WEBHOOK_URL || '';

// Who did what. Never blocks or fails the request it describes.
async function audit(ctx, action, detail = null, ip = null) {
  if (!db.enabled()) return;
  try { await db.asSystem(() => db.query('insert into audit_log (workspace_id, user_id, action, detail, ip) values ($1, $2, $3, $4, $5)', [(ctx && ctx.workspaceId) || null, (ctx && ctx.userId) || null, action, detail ? JSON.stringify(detail) : null, ip])); } catch (err) { logger.warn(`audit write failed: ${err.message}`); }
}
async function auditTrail(workspaceId, limit = 100) {
  return (await db.query('select a.action, a.detail, a.created_at, u.email from audit_log a left join users u on u.id = a.user_id where a.workspace_id = $1 order by a.created_at desc limit $2', [workspaceId, limit])).rows;
}

// Errors go to the log and, when ERROR_WEBHOOK_URL is set, to that address as
// JSON (an alerting channel or an error tracker's intake). At most one a second.
let lastSent = 0;
function reportError(err, context = {}) {
  logger.error(`${context.where || 'error'}: ${err && err.message}`);
  if (!ERROR_WEBHOOK_URL || Date.now() - lastSent < 1000) return;
  lastSent = Date.now();
  fetch(ERROR_WEBHOOK_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: `Prospect Finder error: ${err && err.message}`, message: err && err.message, stack: err && String(err.stack || '').slice(0, 2000), context, at: new Date().toISOString() }) }).catch(() => {});
}

const normUrl = (u) => String(u || '').trim().toLowerCase().replace(/[?#].*$/, '').replace(/\/+$/, '');

// A person asked to be removed (GDPR / DPDP erasure). Their rows are deleted
// from every search of every workspace, and they are never stored again.
async function erasePerson({ profileUrl, reason = '' }) {
  // one spelling per profile, so the same person asking twice is one request
  const key = require('./exclusions').profileKey(profileUrl);
  const url = key ? `https://www.linkedin.com/in/${key}` : '';
  if (!key) throw Object.assign(new Error('give the full LinkedIn profile address of the person'), { status: 400 });
  const variants = [url, `${url}/`];
  return db.tx(async (c) => {
    await c.query('insert into suppressions (profile_url, reason) values ($1, $2) on conflict do nothing', [url, String(reason).slice(0, 300)]);
    const people = await c.query("delete from people where regexp_replace(lower(profile_url), '([?#].*$)|(/+$)', '', 'g') = $1 returning search_id", [url]);
    const ids = [...new Set(people.rows.map((r) => r.search_id))];
    let rows = 0;
    for (const id of ids) {
      const r = await c.query(`update searches set rows = coalesce((select jsonb_agg(e) from jsonb_array_elements(rows) e where regexp_replace(lower(coalesce(e->>'profileUrl', '')), '([?#].*$)|(/+$)', '', 'g') <> $2), '[]'::jsonb), updated_at = now() where id = $1 returning 1`, [id, url]);
      rows += r.rowCount;
    }
    // reserve lists and removed lists can also hold the person
    await c.query(`update searches set state = state - 'pools' - 'removed' where state::text ilike $1`, [`%${url.replace(/[%_]/g, '')}%`]);
    await c.query('delete from lookup_cache where value::text ilike $1', [`%${variants[0].replace(/[%_]/g, '')}%`]);
    return { suppressed: url, peopleRemoved: people.rowCount, searchesChanged: rows };
  });
}

// Deletes the workspace and everything in it (searches, people, usage, members' sessions).
// People whose only workspace this was lose their account too.
async function deleteWorkspace(workspaceId) {
  return db.tx(async (c) => {
    const users = (await c.query('select user_id from memberships where workspace_id = $1', [workspaceId])).rows.map((r) => r.user_id);
    await c.query('delete from workspaces where id = $1', [workspaceId]);
    await c.query('delete from users where id = any($1) and not exists (select 1 from memberships m where m.user_id = users.id)', [users]);
    await c.query("insert into audit_log (workspace_id, action) values ($1, 'workspace.deleted')", [workspaceId]);
    return true;
  });
}

// ---- removal requests from the public page ----
async function requestRemoval({ profileUrl, email = '', note = '' }, ip = null) {
  // one spelling per profile, so the same person asking twice is one request
  const key = require('./exclusions').profileKey(profileUrl);
  const url = key ? `https://www.linkedin.com/in/${key}` : '';
  if (!key) throw Object.assign(new Error('enter the full address of your LinkedIn profile, like https://www.linkedin.com/in/your-name'), { status: 400 });
  email = String(email || '').trim().slice(0, 200);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw Object.assign(new Error('enter a valid email address, or leave it empty'), { status: 400 });
  if (await db.one("select 1 as x from removal_requests where profile_url = $1 and status = 'open'", [url])) return { received: true };
  await db.query('insert into removal_requests (profile_url, email, note, ip) values ($1, $2, $3, $4)', [url, email || null, String(note || '').trim().slice(0, 1000) || null, ip]);
  return { received: true };
}
async function removalRequests(status = 'open') {
  return (await db.query('select id, profile_url, email, note, status, created_at, handled_at from removal_requests where status = $1 order by created_at limit 200', [status])).rows;
}
// action 'remove' erases the person everywhere; 'dismiss' closes the request without change.
async function handleRemoval(id, action) {
  const r = await db.one("select id, profile_url from removal_requests where id = $1 and status = 'open'", [parseInt(id, 10) || 0]);
  if (!r) throw Object.assign(new Error('no such open request'), { status: 404 });
  if (action !== 'remove' && action !== 'dismiss') throw Object.assign(new Error('unknown action'), { status: 400 });
  const out = action === 'remove' ? await erasePerson({ profileUrl: r.profile_url, reason: `request ${r.id}` }) : null;
  await db.query('update removal_requests set status = $2, handled_at = now() where id = $1', [r.id, action === 'remove' ? 'removed' : 'dismissed']);
  return { id: r.id, status: action === 'remove' ? 'removed' : 'dismissed', ...(out || {}) };
}

async function cleanUp() {
  const out = {};
  out.sessions = (await db.query('delete from sessions where expires_at < now()')).rowCount;
  out.invites = (await db.query("delete from invites where expires_at < now() - interval '30 days'")).rowCount;
  out.rateLimits = (await db.query("delete from rate_limits where window_start < now() - interval '1 day'")).rowCount;
  out.cache = await cache.sweep();
  out.searches = RETENTION_DAYS > 0 ? (await db.query("delete from searches where task_status is null and updated_at < now() - ($1 || ' days')::interval", [String(RETENTION_DAYS)])).rowCount : 0;
  out.audit = (await db.query("delete from audit_log where created_at < now() - interval '400 days'")).rowCount;
  return out;
}
// Runs the clean-up every six hours (and once shortly after start).
function startMaintenance() {
  if (!db.enabled()) return null;
  const run = () => cleanUp().then((o) => { if (Object.values(o).some(Boolean)) logger.info(`clean-up: ${JSON.stringify(o)}`); }).catch((err) => logger.warn(`clean-up failed: ${err.message}`));
  setTimeout(run, 60000).unref();
  const t = setInterval(run, 6 * 3600 * 1000);
  t.unref();
  return t;
}

module.exports = { audit, auditTrail, reportError, requestRemoval, removalRequests, handleRemoval, erasePerson, deleteWorkspace, cleanUp, startMaintenance, RETENTION_DAYS };
