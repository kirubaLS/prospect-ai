// Accounts, stored searches, the queue, usage limits, billing events and
// erasure, against a real Postgres. Needs TEST_DATABASE_URL (an empty database
// that this test may wipe); skipped without it.
const assert = require('assert');
const crypto = require('crypto');

if (!process.env.TEST_DATABASE_URL) { console.log('SKIP: platform test (set TEST_DATABASE_URL to run it)'); process.exit(0); }
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.PEOPLE_SOURCE = 'fake';
process.env.FAKE_SOURCE_DELAY_MS = '40';
process.env.WORKER_HEARTBEAT_MS = '150';
process.env.WORKER_POLL_MS = '50';
process.env.STRIPE_SECRET_KEY = 'sk_test_placeholder';
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_placeholder';
process.env.STRIPE_PRICE_STARTER = 'price_starter_test';

const db = require('../src/db');
const auth = require('../src/auth');
const engine = require('../src/engine');
const records = require('../src/records');
const billing = require('../src/billing');
const ops = require('../src/ops');
const { PgStore } = require('../src/stores/pg');
const { startWorker } = require('../src/worker');

const csv = (n, tag = 'co') => Buffer.from('Company Name,Website\n' + Array.from({ length: n }, (_, i) => `${tag}${i},${tag}${i}.com`).join('\n'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms = 15000) { const end = Date.now() + ms; for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw new Error('timed out waiting'); await wait(50); } }
const newStore = () => new PgStore({ secrets: engine.secrets, summarize: engine.summarize });
async function start(store, ws, n, tag) {
  const { job, task } = engine.createJob({ workspaceId: ws.workspaceId, createdBy: ws.userId, fileBuffer: csv(n, tag), filename: 'c.csv', geography: '', icp: 'IT, Finance', peoplePerCompany: 2, resolve: 'none' });
  await store.create(job, csv(n, tag), task);
  return job.id;
}

(async () => {
  await db.query('drop schema public cascade; create schema public');
  await db.migrate();
  await db.migrate(); // running it again changes nothing
  const store = newStore();

  // ---- accounts ----
  await assert.rejects(() => auth.signUp({ email: 'bad', password: 'longpassword1' }), /valid email/);
  await assert.rejects(() => auth.signUp({ email: 'a@x.io', password: 'short' }), /at least 10/);
  const a = await auth.signUp({ email: 'A@x.io', password: 'longpassword1', name: 'Ann' }, { ip: '1.1.1.1' });
  const b = await auth.signUp({ email: 'b@y.io', password: 'longpassword2', name: 'Bo' }, { ip: '1.1.1.2' });
  await assert.rejects(() => auth.signUp({ email: 'a@x.io', password: 'longpassword1' }), /already exists/);
  const sa = await auth.sessionOf(a.token);
  assert.strictEqual(sa.email, 'a@x.io'); assert.strictEqual(sa.role, 'owner'); assert.strictEqual(sa.plan, 'free');
  assert.strictEqual(await auth.sessionOf('nonsense'), null);
  const stored = await db.one('select password_hash, (select token_hash from sessions limit 1) as th from users where id = $1', [a.userId]);
  assert.ok(!stored.password_hash.includes('longpassword1') && stored.th !== a.token, 'password and session token are stored hashed');
  await assert.rejects(() => auth.signIn({ email: 'a@x.io', password: 'wrongwrongwrong' }, { ip: '2.2.2.2' }), /wrong email or password/);
  await assert.rejects(() => auth.signIn({ email: 'nobody@x.io', password: 'wrongwrongwrong' }, { ip: '2.2.2.2' }), /wrong email or password/);
  const again = await auth.signIn({ email: 'a@x.io', password: 'longpassword1' }, { ip: '2.2.2.2' });
  assert.ok(await auth.sessionOf(again.token));
  await auth.signOut(again.token);
  assert.strictEqual(await auth.sessionOf(again.token), null);
  // repeated wrong passwords lock the address for a while
  let locked = false;
  for (let i = 0; i < 10; i++) { try { await auth.signIn({ email: 'b@y.io', password: 'x'.repeat(12) }, { ip: '3.3.3.3' }); } catch (e) { if (e.status === 429) locked = true; } }
  assert.ok(locked, 'sign-in attempts are limited');

  // ---- invites and roles ----
  const inv = await auth.invite(sa, { email: 'c@z.io', role: 'member' });
  assert.strictEqual((await auth.invitePreview(inv.token)).email, 'c@z.io');
  await assert.rejects(() => auth.signUp({ email: 'd@z.io', password: 'longpassword3', invite: inv.token }), /sent to c@z.io/);
  const c = await auth.signUp({ email: 'c@z.io', password: 'longpassword3', invite: inv.token });
  const sc = await auth.sessionOf(c.token);
  assert.strictEqual(sc.workspaceId, a.workspaceId); assert.strictEqual(sc.role, 'member');
  assert.strictEqual(await auth.invitePreview(inv.token), null, 'an invitation works once');
  await assert.rejects(() => auth.invite(sc, { email: 'e@z.io' }), /owner or admin/);
  await assert.rejects(() => auth.removeMember(sa, a.userId), /at least one owner/);
  await auth.removeMember(sa, c.userId);
  assert.strictEqual(await auth.sessionOf(c.token), null, 'a removed member is signed out at once');

  // ---- a search is stored, runs on a worker, and survives a restart ----
  const worker = startWorker({ store, concurrency: 2 });
  const id1 = await start(store, a, 3, 'acme');
  await until(async () => { const j = await store.open(id1); return j.status === 'done' && !j.taskStatus; });
  const fresh = newStore(); // what a restarted server sees
  const j1 = await fresh.open(id1, { workspaceId: a.workspaceId });
  assert.strictEqual(j1.rows.filter((r) => r.companyStatus === 'Found').length, 6);
  assert.ok(j1.params.searchProviders && !JSON.stringify((await db.one('select state from searches where id = $1', [id1])).state).includes('searchProviders'), 'keys and provider settings are not stored');
  assert.strictEqual((await db.one('select upload from searches where id = $1', [id1])).upload, null, 'the uploaded file is dropped after the run');
  assert.strictEqual((await db.one('select count(*)::int as n from people where search_id = $1', [id1])).n, 6);

  // ---- workspaces cannot see each other ----
  assert.strictEqual(await fresh.open(id1, { workspaceId: b.workspaceId }), null);
  assert.strictEqual((await fresh.list({ workspaceId: b.workspaceId })).length, 0);
  assert.strictEqual((await fresh.list({ workspaceId: a.workspaceId })).length, 1);
  assert.strictEqual(await fresh.lockIdle(id1, 'x', { workspaceId: b.workspaceId }), null);

  // ---- row-level security: even a query with no workspace filter sees only its own rows ----
  assert.ok(await db.rlsInEffect(), 'run this test as a normal database user, not a superuser');
  assert.strictEqual((await db.asWorkspace(b.workspaceId, () => db.query('select id from searches'))).rowCount, 0);
  assert.strictEqual((await db.asWorkspace(b.workspaceId, () => db.query('select id from people'))).rowCount, 0);
  assert.strictEqual((await db.asWorkspace(a.workspaceId, () => db.query('select id from searches'))).rowCount, 1);
  assert.strictEqual((await db.asWorkspace(b.workspaceId, () => db.query("update searches set label = 'taken' where id = $1", [id1]))).rowCount, 0);
  await assert.rejects(() => db.asWorkspace(b.workspaceId, () => db.query("insert into usage_ledger (workspace_id, kind, unique_key) values ($1, 'verified_person', 'forged')", [a.workspaceId])), /row-level security/);
  assert.strictEqual((await db.asWorkspace(b.workspaceId, () => db.tx((c) => c.query('select id from searches')))).rowCount, 0, 'also inside a transaction');

  // ---- forgotten password ----
  assert.strictEqual(await auth.startReset('nobody@x.io', { ip: '4.4.4.4' }), null);
  const r1 = await auth.startReset('A@x.io', { ip: '4.4.4.4' });
  const r2 = await auth.startReset('a@x.io', { ip: '4.4.4.4' });
  assert.ok(!(await db.one('select 1 as x from password_resets where token_hash = $1', [r2.token])), 'only a hash of the link is stored');
  await assert.rejects(() => auth.finishReset(r1.token, 'brand-new-password-1'), /no longer valid/); // replaced by the newer link
  await assert.rejects(() => auth.finishReset(r2.token, 'short'), /at least 10/);
  const other = await auth.signIn({ email: 'a@x.io', password: 'longpassword1' }, { ip: '4.4.4.5' });
  await auth.finishReset(r2.token, 'brand-new-password-1');
  await assert.rejects(() => auth.finishReset(r2.token, 'another-password-22'), /no longer valid/);
  assert.strictEqual(await auth.sessionOf(other.token), null, 'every device is signed out after a reset');
  await assert.rejects(() => auth.signIn({ email: 'a@x.io', password: 'longpassword1' }, { ip: '4.4.4.6' }), /wrong email or password/);
  a.token = (await auth.signIn({ email: 'a@x.io', password: 'brand-new-password-1' }, { ip: '4.4.4.6' })).token;
  await auth.startReset('a@x.io', { ip: '4.4.4.7' });
  assert.strictEqual(await auth.startReset('a@x.io', { ip: '4.4.4.7' }), null, 'reset links are limited per address');

  // ---- calls per second are counted across all workers ----
  const gw = require('../src/gateway');
  const waits = await Promise.all(Array.from({ length: 12 }, () => gw.sharedSlot('test-service', 5)));
  assert.ok(waits.filter((w) => w === 0).length <= 10 && waits.filter((w) => w > 0).length >= 2, 'at most 5 a second go ahead (the 12 calls may straddle two seconds)');

  // ---- a worker that dies mid-search: another continues from the checkpoint ----
  await worker.stop(0);
  process.env.FAKE_SOURCE_DELAY_MS = '120';
  const id2 = await start(store, b, 8, 'crash');
  const dying = await store.claim('w-dead', { caps: { free: 1 }, defaultCap: 1 });
  assert.strictEqual(dying.id, id2);
  const upload = await store.takeUpload(dying);
  let searched = 0;
  const run = engine.runTask(dying, { upload });
  await until(() => dying.progress.done >= 3);
  await store.save(dying, 'w-dead'); // its last checkpoint
  const doneAtCrash = dying.progress.done;
  dying.stopRequested = true; dying._shutdown = true; // the process dies here; nothing more is saved
  await run;
  assert.strictEqual(await store.claim('w-2', { caps: { free: 1 }, defaultCap: 1 }), null, 'a held job is not handed out twice');
  await db.query("update searches set heartbeat_at = now() - interval '5 minutes' where id = $1", [id2]);
  assert.strictEqual(await store.recoverStale(), 1);
  const w2 = startWorker({ store, concurrency: 2 });
  await until(async () => { const j = await store.open(id2); return j.status === 'done' && !j.taskStatus; });
  const j2 = await store.open(id2);
  const companies = j2.rows.map((r) => r.company);
  assert.strictEqual(new Set(companies).size, 8, 'every company is there');
  assert.strictEqual(j2.rows.length, 16, 'no company was searched twice');
  assert.strictEqual(j2.progress.done, 8);
  assert.ok(j2.progress.apollo.peopleSearch <= 8 + (8 - doneAtCrash), 'finished companies were not searched again');
  assert.strictEqual(j2.attempts, 2);
  searched = j2.progress.apollo.peopleSearch;
  assert.ok(searched >= 8);

  // ---- fair queue: one workspace cannot take every slot ----
  await w2.stop(0);
  process.env.FAKE_SOURCE_DELAY_MS = '40';
  await db.query("update workspaces set plan = 'growth' where id = $1", [a.workspaceId]); // 5 at once
  const big = []; for (let i = 0; i < 4; i++) big.push(await start(store, a, 2, `big${i}`));
  const small = await start(store, b, 2, 'small'); // free: 1 at once, queued last
  const caps = { free: 1, growth: 5 };
  const first = await store.claim('w-f', { caps, defaultCap: 1 });
  const second = await store.claim('w-f', { caps, defaultCap: 1 });
  assert.ok(big.includes(first.id));
  assert.strictEqual(second.id, small, 'the workspace with nothing running goes before the busy one');
  const small2 = await start(store, b, 2, 'small2');
  const order = []; for (let j; (j = await store.claim('w-f', { caps, defaultCap: 1 }));) order.push(j.id);
  assert.ok(!order.includes(small2), 'the free plan runs one search at a time');
  assert.strictEqual(order.length, 3);
  await db.query("update searches set task_status = 'queued', locked_by = null where task_status = 'running'");
  const w3 = startWorker({ store, concurrency: 4 });
  await until(async () => (await store.stats({})).queued === 0 && (await store.stats({})).running === 0);

  // ---- usage: each verified person is counted once ----
  const j3 = await store.open(id1);
  // what a profile check leaves on a row: designation and employer read from the profile today
  const stampless = { ...j3, rows: j3.rows.map((r) => ({ ...r, titleSource: 'LinkedIn profile', employerCheck: 'Current employer confirmed on the profile', checkedAt: new Date().toISOString().slice(0, 10) })) };
  const before = await records.usedThisMonth(a.workspaceId);
  const added1 = await records.recordUsage(stampless);
  const added2 = await records.recordUsage(stampless); // a retry
  assert.ok(added1 > 0, 'verified people are counted');
  assert.strictEqual(added2, 0, 'a second pass adds nothing');
  assert.strictEqual(await records.usedThisMonth(a.workspaceId), before + added1);
  await db.query("insert into usage_ledger (workspace_id, kind, units, unique_key) select $1, 'verified_person', 1, 'fill:' || g from generate_series(1, 30) g", [b.workspaceId]);
  assert.ok(await records.usedThisMonth(b.workspaceId) >= 25, 'workspace b is now over the free limit');
  assert.throws(() => engine.createJob({ workspaceId: b.workspaceId, fileBuffer: csv(30), filename: 'c.csv', icp: 'IT', peoplePerCompany: 2, resolve: 'none', maxCompanies: 25 }), /your plan allows 25/);

  // ---- billing: only a signed, fresh event changes the plan, and only once ----
  const sign = (body, t = Math.floor(Date.now() / 1000), secret = 'whsec_placeholder') => `t=${t},v1=${crypto.createHmac('sha256', secret).update(`${t}.${body}`).digest('hex')}`;
  const event = (id, type, status = 'active') => JSON.stringify({ id, type, data: { object: { id: 'sub_1', customer: 'cus_1', status, metadata: { workspace_id: b.workspaceId }, items: { data: [{ price: { id: 'price_starter_test' } }] }, current_period_end: Math.floor(Date.now() / 1000) + 86400 } } });
  const body = event('evt_1', 'customer.subscription.updated');
  await assert.rejects(() => billing.webhook(body, sign(body, undefined, 'wrong')), /bad signature/);
  await assert.rejects(() => billing.webhook(body, sign(body, Math.floor(Date.now() / 1000) - 3600)), /bad signature/);
  await assert.rejects(() => billing.webhook(body.replace('starter', 'growth'), sign(body)), /bad signature/);
  assert.strictEqual((await db.one('select plan from workspaces where id = $1', [b.workspaceId])).plan, 'free');
  assert.strictEqual(await billing.webhook(body, sign(body)), 'starter');
  assert.strictEqual((await db.one('select plan from workspaces where id = $1', [b.workspaceId])).plan, 'starter');
  assert.strictEqual(await billing.webhook(body, sign(body)), 'duplicate');
  const cancel = event('evt_2', 'customer.subscription.deleted', 'canceled');
  await billing.webhook(cancel, sign(cancel));
  assert.strictEqual((await db.one('select plan from workspaces where id = $1', [b.workspaceId])).plan, 'free');

  // ---- a person asks to be removed ----
  const target = j3.rows.find((r) => r.profileUrl).profileUrl;
  const out = await ops.erasePerson({ profileUrl: target.toUpperCase() + '/' });
  assert.ok(out.peopleRemoved >= 1);
  assert.ok(!JSON.stringify((await store.open(id1)).rows).includes(target));
  assert.strictEqual((await db.one('select count(*)::int as n from people where lower(profile_url) = lower($1)', [target])).n, 0);
  const id4 = await start(store, a, 3, 'acme'); // the same companies again: the person must not come back
  await until(async () => { const j = await store.open(id4); return j.status === 'done' && !j.taskStatus; });
  assert.ok(!JSON.stringify((await store.open(id4)).rows).includes(target), 'an erased person is never stored again');
  await assert.rejects(() => ops.erasePerson({ profileUrl: 'not a url' }), /LinkedIn profile/);

  // ---- audit, clean-up, deleting a workspace ----
  await ops.audit(sa, 'search.exported', { search: id1 });
  assert.ok((await ops.auditTrail(a.workspaceId)).some((e) => e.action === 'search.exported' && e.email === 'a@x.io'));
  await db.query("update searches set updated_at = now() - interval '400 days' where id = $1", [id1]);
  assert.strictEqual((await ops.cleanUp()).searches, 1, 'old searches are deleted');
  await w3.stop(0);
  await ops.deleteWorkspace(a.workspaceId);
  assert.strictEqual((await db.one('select count(*)::int as n from searches where workspace_id = $1', [a.workspaceId])).n, 0);
  assert.strictEqual(await auth.sessionOf(a.token), null);
  assert.strictEqual((await db.one('select count(*)::int as n from users where id = $1', [a.userId])).n, 0);

  await db.close();
  console.log('PASS: accounts, stored searches, queue recovery, fair queue, usage, billing events, erasure');
  process.exit(0);
})().catch((err) => { console.error('FAIL:', err); process.exit(1); });
