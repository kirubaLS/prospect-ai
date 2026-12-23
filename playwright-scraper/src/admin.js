// Figures and actions for the people who run the service (behind ADMIN_TOKEN).
const db = require('./db');
const { PLANS } = require('./plans');

const fail = (status, message) => Object.assign(new Error(message), { status });

async function overview() {
  const r = await db.one(`select
    (select count(*)::int from workspaces) as workspaces,
    (select count(*)::int from users) as users,
    (select count(*)::int from users where created_at > now() - interval '7 days') as new_users_7d,
    (select count(*)::int from searches) as searches,
    (select count(*)::int from searches where created_at > now() - interval '24 hours') as searches_24h,
    (select count(*)::int from searches where status = 'failed' and created_at > now() - interval '24 hours') as failed_24h,
    (select count(*)::int from removal_requests where status = 'open') as removal_requests,
    (select count(*)::int from searches where task_status = 'queued') as queued,
    (select count(*)::int from searches where task_status = 'running') as running,
    (select coalesce(sum(units), 0)::int from usage_ledger where kind = 'verified_person' and created_at >= date_trunc('month', now())) as verified_month`);
  const plans = (await db.query('select plan, count(*)::int as n from workspaces group by plan')).rows;
  return { ...r, byPlan: Object.fromEntries(plans.map((p) => [p.plan, p.n])) };
}

async function workspaces({ q = '', limit = 100 } = {}) {
  const like = `%${String(q).trim().replace(/[%_]/g, '')}%`;
  return (await db.query(`select w.id, w.name, w.plan, w.created_at, w.billing_subscription_id is not null as paying,
      (select u.email from memberships m join users u on u.id = m.user_id where m.workspace_id = w.id and m.role = 'owner' order by m.created_at limit 1) as owner,
      (select count(*)::int from memberships m where m.workspace_id = w.id) as members,
      (select count(*)::int from searches s where s.workspace_id = w.id) as searches,
      (select max(s.created_at) from searches s where s.workspace_id = w.id) as last_search,
      (select coalesce(sum(units), 0)::int from usage_ledger l where l.workspace_id = w.id and l.kind = 'verified_person' and l.created_at >= date_trunc('month', now())) as verified_month
    from workspaces w
    where $1 = '%%' or w.name ilike $1 or w.id = $3 or exists (select 1 from memberships m join users u on u.id = m.user_id where m.workspace_id = w.id and u.email ilike $1)
    order by w.created_at desc limit $2`, [like, Math.min(500, limit), String(q).trim()])).rows.map((w) => ({ ...w, limit: (PLANS[w.plan] || PLANS.free).verifiedPerMonth }));
}

// Sets a plan by hand (a trial, a deal made outside the payment page, a correction).
async function setPlan(workspaceId, plan) {
  if (!PLANS[plan]) throw fail(400, `unknown plan "${plan}"`);
  if (!(await db.one('select 1 as x from workspaces where id = $1', [workspaceId]))) throw fail(404, 'no such workspace');
  await db.query('update workspaces set plan = $2 where id = $1', [workspaceId, plan]);
  await db.query("insert into audit_log (workspace_id, action, detail) values ($1, 'plan.set_by_operator', $2)", [workspaceId, JSON.stringify({ plan })]);
  return { id: workspaceId, plan };
}

module.exports = { overview, workspaces, setPlan };
