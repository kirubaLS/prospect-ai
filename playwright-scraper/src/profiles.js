// Saved customer profiles of a workspace (the description and the search settings read from it).
const crypto = require('crypto');
const db = require('./db');

const MAX_PER_WORKSPACE = 50;
const fail = (status, message) => Object.assign(new Error(message), { status });
const str = (v, max) => String(v == null ? '' : v).trim().slice(0, max);

function cleanSpec(spec = {}) {
  const out = { geography: str(spec.geography, 500), icp: str(spec.icp, 4000), size: str(spec.size, 100), exclude: str(spec.exclude, 1000), count: Math.max(1, Math.min(10, parseInt(spec.count, 10) || 3)) };
  if (!out.icp) throw fail(400, 'the profile has no designations yet - describe the customer first');
  return out;
}
const view = (r) => ({ id: r.id, name: r.name, brief: r.brief, spec: r.spec, updatedAt: r.updated_at });

async function list(ctx) {
  return (await db.query('select * from customer_profiles where workspace_id = $1 order by updated_at desc', [ctx.workspaceId])).rows.map(view);
}
// Saving under a name that exists replaces that profile.
async function save(ctx, { name, brief = '', spec }) {
  name = str(name, 80);
  if (!name) throw fail(400, 'give the profile a name');
  const clean = cleanSpec(spec);
  const have = await db.one('select count(*)::int as n, bool_or(name = $2) as same from customer_profiles where workspace_id = $1', [ctx.workspaceId, name]);
  if (!have.same && have.n >= MAX_PER_WORKSPACE) throw fail(400, `a workspace can keep ${MAX_PER_WORKSPACE} profiles - delete one first`);
  const r = await db.one(`insert into customer_profiles (id, workspace_id, created_by, name, brief, spec) values ($1, $2, $3, $4, $5, $6)
    on conflict (workspace_id, name) do update set brief = excluded.brief, spec = excluded.spec, updated_at = now() returning *`,
  [`cp_${crypto.randomBytes(9).toString('base64url')}`, ctx.workspaceId, ctx.userId || null, name, str(brief, 4000), JSON.stringify(clean)]);
  return view(r);
}
async function remove(ctx, id) {
  const r = await db.query('delete from customer_profiles where workspace_id = $1 and id = $2', [ctx.workspaceId, String(id)]);
  if (!r.rowCount) throw fail(404, 'no such profile');
}

module.exports = { list, save, remove, cleanSpec, MAX_PER_WORKSPACE };
