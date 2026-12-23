// Everything in this process's memory: the mode used when no database is
// configured (one process, results lost on restart).
const MAX_KEPT = 20;

class MemoryStore {
  constructor() { this.kind = 'memory'; this.jobs = new Map(); }

  async create(job, upload, task) {
    job._upload = upload;
    job.task = task; job.taskStatus = 'queued'; job.attempts = 0;
    this.jobs.set(job.id, job);
    for (const [k, v] of this.jobs) { if (this.jobs.size <= MAX_KEPT) break; if (!v.taskStatus) this.jobs.delete(k); }
    return job;
  }
  async save() { return true; }
  async open(id) { return this.jobs.get(id) || null; }
  async list(scope) { return [...this.jobs.values()].filter((j) => (scope.workspaceId ? j.workspaceId === scope.workspaceId : true) && (scope.owner ? j.owner === scope.owner : true)).reverse(); }
  async enqueue(job, task) { if (job.taskStatus) return false; job.task = task; job.taskStatus = 'queued'; job.queuedAt = new Date().toISOString(); return true; }

  // Next waiting job: the workspace with the fewest running goes first, then oldest.
  async claim(workerId, { capOf }) {
    const running = (ws) => [...this.jobs.values()].filter((j) => j.workspaceId === ws && j.taskStatus === 'running').length;
    const waiting = [...this.jobs.values()].filter((j) => j.taskStatus === 'queued' && running(j.workspaceId) < capOf(j._plan || 'free'));
    waiting.sort((a, b) => running(a.workspaceId) - running(b.workspaceId) || String(a.queuedAt).localeCompare(String(b.queuedAt)));
    const job = waiting[0];
    if (!job) return null;
    job.taskStatus = 'running'; job.lockedBy = workerId; job.attempts = (job.attempts || 0) + 1;
    return job;
  }
  async lockIdle(id, lockerId) { const j = this.jobs.get(id); if (!j || j.taskStatus) return null; j.taskStatus = 'running'; j.lockedBy = lockerId; j.task = null; return j; }
  async heartbeat(job) { return { held: true, stop: !!job.stopRequested }; }
  async release(job) { job.task = null; job.taskStatus = null; job.lockedBy = null; return true; }
  async requeue(job) { job.taskStatus = 'queued'; job.lockedBy = null; }
  async takeUpload(job) { const b = job._upload; return b || null; }
  async dropUpload(job) { delete job._upload; }
  async requestStop(id) { const j = this.jobs.get(id); if (!j) return null; j.stopRequested = true; if (j.taskStatus === 'queued') { j.task = null; j.taskStatus = null; delete j._upload; return 'dequeued'; } return j.taskStatus ? 'stopping' : 'idle'; }
  async ahead(job) { if (job.taskStatus !== 'queued') return null; return [...this.jobs.values()].filter((j) => j.taskStatus === 'queued' && String(j.queuedAt) < String(job.queuedAt)).length + ([...this.jobs.values()].some((j) => j.taskStatus === 'running') ? 1 : 0); }
  async stats(scope = {}) { const all = [...this.jobs.values()]; const mine = (j) => (scope.workspaceId ? j.workspaceId === scope.workspaceId : scope.owner ? j.owner === scope.owner : false); return { queued: all.filter((j) => j.taskStatus === 'queued').length, running: all.filter((j) => j.taskStatus === 'running').length, mineRunning: all.filter((j) => j.taskStatus === 'running' && mine(j)).length }; }
  async recoverStale() { return 0; }
  async remove(id) { this.jobs.delete(id); }
}

module.exports = { MemoryStore };
