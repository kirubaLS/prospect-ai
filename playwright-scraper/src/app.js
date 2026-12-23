// Prospect Finder web server: the API and the built web app.
//
// Two ways to run:
//   without DATABASE_URL  one process, everything in memory, no accounts
//                         (the browser's owner token keeps people apart) - for
//                         local use and demos; results are lost on restart
//   with DATABASE_URL     accounts and workspaces, searches stored in Postgres,
//                         a job queue, usage limits; any number of copies of
//                         this server and of `node src/worker.js` can run
//
// Env: APOLLO_API_KEY (required), PORT, DATABASE_URL, WORKER_EMBEDDED (0 when
// separate workers run), ADMIN_TOKEN, PROJECTS_DIR, RENDER_EXTERNAL_URL - see README.
require('dotenv').config();
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const logger = require('./logger');
const { stampRow, exportRows } = require('./jobs');
const brief = require('./brief');
const { publicView } = require('./brand');
const costs = require('./costs');
const engine = require('./engine');
const db = require('./db');
const auth = require('./auth');
const billing = require('./billing');
const mailer = require('./mailer');
const google = require('./google');
const records = require('./records');
const ops = require('./ops');
const gateway = require('./gateway');
const cache = require('./cache');
const { PLANS, planOf, planWith, ALL } = require('./plans');
const integrations = require('./integrations');
const admin = require('./admin');
const exclusions = require('./exclusions');
const profiles = require('./profiles');
const { MemoryStore } = require('./stores/memory');
const { PgStore } = require('./stores/pg');
const { startWorker } = require('./worker');

const { PEOPLE_SOURCE, COST_RATES, SEARCH_PROVIDERS, APIFY, LLM, AI, MAX_QUEUED, presets, presetBySlug, publicJob } = engine;
const PORT = parseInt(process.env.PORT || '3000', 10);
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const MAX_JSON_BYTES = 64 * 1024;
const ACCOUNTS = db.enabled(); // sign-in required and data stored in Postgres
const EMBEDDED_WORKER = !ACCOUNTS || process.env.WORKER_EMBEDDED !== '0';
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || '';
const API_ID = `api-${process.pid}-${crypto.randomBytes(3).toString('hex')}`;
const REQUESTS_PER_MINUTE = parseInt(process.env.REQUESTS_PER_MINUTE || '600', 10); // per IP, per server copy
// Render's free tier spins a web service down after 15 idle minutes, which
// would kill a job mid-run if the browser tab polling /jobs is closed. While
// a job runs, hit our own public URL every few minutes so it counts as
// inbound traffic. No-op when RENDER_EXTERNAL_URL is unset (local runs).
const KEEP_ALIVE_URL = process.env.KEEP_ALIVE_URL || process.env.RENDER_EXTERNAL_URL || null;
const KEEP_ALIVE_EVERY_MS = 5 * 60 * 1000;
const processStartedAt = new Date();
let keepAliveTimer = null;
let store = null;
let worker = null;
let ready = false;

function keepAlive(on) {
  if (!KEEP_ALIVE_URL) return;
  if (on && !keepAliveTimer) {
    keepAliveTimer = setInterval(() => {
      fetch(`${KEEP_ALIVE_URL.replace(/\/+$/, '')}/healthz`).catch((err) => logger.warn(`keep-alive ping failed: ${err.message}`));
    }, KEEP_ALIVE_EVERY_MS);
    logger.info(`Keep-alive: pinging ${KEEP_ALIVE_URL} every ${KEEP_ALIVE_EVERY_MS / 60000} min while a job runs`);
  } else if (!on && keepAliveTimer) {
    clearInterval(keepAliveTimer);
    keepAliveTimer = null;
  }
}

const SECURITY_HEADERS = { 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin' };
function sendJson(res, status, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...SECURITY_HEADERS, ...headers });
  res.end(JSON.stringify(publicView(body))); // supplier-named keys and modes never leave the server
}

function readBody(req, max = MAX_UPLOAD_BYTES) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > max) {
        reject(Object.assign(new Error(max === MAX_UPLOAD_BYTES ? `Upload larger than ${MAX_UPLOAD_BYTES / 1024 / 1024} MB` : 'request too large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
async function readJson(req) {
  const raw = (await readBody(req, MAX_JSON_BYTES)).toString('utf8');
  try { const v = JSON.parse(raw || '{}'); if (v && typeof v === 'object') return v; } catch { /* below */ }
  throw Object.assign(new Error('send the request as JSON'), { status: 400 });
}

const ipOf = (req) => String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || '';
const baseUrlOf = (req) => process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || `${String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim()}://${req.headers.host}`;

// Without accounts, jobs belong to the browser that started them: it mints a
// random owner token and sends it as X-Owner (or ?owner= on download links).
function ownerOf(req, url) {
  const o = String(req.headers['x-owner'] || url.searchParams.get('owner') || '').trim();
  return /^[\w-]{8,64}$/.test(o) ? o : null;
}

// Who is asking: the signed-in person and their workspace, or (without accounts) the owner token.
async function contextOf(req, url, allowKey = false) {
  if (!ACCOUNTS) { const owner = ownerOf(req, url); return owner ? { owner, workspaceId: 'local', role: 'owner', plan: null } : null; }
  // other software signs requests with an API key; people use the session cookie
  const bearer = String(req.headers.authorization || '').match(/^Bearer\s+(\S+)$/i);
  if (bearer) {
    if (!allowKey) return null;
    const k = await integrations.contextOfKey(bearer[1]);
    return k && (planOf(k.plan).features || {}).api ? k : null;
  }
  const token = auth.readCookie(req);
  const s = await auth.sessionOf(token);
  return s ? { ...s, token } : null;
}
const scopeOf = (ctx) => (ACCOUNTS ? { workspaceId: ctx.workspaceId } : { owner: ctx.owner });

// A browser on another site must not be able to act with the visitor's cookie.
function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try { return new URL(origin).host === req.headers.host; } catch { return false; }
}

const hits = new Map(); // ip -> { n, resetAt }
function overRate(ip) {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || h.resetAt < now) { if (hits.size > 20000) hits.clear(); hits.set(ip, { n: 1, resetAt: now + 60000 }); return false; }
  return ++h.n > REQUESTS_PER_MINUTE;
}

const PAGE = fs.readFileSync(path.join(__dirname, 'app.html'), 'utf8');
// The built React app (web/dist) is served at / when present; the single-file
// page stays at /legacy as a fallback. Hashed assets get long cache headers.
const DIST = process.env.WEB_DIST || path.resolve(__dirname, '..', 'web', 'dist');
const HAS_DIST = fs.existsSync(path.join(DIST, 'index.html'));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json', '.woff2': 'font/woff2', '.map': 'application/json' };
function serveStatic(res, rel) {
  const file = path.join(DIST, path.normalize(rel).replace(/^(\.\.[\/\\])+/, ''));
  if (!file.startsWith(DIST) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return false;
  const ext = path.extname(file).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': rel.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache', ...SECURITY_HEADERS });
  fs.createReadStream(file).pipe(res);
  return true;
}

// what the asker's plan includes; without accounts everything is on
const featuresOf = (ctx) => (ACCOUNTS ? planOf(ctx && ctx.plan).features || {} : ALL);
const needPlan = (feature, what) => Object.assign(new Error(`${what} is part of the ${planWith(feature)} plan - upgrade to use it`), { status: 402, upgrade: true });
const publicPlans = () => Object.entries(PLANS).map(([id, p]) => ({ id, name: p.name, verifiedPerMonth: p.verifiedPerMonth, concurrentSearches: p.concurrentSearches, maxCompaniesPerSearch: p.maxCompaniesPerSearch, features: p.features || {}, buyOnline: Object.values(billing.priceIds()).some((v) => v.plan === id) }));

async function account(ctx) {
  const plan = planOf(ctx.plan);
  return {
    user: { id: ctx.userId, email: ctx.email, name: ctx.name },
    workspace: { id: ctx.workspaceId, name: ctx.workspaceName, role: ctx.role, plan: ctx.plan, planName: plan.name },
    usage: { verifiedThisMonth: await records.usedThisMonth(ctx.workspaceId), limit: plan.verifiedPerMonth, concurrentSearches: plan.concurrentSearches, maxCompaniesPerSearch: plan.maxCompaniesPerSearch },
    features: featuresOf(ctx),
    workspaces: await auth.workspacesOf(ctx.userId),
    billing: billing.configured()
  };
}

// ---- sign-in, workspace, billing and admin routes (accounts mode only) ----
async function accountRoutes(req, res, url, send) {
  const p = url.pathname;
  const meta = { ip: ipOf(req), userAgent: req.headers['user-agent'] };
  const withCookie = (token) => ({ 'Set-Cookie': auth.cookieHeader(token, req) });

  if (p === '/billing/webhook' && req.method === 'POST') {
    const raw = (await readBody(req, 1024 * 1024)).toString('utf8');
    return send(200, { received: true, result: await billing.webhook(raw, req.headers['stripe-signature']) });
  }
  if (p.startsWith('/admin/')) {
    const given = String(req.headers['x-admin-token'] || '');
    if (!ADMIN_TOKEN || given.length !== ADMIN_TOKEN.length || !crypto.timingSafeEqual(Buffer.from(given), Buffer.from(ADMIN_TOKEN))) return send(403, { error: 'admin token required' });
    if (p === '/admin/stats') return send(200, { queue: await store.stats({}), gateway: gateway.stats(), cache: cache.stats, worker: worker ? { id: worker.id, active: worker.active() } : null, uptimeMin: Math.round((Date.now() - processStartedAt) / 60000) });
    if (p === '/admin/overview') return send(200, await admin.overview());
    if (p === '/admin/workspaces' && req.method === 'GET') return send(200, { workspaces: await admin.workspaces({ q: url.searchParams.get('q') || '' }), plans: Object.keys(PLANS) });
    const ap = p.match(/^\/admin\/workspaces\/([\w-]+)\/plan$/);
    if (ap && req.method === 'POST') return send(200, await admin.setPlan(ap[1], String((await readJson(req)).plan || '')));
    if (p === '/admin/removals' && req.method === 'GET') return send(200, { requests: await ops.removalRequests(url.searchParams.get('status') || 'open') });
    const rm = p.match(/^\/admin\/removals\/(\d+)$/);
    if (rm && req.method === 'POST') { const out = await ops.handleRemoval(rm[1], String((await readJson(req)).action || '')); await ops.audit(null, 'removal_request.' + out.status, { request: out.id }, meta.ip); return send(200, out); }
    if (p !== '/admin/erase') return send(404, { error: 'not found' });
    if (req.method !== 'POST') return send(405, { error: 'method not allowed' });
    const out = await ops.erasePerson(await readJson(req));
    await ops.audit(null, 'person.erased', { searchesChanged: out.searchesChanged }, meta.ip);
    return send(200, out);
  }

  if (p === '/auth/signup' && req.method === 'POST') {
    const b = await readJson(req);
    const s = await auth.signUp({ email: b.email, password: b.password, name: b.name, workspaceName: b.workspace, invite: b.invite || null }, meta);
    await ops.audit(s, b.invite ? 'user.joined' : 'user.signed_up', null, meta.ip);
    return send(201, { ok: true }, withCookie(s.token));
  }
  if (p === '/auth/login' && req.method === 'POST') {
    const b = await readJson(req);
    const s = await auth.signIn({ email: b.email, password: b.password }, meta);
    await ops.audit(s, 'user.signed_in', null, meta.ip);
    return send(200, { ok: true }, withCookie(s.token));
  }
  // Continue with Google: go to Google, come back with a code, sign in.
  if (p === '/auth/google' || p === '/auth/google/callback') {
    if (!google.configured()) return send(404, { error: 'Google sign-in is not set up on this server' });
    const redirectUri = `${baseUrlOf(req)}/auth/google/callback`;
    const secure = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https' ? '; Secure' : '';
    const back = (query, headers = {}) => { res.writeHead(302, { Location: `/${query}`, 'Cache-Control': 'no-store', ...headers }); res.end(); };
    if (p === '/auth/google') {
      // the state value ties the answer to this browser; the invitation rides along in the same cookie
      const state = google.newState();
      const invite = String(url.searchParams.get('invite') || '').replace(/[^\w-]/g, '').slice(0, 80);
      res.writeHead(302, { Location: google.authUrl(redirectUri, state), 'Cache-Control': 'no-store', 'Set-Cookie': `pf_oauth=${state}.${invite}; Path=/auth/google; HttpOnly; SameSite=Lax; Max-Age=600${secure}` });
      return res.end();
    }
    const clear = { 'Set-Cookie': `pf_oauth=; Path=/auth/google; HttpOnly; SameSite=Lax; Max-Age=0${secure}` };
    const [state, invite] = ((String(req.headers.cookie || '').match(/(?:^|;\s*)pf_oauth=([^;]+)/) || [])[1] || '').split('.');
    const given = url.searchParams.get('state') || '';
    if (!state || given.length !== state.length || !crypto.timingSafeEqual(Buffer.from(given), Buffer.from(state)) || !url.searchParams.get('code')) return back('?signin=failed', clear);
    try {
      const who = await google.profileFromCode(url.searchParams.get('code'), redirectUri);
      const s = await auth.signInVerified({ ...who, invite: invite || null }, meta);
      await ops.audit(s, 'user.signed_in', { with: 'google' }, meta.ip);
      return back('?signin=ok', { 'Set-Cookie': [clear['Set-Cookie'], auth.cookieHeader(s.token, req)] });
    } catch (err) {
      logger.warn(`Google sign-in failed: ${err.message}`);
      return back('?signin=failed', clear);
    }
  }
  if (p === '/auth/forgot' && req.method === 'POST') {
    // the same answer whether or not the address has an account
    const r = await auth.startReset((await readJson(req)).email, meta);
    if (r) { const sent = await mailer.passwordReset(r.email, `${baseUrlOf(req)}/?reset=${r.token}`); if (!sent) logger.warn('password reset asked for, but email is not set up (EMAIL_API_KEY, EMAIL_FROM) - no message was sent'); }
    return send(200, { ok: true, emailConfigured: mailer.configured() });
  }
  if (p === '/auth/reset' && req.method === 'POST') {
    const b = await readJson(req);
    const u = await auth.finishReset(b.token, b.password);
    await ops.audit({ userId: u.userId }, 'user.password_reset', null, meta.ip);
    return send(200, { ok: true });
  }
  if (p === '/auth/invite' && req.method === 'GET') {
    const inv = await auth.invitePreview(url.searchParams.get('token') || '');
    return inv ? send(200, inv) : send(404, { error: 'this invitation is no longer valid - ask for a new one' });
  }

  const ctx = await contextOf(req, url);
  if (p === '/auth/logout' && req.method === 'POST') { if (ctx) await auth.signOut(ctx.token); return send(200, { ok: true }, withCookie(null)); }
  if (!ctx) return send(401, { error: 'sign in first', signedOut: true });
  // from here on the database shows this workspace's rows only
  return db.asWorkspace(ctx.workspaceId, async () => {
  if (p === '/auth/me') return send(200, await account(ctx));

  if (p === '/auth/switch' && req.method === 'POST') { await auth.switchWorkspace(ctx.token, ctx.userId, String((await readJson(req)).workspace || '')); return send(200, { ok: true }); }
  if (p === '/auth/invite/accept' && req.method === 'POST') {
    const ws = await auth.acceptInvite(ctx, String((await readJson(req)).token || ''));
    await auth.switchWorkspace(ctx.token, ctx.userId, ws);
    await ops.audit({ ...ctx, workspaceId: ws }, 'user.joined', null, meta.ip);
    return send(200, { ok: true });
  }
  if (p === '/auth/password' && req.method === 'POST') {
    const b = await readJson(req);
    await auth.changePassword(ctx, b.current, b.next, ctx.token);
    await ops.audit(ctx, 'user.password_changed', null, meta.ip);
    return send(200, { ok: true });
  }

  if (p === '/workspace/members' && req.method === 'GET') return send(200, await auth.members(ctx.workspaceId));
  if (p === '/workspace/invites' && req.method === 'POST') {
    const b = await readJson(req);
    const inv = await auth.invite(ctx, { email: b.email, role: b.role || 'member' });
    await ops.audit(ctx, 'member.invited', { email: inv.email, role: inv.role }, meta.ip);
    const link = `${baseUrlOf(req)}/?invite=${inv.token}`;
    // the link is always returned too, so the inviter can pass it on when email is not set up or fails
    const emailed = await mailer.invitation(inv.email, { workspaceName: ctx.workspaceName, inviterName: ctx.name, role: inv.role, url: link });
    return send(201, { email: inv.email, role: inv.role, expiresInDays: inv.expiresInDays, link, emailed });
  }
  if (p === '/workspace/invites' && req.method === 'DELETE') { await auth.cancelInvite(ctx, url.searchParams.get('email') || ''); return send(200, { ok: true }); }
  const mm = p.match(/^\/workspace\/members\/([\w-]+)$/);
  if (mm && req.method === 'POST') { const role = String((await readJson(req)).role || ''); await auth.setRole(ctx, mm[1], role); await ops.audit(ctx, 'member.role_changed', { user: mm[1], role }, meta.ip); return send(200, { ok: true }); }
  if (mm && req.method === 'DELETE') { await auth.removeMember(ctx, mm[1]); await ops.audit(ctx, 'member.removed', { user: mm[1] }, meta.ip); return send(200, { ok: true }); }
  if (p === '/workspace/audit' && req.method === 'GET') {
    if (!auth.canManage(ctx.role)) return send(403, { error: 'only an owner or admin can see the activity log' });
    return send(200, { events: await ops.auditTrail(ctx.workspaceId) });
  }
  if (p === '/workspace' && req.method === 'DELETE') {
    if (ctx.role !== 'owner') return send(403, { error: 'only the owner can delete the workspace' });
    if (String((await readJson(req)).confirm || '') !== ctx.workspaceName) return send(400, { error: 'type the workspace name to confirm' });
    await ops.deleteWorkspace(ctx.workspaceId);
    return send(200, { ok: true }, withCookie(null));
  }

  if (p.startsWith('/workspace/api-keys') || p === '/workspace/webhook') {
    if (!auth.canManage(ctx.role)) return send(403, { error: 'only an owner or admin can manage API access' });
    const can = !!featuresOf(ctx).api;
    if (req.method === 'GET') return send(200, can ? { available: true, keys: await integrations.keys(ctx), webhook: await integrations.webhookOf(ctx) } : { available: false, plan: planWith('api'), keys: [], webhook: { url: '', secret: '' } });
    if (!can) throw needPlan('api', 'API access');
    if (p === '/workspace/webhook' && req.method === 'POST') { const w = await integrations.setWebhook(ctx, (await readJson(req)).url); await ops.audit(ctx, 'webhook.changed', { set: !!w.url }, meta.ip); return send(200, w); }
    if (p === '/workspace/api-keys' && req.method === 'POST') { const k = await integrations.createKey(ctx, (await readJson(req)).name); await ops.audit(ctx, 'api_key.created', { key: k.id }, meta.ip); return send(201, k); }
    const km = p.match(/^\/workspace\/api-keys\/([\w-]+)$/);
    if (km && req.method === 'DELETE') { await integrations.revokeKey(ctx, km[1]); await ops.audit(ctx, 'api_key.revoked', { key: km[1] }, meta.ip); return send(200, { ok: true }); }
    return send(405, { error: 'method not allowed' });
  }
  if (p === '/billing/checkout' && req.method === 'POST') {
    if (!auth.canManage(ctx.role)) return send(403, { error: 'only an owner or admin can change the plan' });
    const b = await readJson(req);
    return send(200, { url: await billing.checkoutUrl(ctx, { plan: String(b.plan || ''), period: b.period === 'yearly' ? 'yearly' : 'monthly', baseUrl: baseUrlOf(req) }) });
  }
  if (p === '/billing/portal' && req.method === 'POST') {
    if (!auth.canManage(ctx.role)) return send(403, { error: 'only an owner or admin can change the plan' });
    return send(200, { url: await billing.portalUrl(ctx, { baseUrl: baseUrlOf(req) }) });
  }
  return send(404, { error: 'not found' });
  });
}

// Holds an idle job for a short edit made by this server copy (remove / replace a person).
async function withIdleJob(id, ctx, fn) {
  const job = await store.lockIdle(id, API_ID, ACCOUNTS ? scopeOf(ctx) : null);
  if (!job) return null;
  const beat = setInterval(() => store.heartbeat(job, API_ID).catch(() => {}), 10000);
  try {
    return await fn(job);
  } finally {
    clearInterval(beat);
    try {
      await store.save(job, API_ID);
      await records.syncPeople(job); await records.recordUsage(job);
    } catch (err) { ops.reportError(err, { where: 'save after edit', job: id }); }
    await store.release(job, API_ID);
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const send = (s, b, h) => sendJson(res, s, b, h);

  if (url.pathname === '/healthz') return send(200, { ok: true, uptimeMin: Math.round((Date.now() - processStartedAt) / 60000) });
  if (url.pathname === '/readyz') {
    if (!ready) return send(503, { ok: false, reason: 'starting' });
    if (!ACCOUNTS) return send(200, { ok: true, store: 'memory' });
    try { await db.ping(); return send(200, { ok: true, store: 'postgres' }); } catch { return send(503, { ok: false, reason: 'database unreachable' }); }
  }
  if (url.pathname === '/legacy' || (url.pathname === '/' && !HAS_DIST)) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', ...SECURITY_HEADERS });
    return res.end(PAGE);
  }
  if (HAS_DIST && req.method === 'GET' && (url.pathname === '/' || url.pathname.startsWith('/assets/'))) {
    if (serveStatic(res, url.pathname === '/' ? '/index.html' : url.pathname)) return;
  }

  try {
    if (!ready) return send(503, { error: 'the server is starting - try again in a moment' });
    if (overRate(ipOf(req))) return send(429, { error: 'too many requests - slow down' });
    if (req.method !== 'GET' && req.method !== 'HEAD' && url.pathname !== '/billing/webhook' && !sameOrigin(req)) return send(403, { error: 'request from another site refused' });

    // what this server offers, read by the web app before anything else
    if (url.pathname === '/config') return send(200, { accounts: ACCOUNTS, billing: ACCOUNTS && billing.configured(), email: ACCOUNTS && mailer.configured(), google: ACCOUNTS && google.configured(), plans: publicPlans() });
    if (url.pathname === '/plans') return send(200, { plans: publicPlans() });
    // Anyone can ask for their data to be removed; the request waits for the operator.
    if (url.pathname === '/privacy/removal' && req.method === 'POST') {
      if (!ACCOUNTS) return send(503, { error: 'removal requests are not set up on this server' });
      if (!(await auth.allow(`removal:${ipOf(req)}`, 5, 3600))) return send(429, { error: 'too many requests from this network - try again later' });
      return send(202, await ops.requestRemoval(await readJson(req), ipOf(req)));
    }
    if (/^\/(auth|workspace|billing|admin)(\/|$)/.test(url.pathname)) {
      if (!ACCOUNTS) return send(404, { error: 'accounts are not enabled on this server (no database configured)' });
      return await accountRoutes(req, res, url, send);
    }

    if (url.pathname === '/presets') return send(200, { sourceReady: !!PEOPLE_SOURCE, searchProviders: SEARCH_PROVIDERS.map((p) => p.name), apify: APIFY.configured, llm: LLM.configured ? LLM.model : null, ai: AI.configured, presets: presets() });

    const ctx = await contextOf(req, url, true);
    if (ACCOUNTS && !ctx) return send(401, { error: 'sign in first', signedOut: true });
    // with accounts, the database shows this workspace's rows only for the rest of the request
    const scoped = (fn) => (ACCOUNTS ? db.asWorkspace(ctx.workspaceId, fn) : fn());
    return await scoped(async () => {

    // Plain-language brief -> structured ICP, shown back before anything runs.
    if (url.pathname === '/brief' && req.method === 'POST') {
      let text = '';
      try { text = String(JSON.parse((await readBody(req, MAX_JSON_BYTES)).toString('utf8') || '{}').text || ''); } catch { return send(400, { error: 'send the description as JSON: {"text": "..."}' }); }
      if (!text.trim()) return send(400, { error: 'describe your customer first' });
      return send(200, await brief.understand(text, { ai: AI.configured ? AI : null, llm: LLM.configured ? LLM : null }));
    }

    // Saved customer profiles (accounts only).
    const pm = url.pathname.match(/^\/profiles(?:\/([\w-]+))?$/);
    if (pm) {
      if (!ACCOUNTS) return send(200, { profiles: [], available: false });
      const can = !!featuresOf(ctx).savedProfiles;
      if (req.method === 'GET' && !pm[1]) return send(200, { profiles: can ? await profiles.list(ctx) : [], available: can, plan: planWith('savedProfiles') });
      if (!can) throw needPlan('savedProfiles', 'Saving customer profiles');
      if (req.method === 'POST' && !pm[1]) { const saved = await profiles.save(ctx, await readJson(req)); await ops.audit(ctx, 'profile.saved', { name: saved.name }, ipOf(req)); return send(201, saved); }
      if (req.method === 'DELETE' && pm[1]) { await profiles.remove(ctx, pm[1]); return send(200, { ok: true }); }
      return send(405, { error: 'method not allowed' });
    }

    // The workspace's do-not-contact list (accounts only).
    if (url.pathname === '/exclusions') {
      if (!ACCOUNTS) return send(200, { people: 0, companies: 0, latest: [], available: false });
      if (req.method === 'GET') return send(200, { ...(await exclusions.summary(ctx)), available: true });
      if (req.method === 'POST') { const out = await exclusions.add(ctx, (await readJson(req)).text); await ops.audit(ctx, 'exclusions.added', { added: out.added }, ipOf(req)); return send(200, out); }
      if (req.method === 'DELETE') { if (!auth.canManage(ctx.role)) return send(403, { error: 'only an owner or admin can clear the list' }); const n = await exclusions.clear(ctx); await ops.audit(ctx, 'exclusions.cleared', { removed: n }, ipOf(req)); return send(200, { removed: n }); }
      return send(405, { error: 'method not allowed' });
    }

    // Client projects: folders for searches (accounts only).
    const cm = url.pathname.match(/^\/clients(?:\/([\w-]+))?$/);
    if (cm) {
      if (!ACCOUNTS) return send(200, { clients: [], available: false });
      const can = !!featuresOf(ctx).clients;
      if (req.method === 'GET' && !cm[1]) return send(200, { clients: can ? await integrations.clients(ctx) : [], available: can, plan: planWith('clients') });
      if (!can) throw needPlan('clients', 'Client projects');
      if (req.method === 'POST' && !cm[1]) return send(201, await integrations.addClient(ctx, (await readJson(req)).name));
      if (req.method === 'DELETE' && cm[1]) { await integrations.removeClient(ctx, cm[1]); return send(200, { ok: true }); }
      return send(405, { error: 'method not allowed' });
    }

    if (url.pathname === '/jobs' && req.method === 'GET') {
      if (!ctx) return send(200, { running: null, busy: { running: false, mine: false, queued: 0 }, jobs: [] });
      const mine = await store.list(scopeOf(ctx));
      const st = await store.stats(scopeOf(ctx));
      const out = [];
      for (const j of mine) out.push(publicJob(j, j.taskStatus === 'queued' ? await store.ahead(j) : null));
      const runningMine = mine.find((j) => j.taskStatus === 'running' && j.task);
      return send(200, { running: runningMine ? runningMine.id : null, busy: { running: st.running > 0, mine: st.mineRunning > 0, queued: st.queued }, jobs: out });
    }

    if (url.pathname === '/jobs' && req.method === 'POST') {
      if (!ctx) return send(400, { error: 'missing owner token - reload the page' });
      const body = await readBody(req);
      if (!body.length) return send(400, { error: 'empty upload - choose the companies file' });
      const plan = ACCOUNTS ? planOf(ctx.plan) : null;
      if (plan && plan.verifiedPerMonth != null) {
        const used = await records.usedThisMonth(ctx.workspaceId);
        if (used >= plan.verifiedPerMonth) return send(402, { error: `this month's limit of ${plan.verifiedPerMonth} verified people on the ${plan.name} plan is used up - upgrade to continue`, limitReached: true });
      }
      const waiting = (await store.list(scopeOf(ctx))).filter((j) => j.taskStatus === 'queued').length;
      if (waiting >= MAX_QUEUED) return send(429, { error: `you already have ${MAX_QUEUED} searches waiting - let some finish first` });
      const slug = url.searchParams.get('preset') || '';
      const preset = presetBySlug(slug);
      if (slug && !preset) return send(400, { error: `unknown project preset "${slug}" - reload the page and choose it again` });
      const filename = url.searchParams.get('filename') || 'companies.csv';
      // Geography / titles / count may be edited for one run; activity settings
      // and the label always come from the project.
      const ov = (k) => url.searchParams.get(k);
      const edited = !!(ov('geography') || ov('icp') || ov('count'));
      const who = { owner: ctx.owner || null, workspaceId: ctx.workspaceId, createdBy: ctx.userId || null, maxCompanies: plan ? plan.maxCompaniesPerSearch : null, features: ACCOUNTS ? featuresOf(ctx) : null, skipKnown: ACCOUNTS && url.searchParams.get('fresh') !== '0' };
      const { job, task } = engine.createJob(preset ? {
        ...who,
        fileBuffer: body,
        filename,
        project: { ...preset, edited },
        geography: ov('geography') || preset.geography,
        icp: ov('icp') || preset.icp,
        size: ov('size') || preset.companySize || '',
        exclude: ov('exclude') || preset.exclude || '',
        peoplePerCompany: ov('count') || String(preset.peoplePerCompany),
        label: url.searchParams.get('label') || `${preset.name} - ${filename}`,
        resolve: url.searchParams.get('resolve') || undefined,
        activityCheck: preset.activityCheck,
        activityScheme: preset.activityScheme,
        activityMaxItems: preset.activityMaxItems,
        activityAutoFill: preset.activityAutoFill,
        auto: url.searchParams.get('auto') !== '0' && preset.auto,
        candidatePool: ov('pool') || preset.candidatePool,
        autoRounds: preset.autoRounds
      } : {
        ...who,
        fileBuffer: body,
        filename,
        geography: url.searchParams.get('geography') || '',
        icp: url.searchParams.get('icp') || '',
        size: url.searchParams.get('size') || '',
        exclude: url.searchParams.get('exclude') || '',
        peoplePerCompany: url.searchParams.get('count') || '4',
        label: url.searchParams.get('label') || '',
        resolve: url.searchParams.get('resolve') || (url.searchParams.get('enrich') === '0' ? 'none' : undefined),
        activityCheck: url.searchParams.get('activity') === '1',
        activityScheme: url.searchParams.get('scheme') || 'standard',
        activityMaxItems: url.searchParams.get('items') || null,
        auto: url.searchParams.get('auto') === '1',
        candidatePool: url.searchParams.get('pool') || 7,
        autoRounds: url.searchParams.get('rounds') || 2
      });
      if (ACCOUNTS && url.searchParams.get('client')) {
        if (!featuresOf(ctx).clients) throw needPlan('clients', 'Client projects');
        const cl = await integrations.clientOf(ctx, url.searchParams.get('client'));
        if (!cl) return send(400, { error: 'no such client project' });
        job.client = { id: cl.id, name: cl.name };
      }
      await store.create(job, body, task);
      await ops.audit(ctx, 'search.started', { search: job.id, label: job.label }, ipOf(req));
      if (worker) worker.poke();
      return send(202, { status: 'queued', job: publicJob(job, await store.ahead(job)) });
    }

    const m = url.pathname.match(/^\/jobs\/([a-f0-9]+)(?:\/(stop|download|rows|activity|auto|client))?(?:\/(\d+))?$/);
    if (!m) return send(404, { error: 'not found', routes: ['/', '/healthz', '/readyz', '/config', '/presets', 'GET|POST /jobs', '/jobs/:id', '/jobs/:id/rows', 'POST /jobs/:id/stop', '/jobs/:id/download?format=csv|xlsx|tsv', 'DELETE /jobs/:id/rows/:index[?replace=0]', 'GET|POST|DELETE /jobs/:id/activity'] });
    if (!ctx) return send(404, { error: 'unknown or expired job' });
    const job = await store.open(m[1], ACCOUNTS ? scopeOf(ctx) : null);
    if (!job) return send(404, { error: ACCOUNTS ? 'no such search in this workspace' : 'unknown or expired job (results are kept only while the server runs)' });
    if (!ACCOUNTS && job.owner !== ctx.owner) return send(403, { error: 'this job belongs to another user' });
    const working = !!job.taskStatus;

    if (!m[2]) return send(200, publicJob(job, await store.ahead(job)));
    if (m[2] === 'client' && req.method === 'POST') {
      // move a search into a client project, or out of every one ({"client": null})
      if (!ACCOUNTS || !featuresOf(ctx).clients) throw needPlan('clients', 'Client projects');
      if (working) return send(409, { error: 'wait for the search to finish' });
      const want = (await readJson(req)).client;
      const cl = want ? await integrations.clientOf(ctx, want) : null;
      if (want && !cl) return send(400, { error: 'no such client project' });
      const r = await db.query("update searches set state = case when $3::jsonb is null then state - 'client' else jsonb_set(state, '{client}', $3::jsonb) end where id = $1 and workspace_id = $2", [job.id, ctx.workspaceId, cl ? JSON.stringify({ id: cl.id, name: cl.name }) : null]);
      return send(r.rowCount ? 200 : 404, { client: cl ? { id: cl.id, name: cl.name } : null });
    }
    if (m[2] === 'stop' && req.method === 'POST') {
      const r = await store.requestStop(job.id);
      if (r === 'dequeued') {
        const j = (await store.open(job.id)) || job;
        // waiting for its first run: nothing was done; waiting for a later step: the results stay as they were
        if (j.status === 'queued' || j.status === 'running') j.status = 'stopped';
        if (j.status === 'automating') j.status = 'done';
        if (j.activity && j.activity.status === 'running') { j.activity.status = 'stopped'; j.activity.finishedAt = new Date().toISOString(); }
        j.finishedAt = new Date().toISOString(); j.stopRequested = false;
        await store.save(j);
        return send(202, { status: j.status });
      }
      return send(202, { status: r === 'stopping' ? 'stopping' : job.status });
    }
    if (m[2] === 'auto' && req.method === 'POST') {
      // One more round (further priorities) for one short company (?company=key) or all short ones.
      if (!job.params.auto || !job.auto) return send(400, { error: 'this job did not run the single-click automation' });
      if (working) return send(409, { error: 'wait for the job to finish' });
      if (!APIFY.configured) return send(400, { error: `activity-check tokens missing on the server: ${APIFY.missing.join(', ')}` });
      const only = url.searchParams.get('company') || null;
      const shortKeys = Object.entries(job.auto.companies).filter(([k, c]) => c.state === 'short' && (!only || k === only)).map(([k]) => k);
      if (!shortKeys.length) return send(200, { status: 'nothing to do', message: 'no short companies' });
      const next = job.auto.round + 1;
      if (!(await store.enqueue(job, { type: 'auto', round: next, only }))) return send(409, { error: 'wait for the job to finish' });
      if (worker) worker.poke();
      return send(202, { status: 'started', round: next, companies: shortKeys.length });
    }
    if (m[2] === 'activity') {
      if (req.method === 'POST') {
        // Any job may be checked once the activity service is configured; the
        // project's flag only picks the scheme and whether auto-fill runs.
        if (!featuresOf(ctx).activityCheck) throw needPlan('activityCheck', 'The LinkedIn activity check');
        if (!APIFY.configured) return send(400, { error: `activity-check tokens missing on the server: ${APIFY.missing.join(', ')}` });
        if (working) return send(409, { error: 'wait for the job to finish' });
        // Incremental by default: only people without a label (new after a
        // Replace, or added later) are checked; ?all=1 rechecks everyone.
        const all = url.searchParams.get('all') === '1';
        const { everyone, people } = engine.activityPeople(job, all);
        if (!everyone.length) return send(400, { error: 'no people with a LinkedIn URL in this job' });
        if (!people.length) return send(200, { status: 'nothing to do', total: 0, message: 'everyone already has a label - use "Recheck all" to redo them' });
        if (!(await store.enqueue(job, { type: 'activity', all }))) return send(409, { error: 'an activity check is already running' });
        if (worker) worker.poke();
        return send(202, { status: 'started', total: people.length, incremental: !all });
      }
      if (req.method === 'DELETE') { await store.requestStop(job.id); return send(202, { status: 'stopping' }); }
      const rows = job.rows.map((r, idx) => ({ r, idx })).filter(({ r }) => r.companyStatus === 'Found' && r.profileUrl).map(({ r, idx }) => ({ idx, pending: !!r.activityPending, company: r.company, name: r.name, title: r.title, profileUrl: r.profileUrl, activity: r.activity || '', reason: r.activityReason || '', proof: r.activityProof || '', date: r.activityDate || '', connections: r.connections ?? '', followers: r.followers ?? '', counts: r.activityCounts || null }));
      // waiting for a worker counts as running, so the page shows progress at once
      const act = job.activity ? publicJob(job).activity : null;
      const pending = job.taskStatus && job.task && job.task.type === 'activity' && (!act || act.status !== 'running');
      return send(200, { activity: pending ? { status: 'running', progress: (act && act.progress) || { total: rows.length, done: 0, high: 0, medium: 0, low: 0, unknown: 0, failed: 0 }, error: null, startedAt: new Date().toISOString(), finishedAt: null } : act, rows });
    }

    if (m[2] === 'rows' && m[3] != null && req.method === 'DELETE') {
      // Remove one person and fetch the next match for that company, skipping
      // everyone already listed or removed. Same lookup mode as the job.
      if (working) return send(409, { error: 'wait for the job to finish' });
      const idx = parseInt(m[3], 10);
      const row = job.rows[idx];
      if (!row || row.companyStatus !== 'Found' || !row.name) return send(404, { error: 'no such person row' });
      if (url.searchParams.get('name') && url.searchParams.get('name') !== row.name) return send(409, { error: 'the list changed - refresh and try again' });
      keepAlive(true);
      try {
        const out = await withIdleJob(job.id, ctx, async (held) => {
          const r = held.rows[idx];
          if (!r || r.name !== row.name) return { status: 409, body: { error: 'the list changed - refresh and try again' } };
          try {
            const done = await engine.removeAndReplace(held, idx, { replace: url.searchParams.get('replace') !== '0', awaitActivity: true });
            return { status: 200, body: { removed: true, replacement: done.replacement, message: done.message } };
          } catch (err) {
            return { status: 200, body: { removed: true, replacement: null, message: `${row.name} removed; replacement search failed: ${err.message}` } };
          }
        });
        if (!out) return send(409, { error: 'another change is in progress - try again in a moment' });
        await ops.audit(ctx, 'person.removed', { search: job.id }, ipOf(req));
        return send(out.status, out.body);
      } finally {
        if (!worker || !worker.active()) keepAlive(false);
      }
    }
    if (m[2] === 'rows') {
      const from = Math.max(0, parseInt(url.searchParams.get('from') || '0', 10) || 0);
      return send(200, { total: job.rows.length, from, rows: job.rows.slice(from, from + 500).map((r) => { stampRow(r); if (r.usage) r.cost = costs.costOf(r.usage, COST_RATES).total; return r; }) });
    }
    if (m[2] === 'download') {
      const f = url.searchParams.get('format');
      const format = f === 'xlsx' ? 'xlsx' : f === 'tsv' ? 'tsv' : 'csv';
      if (format === 'tsv' && url.searchParams.get('inline') === '1') { // for the Copy button: plain text, no download
        const { buffer } = exportRows(job.rows, 'tsv');
        res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Content-Length': buffer.length, 'Cache-Control': 'no-store' });
        return res.end(buffer);
      }
      if (!featuresOf(ctx).export) throw needPlan('export', 'Excel and CSV download');
      const { buffer, contentType, extension } = exportRows(job.rows, format);
      const base = (job.label || 'prospects').replace(/[^\w.-]+/g, '_').replace(/\.(csv|xlsx|xls)$/i, '');
      await ops.audit(ctx, 'search.exported', { search: job.id, format, rows: job.rows.length }, ipOf(req));
      res.writeHead(200, {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="${base}-prospects.${extension}"`,
        'Content-Length': buffer.length,
        'Cache-Control': 'no-store'
      });
      return res.end(buffer);
    }
    return send(405, { error: 'method not allowed' });
    });
  } catch (err) {
    const status = err.status && err.status >= 400 && err.status < 600 ? err.status : 400;
    if (status >= 500 || !err.status) logger.error(`${req.method} ${url.pathname} failed: ${err.message}`);
    if (status >= 500) ops.reportError(err, { where: `${req.method} ${url.pathname}` });
    if (!res.headersSent) send(status, { error: err.message, ...(err.upgrade ? { upgrade: true } : {}) });
  }
});

async function start() {
  if (ACCOUNTS) {
    await db.migrate();
    store = new PgStore({ secrets: engine.secrets, summarize: engine.summarize });
    ops.startMaintenance();
  } else {
    store = new MemoryStore();
  }
  gateway.install();
  if (ACCOUNTS && !(await db.rlsInEffect())) logger.warn('The database user is a superuser (or has BYPASSRLS): row-level security is NOT in effect. Use a normal database user.');
  if (EMBEDDED_WORKER) worker = startWorker({ store, concurrency: ACCOUNTS ? undefined : 1, onBusy: () => keepAlive(true), onIdle: () => keepAlive(false), onError: (err, c) => ops.reportError(err, { where: 'worker', ...c }) });
  ready = true;
  server.listen(PORT, () => {
    logger.info(`Frontend: ${HAS_DIST ? 'built app from ' + DIST : 'single-file page (web/dist not built)'}`);
    logger.info(`Prospecting app on :${PORT} (${presets().length} presets from ${engine.PROJECTS_DIR}; web search: ${SEARCH_PROVIDERS.map((p) => p.name).join(', ') || 'none configured'}; activity check: ${APIFY.configured ? 'configured' : 'missing ' + APIFY.missing.join(', ')}; designation expansion: ${LLM.configured ? LLM.model : 'off (GROQ_API_KEY not set)'})`);
    logger.info(ACCOUNTS ? `Storage: Postgres, sign-in required; ${EMBEDDED_WORKER ? 'searches run inside this process' : 'searches run on separate workers'}; payments ${billing.configured() ? 'configured' : 'not configured'}` : 'Storage: memory only (DATABASE_URL not set) - no accounts, results are lost on restart');
    logger.info(AI.configured ? `AI model: ${AI.model} (effort ${AI.effort}) - reads unclear designations and customer descriptions` : 'AI model: off (ANTHROPIC_API_KEY not set) - designations and descriptions are read by rules only');
    if (!PEOPLE_SOURCE) logger.warn('The people data source key is not set - runs will fail until it is');
  });
}
start().catch((err) => { logger.error(`could not start: ${err.message}`); process.exit(1); });

async function shutdown(signal) {
  logger.info(`Received ${signal}, shutting down...`);
  server.close();
  if (worker) await worker.stop();
  if (ACCOUNTS) await db.close().catch(() => {});
  process.exit(0);
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('unhandledRejection', (err) => ops.reportError(err instanceof Error ? err : new Error(String(err)), { where: 'unhandledRejection' }));
