// Searches in Postgres. The same table is the job queue: a row with
// task_status = 'queued' waits for a worker, 'running' is held by the process
// named in locked_by, which must keep its heartbeat fresh or lose the job.
const db = require('../db');
const { toState, fromState } = require('./serialize');

const STALE_SECONDS = 90;
const MAX_ATTEMPTS = 5;
const LIGHT = "id, workspace_id, created_by, owner_token, label, status, (state - 'pools' - 'removed' - 'expansions') as state, task, task_status, attempts, stop_requested, queued_at";
const FULL = 'id, workspace_id, created_by, owner_token, label, status, state, rows, task, task_status, attempts, stop_requested, queued_at, locked_by';

class PgStore {
  // secrets() returns the params that are never stored; summarize(job) the figures shown in lists.
  constructor({ secrets, summarize }) { this.kind = 'postgres'; this.secrets = secrets; this.summarize = summarize; }

  hydrate(r, light = false) {
    if (!r) return null;
    const job = fromState(r.state, light ? null : r.rows, this.secrets());
    job.id = r.id; job.workspaceId = r.workspace_id; job.createdBy = r.created_by; job.owner = r.owner_token; job.label = r.label; job.status = r.status;
    job.task = r.task; job.taskStatus = r.task_status; job.attempts = r.attempts; job.lockedBy = r.locked_by || null;
    job.stopRequested = !!r.stop_requested || !!job.stopRequested;
    if (r.queued_at) job.queuedAt = new Date(r.queued_at).toISOString();
    if (light) job._light = true;
    return job;
  }

  async create(job, upload, task) {
    job.task = task; job.taskStatus = 'queued'; job.attempts = 0;
    await db.query('insert into searches (id, workspace_id, created_by, owner_token, label, status, state, rows, upload, task, task_status, queued_at) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11, now())',
      [job.id, job.workspaceId, job.createdBy || null, job.owner || null, job.label || '', job.status, JSON.stringify(toState(job, this.summarize(job))), JSON.stringify(job.rows || []), upload || null, JSON.stringify(task), 'queued']);
    return job;
  }

  // Writes the job back. A holder (worker or API copy) passes its id; false means the lock was lost.
  async save(job, holder = null) {
    const res = await db.query(`update searches set label = $2, status = $3, state = $4, rows = $5, updated_at = now() where id = $1 ${holder ? 'and locked_by = $6' : ''}`,
      [job.id, job.label || '', job.status, JSON.stringify(toState(job, this.summarize(job))), JSON.stringify(job.rows || []), ...(holder ? [holder] : [])]);
    return res.rowCount > 0;
  }

  async open(id, scope = null) {
    return this.hydrate(await db.one(`select ${FULL} from searches where id = $1 ${scope && scope.workspaceId ? 'and workspace_id = $2' : ''}`, scope && scope.workspaceId ? [id, scope.workspaceId] : [id]));
  }
  async list(scope, limit = 30) {
    const { rows } = await db.query(`select ${LIGHT} from searches where workspace_id = $1 order by created_at desc limit $2`, [scope.workspaceId, limit]);
    return rows.map((r) => this.hydrate(r, true));
  }

  async enqueue(job, task) {
    const res = await db.query("update searches set task = $2, task_status = 'queued', queued_at = now(), attempts = 0, stop_requested = false where id = $1 and task_status is null", [job.id, JSON.stringify(task)]);
    if (res.rowCount) { job.task = task; job.taskStatus = 'queued'; }
    return res.rowCount > 0;
  }

  // Fair pick: only workspaces under their plan's limit, the one with the fewest running first, then oldest.
  async claim(workerId, { caps, defaultCap }) {
    const r = await db.one(`
      with pick as (
        select s.id, w.plan from searches s join workspaces w on w.id = s.workspace_id
        where s.task_status = 'queued'
          and (select count(*) from searches r where r.workspace_id = s.workspace_id and r.task_status = 'running') < coalesce(($2::jsonb ->> w.plan)::int, $3)
        order by (select count(*) from searches r where r.workspace_id = s.workspace_id and r.task_status = 'running'), s.queued_at
        limit 1 for update of s skip locked)
      update searches set task_status = 'running', locked_by = $1, heartbeat_at = now(), attempts = attempts + 1
      from pick where searches.id = pick.id returning ${FULL.split(', ').map((c) => 'searches.' + c).join(', ')}, pick.plan`, [workerId, JSON.stringify(caps), defaultCap]);
    const job = this.hydrate(r);
    if (job) job._plan = r.plan;
    return job;
  }
  async lockIdle(id, lockerId, scope = null) {
    const r = await db.one(`update searches set task = null, task_status = 'running', locked_by = $2, heartbeat_at = now() where id = $1 and task_status is null ${scope && scope.workspaceId ? 'and workspace_id = $3' : ''} returning ${FULL}`, scope && scope.workspaceId ? [id, lockerId, scope.workspaceId] : [id, lockerId]);
    return this.hydrate(r);
  }
  async heartbeat(job, holder) {
    const r = await db.one('update searches set heartbeat_at = now() where id = $1 and locked_by = $2 returning stop_requested', [job.id, holder]);
    return r ? { held: true, stop: !!r.stop_requested } : { held: false, stop: true };
  }
  async release(job, holder) {
    const res = await db.query('update searches set task = null, task_status = null, locked_by = null, stop_requested = false where id = $1 and locked_by = $2', [job.id, holder]);
    job.task = null; job.taskStatus = null;
    return res.rowCount > 0;
  }
  async requeue(job, holder) { await db.query("update searches set task_status = 'queued', locked_by = null where id = $1 and locked_by = $2", [job.id, holder]); }
  async takeUpload(job) { const r = await db.one('select upload from searches where id = $1', [job.id]); return r && r.upload; }
  async dropUpload(job) { await db.query('update searches set upload = null where id = $1', [job.id]); }

  async requestStop(id) {
    const r = await db.one('update searches set stop_requested = true where id = $1 returning task_status', [id]);
    if (!r) return null;
    if (r.task_status === 'queued') {
      const d = await db.query("update searches set task = null, task_status = null, upload = null, stop_requested = false where id = $1 and task_status = 'queued'", [id]);
      if (d.rowCount) return 'dequeued';
    }
    return r.task_status ? 'stopping' : 'idle';
  }
  async ahead(job) {
    if (job.taskStatus !== 'queued') return null;
    const r = await db.asSystem(() => db.one("select count(*)::int as n from searches where task_status = 'queued' and queued_at < (select queued_at from searches where id = $1)", [job.id]));
    return r ? r.n : 0;
  }
  async stats(scope = {}) {
    const r = await db.asSystem(() => db.one("select count(*) filter (where task_status = 'queued')::int as queued, count(*) filter (where task_status = 'running')::int as running, count(*) filter (where task_status = 'running' and workspace_id = $1)::int as mine from searches where task_status is not null", [scope.workspaceId || '']));
    return { queued: r.queued, running: r.running, mineRunning: r.mine };
  }

  // Jobs whose holder stopped reporting go back in the queue (or fail after too many tries).
  async recoverStale() {
    const { rows } = await db.query(`
      update searches set
        task_status = case when task is null or attempts >= ${MAX_ATTEMPTS} then null else 'queued' end,
        status = case when task is not null and attempts >= ${MAX_ATTEMPTS} then 'failed' else status end,
        state = case when task is not null and attempts >= ${MAX_ATTEMPTS} then jsonb_set(state, '{error}', to_jsonb('stopped after ${MAX_ATTEMPTS} failed attempts'::text)) else state end,
        task = case when attempts >= ${MAX_ATTEMPTS} then null else task end,
        locked_by = null
      where task_status = 'running' and heartbeat_at < now() - interval '${STALE_SECONDS} seconds' returning id, task_status`);
    return rows.length;
  }
  async remove(id) { await db.query('delete from searches where id = $1', [id]); }
}

module.exports = { PgStore, STALE_SECONDS, MAX_ATTEMPTS };
