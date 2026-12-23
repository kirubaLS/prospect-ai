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

  // ---- sign-in with Google: verified address -> existing or new account ----
  const google = require('../src/google');
  const genv = { GOOGLE_CLIENT_ID: 'cid', GOOGLE_CLIENT_SECRET: 'csecret' };
  assert.ok(google.authUrl('https://site/auth/google/callback', 'st', genv).includes('redirect_uri=https%3A%2F%2Fsite%2Fauth%2Fgoogle%2Fcallback'));
  const gfetch = (info) => async (u, init) => (String(u).includes('/token') ? (assert.ok(init.body.includes('client_secret=csecret') && init.body.includes('code=the-code')), new Response(JSON.stringify({ access_token: 'at' }), { status: 200 })) : (assert.strictEqual(init.headers.Authorization, 'Bearer at'), new Response(JSON.stringify(info), { status: 200 })));
  assert.deepStrictEqual(await google.profileFromCode('the-code', 'https://site/cb', { env: genv, fetchImpl: gfetch({ email: 'G@New.io', email_verified: true, name: 'Gia' }) }), { email: 'g@new.io', name: 'Gia' });
  await assert.rejects(() => google.profileFromCode('the-code', 'https://site/cb', { env: genv, fetchImpl: gfetch({ email: 'g@new.io', email_verified: false }) }), /not verified/);
  await assert.rejects(() => google.profileFromCode('the-code', 'https://site/cb', { env: genv, fetchImpl: async () => new Response('{}', { status: 400 }) }), /did not complete/);
  const g1 = await auth.signInVerified({ email: 'g@new.io', name: 'Gia' }, { ip: '5.5.5.5' });
  assert.strictEqual((await auth.sessionOf(g1.token)).role, 'owner', 'a new person gets their own workspace');
  await assert.rejects(() => auth.signIn({ email: 'g@new.io', password: 'none' }, { ip: '5.5.5.6' }), /wrong email or password/);
  const g2 = await auth.signInVerified({ email: 'g@new.io', name: 'Gia' }, { ip: '5.5.5.5' });
  assert.strictEqual(g2.userId, g1.userId, 'the second time it is the same account');
  const gExisting = await auth.signInVerified({ email: 'a@x.io' }, { ip: '5.5.5.5' });
  assert.strictEqual(gExisting.userId, a.userId, 'an existing account with that address is used');
  const ginv = await auth.invite({ ...sa, role: 'owner' }, { email: 'h@new.io', role: 'admin' });
  const g3 = await auth.signInVerified({ email: 'h@new.io', name: 'Hal', invite: ginv.token }, { ip: '5.5.5.5' });
  const sg3 = await auth.sessionOf(g3.token);
  assert.ok(sg3.workspaceId === a.workspaceId && sg3.role === 'admin', 'an invited person joins the inviting workspace');
  const ginv2 = await auth.invite({ ...sa, role: 'owner' }, { email: 'i@new.io', role: 'admin' });
  const g4 = await auth.signInVerified({ email: 'other@new.io', invite: ginv2.token }, { ip: '5.5.5.5' });
  assert.notStrictEqual((await auth.sessionOf(g4.token)).workspaceId, a.workspaceId, 'an invitation for another address is not honoured');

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

  // ---- plan features: what a plan does not include is left out and said so ----
  const { planOf } = require('../src/plans');
  const profiles = require('../src/profiles');
  const mk = (features) => engine.createJob({ workspaceId: b.workspaceId, fileBuffer: csv(2), filename: 'c.csv', icp: 'IT', peoplePerCompany: 2, resolve: 'none', auto: true, activityCheck: true, size: '50-500', exclude: 'staffing agencies', features }).job;
  const freeJob = mk(planOf('free').features);
  assert.strictEqual(freeJob.params.auto, false); assert.strictEqual(freeJob.params.activityCheck, false);
  assert.strictEqual(freeJob.params.companySize, null); assert.deepStrictEqual(freeJob.params.exclude, []);
  assert.strictEqual(freeJob.params.ai, null); assert.strictEqual(freeJob.params.aiOff, true);
  assert.ok(/activity check/.test(freeJob.notice) && /filters/.test(freeJob.notice));
  const starterJob = mk(planOf('starter').features);
  assert.strictEqual(starterJob.params.auto, true); assert.strictEqual(starterJob.params.companySize, null); assert.ok(/filters/.test(starterJob.notice) && !/activity/.test(starterJob.notice));
  const growthJob = mk(planOf('growth').features);
  assert.ok(growthJob.params.companySize && growthJob.params.exclude.length === 1 && !growthJob.notice && !growthJob.params.aiOff);
  assert.ok(!mk(null).notice, 'without accounts nothing is held back');
  await store.create(freeJob, csv(2), { type: 'run' });
  assert.strictEqual((await store.open(freeJob.id)).params.ai, null, 'AI reading stays off when the search is opened again');
  await store.remove(freeJob.id);

  // ---- saved customer profiles belong to one workspace ----
  const ctxA = { workspaceId: a.workspaceId, userId: a.userId };
  const ctxB = { workspaceId: b.workspaceId, userId: b.userId };
  await assert.rejects(() => profiles.save(ctxA, { name: '', spec: { icp: 'IT' } }), /name/);
  await assert.rejects(() => profiles.save(ctxA, { name: 'x', spec: { icp: '' } }), /designations/);
  const p1 = await db.asWorkspace(a.workspaceId, () => profiles.save(ctxA, { name: 'IT buyers', brief: 'We sell IT tools', spec: { icp: 'CIO, IT Director', geography: 'India', count: 99 } }));
  assert.strictEqual(p1.spec.count, 10, 'the count is kept in range');
  const p1b = await profiles.save(ctxA, { name: 'IT buyers', brief: 'changed', spec: { icp: 'CTO' } });
  assert.strictEqual(p1b.id, p1.id, 'the same name replaces the profile');
  assert.strictEqual((await profiles.list(ctxA)).length, 1);
  assert.strictEqual((await profiles.list(ctxB)).length, 0);
  await assert.rejects(() => profiles.remove(ctxB, p1.id), /no such profile/);
  assert.strictEqual((await db.asWorkspace(b.workspaceId, () => db.query('select id from customer_profiles'))).rowCount, 0);
  await profiles.remove(ctxA, p1.id);

  // ---- client projects, API keys, webhook, operator figures ----
  const integrations = require('../src/integrations');
  const admin = require('../src/admin');
  const cl = await integrations.addClient(ctxA, 'Client One');
  await assert.rejects(() => integrations.addClient(ctxA, 'Client One'), /already exists/);
  assert.strictEqual(await integrations.clientOf(ctxB, cl.id), null, 'another workspace cannot use the client project');
  assert.strictEqual((await integrations.clients(ctxB)).length, 0);
  await db.query("update searches set state = jsonb_set(state, '{client}', $2::jsonb) where id = $1", [id1, JSON.stringify({ id: cl.id, name: cl.name })]);
  assert.strictEqual((await store.open(id1)).client.name, 'Client One');
  await integrations.removeClient(ctxA, cl.id);
  assert.strictEqual((await store.open(id1)).client, undefined, 'deleting a client project keeps the search');

  const k1 = await integrations.createKey(ctxA, 'CRM sync');
  assert.ok(k1.key.startsWith('pf_live_') && !JSON.stringify(await integrations.keys(ctxA)).includes(k1.key), 'the key is shown once only');
  assert.ok(!(await db.one('select 1 as x from api_keys where key_hash = $1', [k1.key])), 'only a hash is stored');
  const kc = await integrations.contextOfKey(k1.key);
  assert.ok(kc.workspaceId === a.workspaceId && kc.role === 'member');
  assert.strictEqual(await integrations.contextOfKey(k1.key + 'x'), null);
  assert.strictEqual(await integrations.contextOfKey('pf_live_guess'), null);
  await assert.rejects(() => integrations.revokeKey(ctxB, k1.id), /no such key/);
  await integrations.revokeKey(ctxA, k1.id);
  assert.strictEqual(await integrations.contextOfKey(k1.key), null, 'a revoked key stops working');

  const pub = async () => [{ address: '93.184.216.34' }];
  for (const bad of ['http://example.com/h', 'https://127.0.0.1/h', 'https://10.1.2.3/h', 'https://169.254.169.254/latest', 'https://[::1]/h', 'https://user:pw@example.com/h', 'not a url']) await assert.rejects(() => integrations.checkWebhookUrl(bad, { lookup: pub }), (e) => e.status === 400, bad);
  await assert.rejects(() => integrations.checkWebhookUrl('https://internal.example/h', { lookup: async () => [{ address: '192.168.1.5' }] }), /private network/);
  const hook = await integrations.setWebhook(ctxA, 'https://hooks.example.com/pf', { lookup: pub });
  assert.ok(hook.secret.startsWith('whsec_'));
  let sent = null;
  const jf = await store.open(id1);
  const res1 = await integrations.searchFinished(jf, { lookup: pub, fetchImpl: async (u, init) => { sent = { u, init }; return new Response('ok', { status: 200 }); } });
  assert.strictEqual(res1.webhook, 200);
  const payload = JSON.parse(sent.init.body);
  assert.ok(payload.event === 'search.finished' && payload.search.id === id1 && payload.search.people === 6);
  const [, t, v1] = sent.init.headers['X-PF-Signature'].match(/^t=(\d+),v1=([0-9a-f]+)$/);
  assert.strictEqual(v1, crypto.createHmac('sha256', hook.secret).update(`${t}.${sent.init.body}`).digest('hex'), 'the message is signed with the workspace secret');
  assert.ok(!/apollo/i.test(sent.init.body) && sent.init.redirect === 'manual');
  const res2 = await integrations.searchFinished(jf, { lookup: async () => [{ address: '10.0.0.8' }], fetchImpl: async () => { throw new Error('must not be called'); } });
  assert.ok(/private network/.test(res2.webhook), 'an address that now points inside is not called');
  assert.strictEqual((await integrations.searchFinished(jf, { lookup: pub, fetchImpl: async () => { throw new Error('down'); } })).webhook, 'failed: down');
  await integrations.setWebhook(ctxA, '');

  const ov = await admin.overview();
  assert.ok(ov.workspaces >= 2 && ov.users >= 2 && ov.searches >= 1 && ov.byPlan);
  const found = await admin.workspaces({ q: 'b@y.io' });
  assert.ok(found.length === 1 && found[0].id === b.workspaceId && found[0].owner === 'b@y.io');
  await assert.rejects(() => admin.setPlan(b.workspaceId, 'platinum'), /unknown plan/);
  await admin.setPlan(b.workspaceId, 'scale');
  assert.strictEqual((await auth.sessionOf(b.token)).plan, 'scale');
  await admin.setPlan(b.workspaceId, 'free');

  // ---- do-not-contact list, people already delivered, removal requests ----
  const exclusions = require('../src/exclusions');
  assert.strictEqual(exclusions.profileKey('https://www.LinkedIn.com/in/Jane-Doe/?x=1'), 'jane-doe');
  assert.strictEqual(exclusions.domainKey('https://www.Acme.com/about'), 'acme.com');
  assert.strictEqual(exclusions.domainKey('just words'), null);
  const ex1 = await exclusions.add(ctxA, 'https://linkedin.com/in/jane-doe\nacme.com, https://www.bolt.io/x\nnot an address\nlinkedin.com/in/Jane-Doe/');
  assert.deepStrictEqual([ex1.added, ex1.unread, ex1.people, ex1.companies], [3, 1, 1, 2]);
  assert.strictEqual((await exclusions.add(ctxA, 'acme.com')).added, 0, 'the same entry is stored once');
  assert.strictEqual((await exclusions.summary(ctxB)).companies, 0, 'the list belongs to one workspace');
  await assert.rejects(() => exclusions.add(ctxA, 'hello'), /nothing to add/);
  const known = (await db.query('select distinct profile_url from people where workspace_id = $1 and profile_url is not null', [a.workspaceId])).rows.map((r) => exclusions.profileKey(r.profile_url)).filter(Boolean);
  const sk = await exclusions.loadFor({ id: 'another-search', workspaceId: a.workspaceId, params: { skipKnown: true } });
  assert.ok(sk.profiles.has('jane-doe') && sk.domains.has('bolt.io') && sk.known.size === new Set(known).size);
  assert.strictEqual((await exclusions.loadFor({ id: 'another-search', workspaceId: a.workspaceId, params: {} })).known.size, 0, 'earlier people are skipped only when asked');
  assert.strictEqual((await exclusions.loadFor({ id: 'x', workspaceId: b.workspaceId, params: { skipKnown: true } })).profiles.size, 0);
  const fp = exclusions.filterPeople(sk, [{ profileUrl: 'https://www.linkedin.com/in/jane-doe' }, { profileUrl: 'https://www.linkedin.com/in/new-person' }, { profileUrl: '' }]);
  assert.deepStrictEqual([fp.keep.length, fp.dropped], [2, 1]);
  assert.ok(exclusions.companyBlocked(sk, 'https://www.acme.com') && !exclusions.companyBlocked(sk, 'other.com'));
  assert.strictEqual(await exclusions.clear(ctxA), 3);

  await assert.rejects(() => ops.requestRemoval({ profileUrl: 'https://example.com/me' }), (e) => e.status === 400);
  await assert.rejects(() => ops.requestRemoval({ profileUrl: 'https://www.linkedin.com/in/someone', email: 'nope' }), (e) => e.status === 400);
  await ops.requestRemoval({ profileUrl: 'https://www.linkedin.com/in/Some-One/', email: 'p@x.io', note: 'please remove me' }, '1.2.3.4');
  await ops.requestRemoval({ profileUrl: 'https://linkedin.com/in/some-one' });
  await ops.requestRemoval({ profileUrl: 'https://www.linkedin.com/in/other-one' });
  const reqs = await ops.removalRequests();
  assert.strictEqual(reqs.length, 2, 'the same open request is kept once');
  assert.strictEqual((await require('../src/admin').overview()).removal_requests, 2);
  const done1 = await ops.handleRemoval(reqs[0].id, 'remove');
  assert.strictEqual(done1.status, 'removed');
  assert.ok(await db.one('select 1 as x from suppressions limit 1'), 'a removed person goes on the never-store list');
  assert.strictEqual((await ops.handleRemoval(reqs[1].id, 'dismiss')).status, 'dismissed');
  await assert.rejects(() => ops.handleRemoval(reqs[0].id, 'remove'), /no such open request/);
  assert.strictEqual((await ops.removalRequests()).length, 0);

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
