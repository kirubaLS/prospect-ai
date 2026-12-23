// Worker: takes waiting searches from the queue and runs them. Run it as its
// own process (`node src/worker.js`, as many copies as needed) or inside the
// web process (the default for a small setup).
//
// A job is held by one worker at a time. The worker reports every few seconds
// (heartbeat) and saves a checkpoint; if it dies, another worker picks the job
// up after the heartbeat goes stale and continues from the checkpoint.
const crypto = require('crypto');
const logger = require('./logger');
const db = require('./db');
const engine = require('./engine');
const records = require('./records');
const integrations = require('./integrations');
const exclusions = require('./exclusions');
const { planOf, concurrencyCaps } = require('./plans');

const HEARTBEAT_MS = parseInt(process.env.WORKER_HEARTBEAT_MS || '10000', 10);
const POLL_MS = parseInt(process.env.WORKER_POLL_MS || '1500', 10);

function startWorker({ store, concurrency = parseInt(process.env.WORKER_CONCURRENCY || '2', 10), onIdle = () => {}, onBusy = () => {}, onError = () => {} } = {}) {
  const id = `w-${process.pid}-${crypto.randomBytes(3).toString('hex')}`;
  const active = new Map(); // job id -> job
  let stopping = false;
  let timer = null;
  let lastRecover = 0;

  async function settle(job) {
    // people who asked to be removed never get stored; then plain tables and usage
    try { await records.applySuppressions(job); } catch (err) { logger.warn(`suppression check failed: ${err.message}`); }
    await store.save(job, id);
    try { await records.syncPeople(job); await records.recordUsage(job); } catch (err) { logger.error(`Job ${job.id}: could not write people/usage: ${err.message}`); onError(err, { job: job.id }); }
  }

  async function overLimit(job) {
    if (store.kind !== 'postgres') return false;
    await records.recordUsage(job);
    const limit = planOf(job._plan).verifiedPerMonth;
    return limit != null && (await records.usedThisMonth(job.workspaceId)) >= limit;
  }

  async function work(job) {
    active.set(job.id, job);
    onBusy();
    let lost = false;
    const beat = setInterval(async () => {
      try {
        const hb = await store.heartbeat(job, id);
        if (!hb.held) { lost = true; job.stopRequested = true; if (job.activity) job.activity.stopRequested = true; return; }
        if (hb.stop) { job.stopRequested = true; if (job.activity) job.activity.stopRequested = true; }
        await store.save(job, id); // checkpoint
        if (!job.stopRequested && await overLimit(job)) {
          job.stopRequested = true; if (job.activity) job.activity.stopRequested = true;
          job.notice = 'Stopped: this month\'s limit of verified people for your plan is reached. Upgrade to continue.';
        }
      } catch (err) { logger.warn(`Job ${job.id}: heartbeat failed: ${err.message}`); }
    }, HEARTBEAT_MS);
    try {
      const upload = job.task && job.task.type === 'run' && !job.runDone ? await store.takeUpload(job) : null;
      logger.info(`Job ${job.id} "${job.label}": ${(job.task && job.task.type) || 'run'} started on ${id}${job.attempts > 1 ? ` (attempt ${job.attempts})` : ''}`);
      let skip = null;
      try { skip = await exclusions.loadFor(job); } catch (err) { logger.warn(`Job ${job.id}: could not load the do-not-contact list: ${err.message}`); }
      await engine.runTask(job, { upload, skip });
      if (lost) return; // another worker owns it now; it has the checkpoint
      if (job._shutdown && job.task && job.task.type === 'run' && !job.runDone && job.status === 'running') {
        // shutting down mid-search: keep the checkpoint and hand the task back to the queue
        await store.save(job, id);
        await store.requeue(job, id);
        return;
      }
      await settle(job);
      if (job.task && job.task.type === 'run') { await store.dropUpload(job); integrations.searchFinished(job).catch(() => {}); } // tell the customer (webhook, email); never blocks the queue
      await store.release(job, id);
    } catch (err) {
      logger.error(`Job ${job.id}: worker error: ${err.message}`);
      onError(err, { job: job.id });
    } finally {
      clearInterval(beat);
      active.delete(job.id);
      if (!active.size) onIdle();
    }
  }

  // always as the system, whoever woke the worker (a request's workspace scope must not leak in here)
  const tick = () => db.asSystem(tickInner);
  async function tickInner() {
    if (stopping) return;
    try {
      if (Date.now() - lastRecover > 30000) { lastRecover = Date.now(); const n = await store.recoverStale(); if (n) logger.warn(`queue: ${n} interrupted job(s) put back`); }
      while (!stopping && active.size < concurrency) {
        const job = await store.claim(id, { caps: concurrencyCaps(), defaultCap: 1, capOf: (p) => planOf(p).concurrentSearches });
        if (!job) break;
        work(job); // not awaited: runs beside the others
      }
    } catch (err) { logger.error(`worker ${id}: ${err.message}`); onError(err, {}); }
    if (!stopping) timer = setTimeout(tick, POLL_MS);
  }
  tick();
  logger.info(`Worker ${id} started (up to ${concurrency} searches at once, ${store.kind} store)`);

  return {
    id,
    active: () => active.size,
    poke: () => { if (!stopping) { clearTimeout(timer); tick(); } },
    // stop taking jobs; ask running ones to pause at the next company and wait for them
    async stop(graceMs = 25000) {
      stopping = true;
      clearTimeout(timer);
      for (const j of active.values()) { j._shutdown = true; j.stopRequested = true; if (j.activity) j.activity.stopRequested = true; }
      const until = Date.now() + graceMs;
      while (active.size && Date.now() < until) await new Promise((r) => setTimeout(r, 250));
    }
  };
}

module.exports = { startWorker };

if (require.main === module) {
  require('dotenv').config();
  const { PgStore } = require('./stores/pg');
  const ops = require('./ops');
  (async () => {
    if (!db.enabled()) { logger.error('DATABASE_URL is not set: a separate worker needs the database'); process.exit(1); }
    await db.migrate();
    require('./gateway').install();
    const store = new PgStore({ secrets: engine.secrets, summarize: engine.summarize });
    const w = startWorker({ store, onError: ops.reportError });
    const maintenance = ops.startMaintenance();
    const down = async (sig) => { logger.info(`Received ${sig}, finishing current step...`); clearInterval(maintenance); await w.stop(); await db.close(); process.exit(0); };
    process.on('SIGTERM', () => down('SIGTERM'));
    process.on('SIGINT', () => down('SIGINT'));
  })().catch((err) => { logger.error(err.message); process.exit(1); });
}
