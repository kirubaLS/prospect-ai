// What is written when a search settles (a run, a round or an edit has
// finished): people and evidence in plain columns, one usage row per verified
// person, and the removal of anyone on the do-not-store list.
const db = require('./db');
const { stampRow, personKey } = require('./jobs');
const verify = require('./verify');

const isPerson = (r) => verify.isPerson(r);

// Rows of people who asked to be removed are dropped before anything is saved.
async function applySuppressions(job) {
  if (!db.enabled()) return 0;
  const norm = (u) => String(u || '').trim().toLowerCase().replace(/[?#].*$/, '').replace(/\/+$/, '');
  const urls = job.rows.filter((r) => isPerson(r) && r.profileUrl).map((r) => norm(r.profileUrl));
  if (!urls.length) return 0;
  const { rows } = await db.query('select lower(profile_url) as u from suppressions where lower(profile_url) = any($1)', [urls]);
  if (!rows.length) return 0;
  const gone = new Set(rows.map((r) => r.u));
  const before = job.rows.length;
  for (let i = job.rows.length - 1; i >= 0; i--) if (isPerson(job.rows[i]) && gone.has(norm(job.rows[i].profileUrl))) job.rows.splice(i, 1);
  if (job.progress) job.progress.prospects = Math.max(0, (job.progress.prospects || 0) - (before - job.rows.length));
  return before - job.rows.length;
}

async function syncPeople(job) {
  if (!db.enabled()) return;
  const people = job.rows.filter(isPerson).map((r) => stampRow(r));
  await db.tx(async (c) => {
    await c.query('delete from people where search_id = $1', [job.id]);
    const seen = new Set();
    for (const r of people) {
      const key = String(personKey(r));
      if (seen.has(key)) continue;
      seen.add(key);
      const ins = await c.query('insert into people (workspace_id, search_id, person_key, company, name, title, profile_url, location, icp_fit, buying_role, verification, activity) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) returning id',
        [job.workspaceId, job.id, key, r.company || '', r.name || '', r.title || '', r.profileUrl || null, r.location || '', Number.isFinite(r.icpFit) ? r.icpFit : null, r.buyingRole || '', r.verification || '', r.activity || '']);
      for (const e of r.evidence || []) {
        await c.query('insert into evidence (person_id, workspace_id, claims, source_url, quote, checked_at, provider) values ($1,$2,$3,$4,$5,$6,$7)', [ins.rows[0].id, job.workspaceId, e.claims || [], e.url || '', String(e.quote || '').slice(0, 1000), e.date || '', e.provider || '']);
      }
    }
  });
}

// One usage row per verified person. The key is the search plus the person, so
// running the same job twice (a retry, a resume) can never count a person twice.
async function recordUsage(job) {
  if (!db.enabled()) return 0;
  let added = 0;
  for (const r of job.rows.filter(isPerson)) {
    stampRow(r);
    if (r.verification !== 'Verified') continue;
    const res = await db.query("insert into usage_ledger (workspace_id, search_id, kind, units, unique_key) values ($1, $2, 'verified_person', 1, $3) on conflict (unique_key) do nothing", [job.workspaceId, job.id, `${job.id}:${personKey(r)}`]);
    added += res.rowCount;
  }
  return added;
}

// Verified people counted for the workspace since the first day of this month (UTC).
async function usedThisMonth(workspaceId) {
  if (!db.enabled()) return 0;
  const r = await db.one("select coalesce(sum(units), 0)::int as n from usage_ledger where workspace_id = $1 and kind = 'verified_person' and created_at >= date_trunc('month', now())", [workspaceId]);
  return r.n;
}

module.exports = { applySuppressions, syncPeople, recordUsage, usedThisMonth };
