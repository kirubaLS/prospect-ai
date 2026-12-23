// For the customer's own software: client projects, API keys and the
// "search finished" message (webhook and email).
const crypto = require('crypto');
const dns = require('dns').promises;
const net = require('net');
const db = require('./db');
const logger = require('./logger');
const mailer = require('./mailer');
const verify = require('./verify');

const fail = (status, message) => Object.assign(new Error(message), { status });
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const newId = (prefix) => `${prefix}_${crypto.randomBytes(9).toString('base64url')}`;
const KEY_PREFIX = 'pf_live_';

// ---- client projects ----
async function clients(ctx) { return (await db.query('select id, name, created_at from clients where workspace_id = $1 order by name', [ctx.workspaceId])).rows; }
async function addClient(ctx, name) {
  name = String(name || '').trim().slice(0, 80);
  if (!name) throw fail(400, 'give the client project a name');
  if ((await db.one('select count(*)::int as n from clients where workspace_id = $1', [ctx.workspaceId])).n >= 200) throw fail(400, 'a workspace can keep 200 client projects');
  try { return await db.one('insert into clients (id, workspace_id, name) values ($1, $2, $3) returning id, name, created_at', [newId('cl'), ctx.workspaceId, name]); } catch (err) { if (err.code === '23505') throw fail(409, 'a client project with this name already exists'); throw err; }
}
async function clientOf(ctx, id) { return id ? db.one('select id, name from clients where workspace_id = $1 and id = $2', [ctx.workspaceId, String(id)]) : null; }
// Deleting a client project keeps its searches; they just lose the label.
async function removeClient(ctx, id) {
  const r = await db.query('delete from clients where workspace_id = $1 and id = $2', [ctx.workspaceId, String(id)]);
  if (!r.rowCount) throw fail(404, 'no such client project');
  await db.query("update searches set state = state - 'client' where workspace_id = $1 and state->'client'->>'id' = $2", [ctx.workspaceId, String(id)]);
}

// ---- API keys ----
// The full key is returned once, here, and never again.
async function createKey(ctx, name) {
  name = String(name || '').trim().slice(0, 80) || 'API key';
  if ((await db.one('select count(*)::int as n from api_keys where workspace_id = $1 and revoked_at is null', [ctx.workspaceId])).n >= 10) throw fail(400, 'a workspace can have 10 active keys - revoke one first');
  const key = KEY_PREFIX + crypto.randomBytes(30).toString('base64url');
  const row = await db.one('insert into api_keys (id, workspace_id, name, key_hash, hint, created_by) values ($1, $2, $3, $4, $5, $6) returning id, name, hint, created_at', [newId('key'), ctx.workspaceId, name, sha(key), `${key.slice(0, 12)}…${key.slice(-4)}`, ctx.userId || null]);
  return { ...row, key };
}
async function keys(ctx) { return (await db.query('select id, name, hint, created_at, last_used_at from api_keys where workspace_id = $1 and revoked_at is null order by created_at', [ctx.workspaceId])).rows; }
async function revokeKey(ctx, id) {
  const r = await db.query('update api_keys set revoked_at = now() where workspace_id = $1 and id = $2 and revoked_at is null', [ctx.workspaceId, String(id)]);
  if (!r.rowCount) throw fail(404, 'no such key');
}
// -> the workspace a key acts for (as a member), or null.
async function contextOfKey(key) {
  if (!key || !key.startsWith(KEY_PREFIX) || key.length > 200) return null;
  const r = await db.one(`update api_keys k set last_used_at = now() from workspaces w where k.key_hash = $1 and k.revoked_at is null and w.id = k.workspace_id
    returning k.id as key_id, k.workspace_id, k.created_by, w.name as workspace_name, w.plan`, [sha(key)]);
  return r ? { apiKey: r.key_id, userId: r.created_by, workspaceId: r.workspace_id, workspaceName: r.workspace_name, plan: r.plan, role: 'member', email: null, name: 'API key' } : null;
}

// ---- webhook ----
const privateV4 = (ip) => { const [a, b] = ip.split('.').map(Number); return a === 10 || a === 127 || a === 0 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254) || (a === 100 && b >= 64 && b <= 127) || a >= 224; };
const privateIp = (ip) => (net.isIPv4(ip) ? privateV4(ip) : (() => { const x = ip.toLowerCase(); if (x.startsWith('::ffff:')) { const v4 = x.slice(7); return net.isIPv4(v4) ? privateV4(v4) : true; } return x === '::1' || x === '::' || x.startsWith('fc') || x.startsWith('fd') || x.startsWith('fe8') || x.startsWith('fe9') || x.startsWith('fea') || x.startsWith('feb'); })());
// The address must be public https: the server will call it, so it must not be able to reach our own network.
async function checkWebhookUrl(url, { lookup = (h) => dns.lookup(h, { all: true }) } = {}) {
  let u;
  try { u = new URL(String(url)); } catch { throw fail(400, 'enter a full web address, like https://example.com/hook'); }
  if (u.protocol !== 'https:') throw fail(400, 'the address must start with https://');
  if (u.username || u.password) throw fail(400, 'the address must not contain a user name or password');
  const host = u.hostname.replace(/^\[|\]$/g, '');
  const addrs = net.isIP(host) ? [{ address: host }] : await lookup(host).catch(() => []);
  if (!addrs.length) throw fail(400, 'this address could not be found');
  if (addrs.some((a) => privateIp(a.address))) throw fail(400, 'this address points to a private network - use a public one');
  return u.toString();
}
async function webhookOf(ctx) { const r = await db.one('select webhook_url, webhook_secret from workspaces where id = $1', [ctx.workspaceId]); return { url: (r && r.webhook_url) || '', secret: (r && r.webhook_secret) || '' }; }
async function setWebhook(ctx, url, opts) {
  if (!String(url || '').trim()) { await db.query('update workspaces set webhook_url = null where id = $1', [ctx.workspaceId]); return webhookOf(ctx); }
  const clean = await checkWebhookUrl(url, opts);
  await db.query('update workspaces set webhook_url = $2, webhook_secret = coalesce(webhook_secret, $3) where id = $1', [ctx.workspaceId, clean, 'whsec_' + crypto.randomBytes(24).toString('base64url')]);
  return webhookOf(ctx);
}
const sign = (body, secret, t = Math.floor(Date.now() / 1000)) => `t=${t},v1=${crypto.createHmac('sha256', secret).update(`${t}.${body}`).digest('hex')}`;

function summary(job) {
  const people = job.rows.filter((r) => verify.isPerson(r));
  return { id: job.id, label: job.label, status: job.status, client: job.client || null, companies: (job.progress && job.progress.total) || 0, people: people.length, verified: people.filter((r) => r.verification === 'Verified').length, startedAt: job.startedAt, finishedAt: job.finishedAt };
}

// Called by the worker when a search run has finished. Never throws: a failed message must not fail the search.
async function searchFinished(job, { baseUrl = process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || '', fetchImpl = fetch, lookup } = {}) {
  const out = { webhook: null, email: null };
  if (!db.enabled()) return out;
  try {
    const ws = await db.one('select webhook_url, webhook_secret from workspaces where id = $1', [job.workspaceId]);
    if (ws && ws.webhook_url) {
      // the address is checked again at send time: what a name points to can change after it was saved
      await checkWebhookUrl(ws.webhook_url, { lookup });
      const body = JSON.stringify({ event: 'search.finished', search: summary(job), sentAt: new Date().toISOString() });
      const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 10000);
      try { const res = await fetchImpl(ws.webhook_url, { method: 'POST', redirect: 'manual', signal: ctl.signal, headers: { 'Content-Type': 'application/json', 'User-Agent': 'ProspectFinder-Webhook/1', 'X-PF-Signature': sign(body, ws.webhook_secret) }, body }); out.webhook = res.status; } finally { clearTimeout(timer); }
    }
  } catch (err) { out.webhook = `failed: ${err.message}`; logger.warn(`Job ${job.id}: webhook not delivered: ${err.message}`); }
  try {
    // an email only for searches long enough that the person has likely left the page
    const took = job.startedAt && job.finishedAt ? Date.parse(job.finishedAt) - Date.parse(job.startedAt) : 0;
    if (job.createdBy && mailer.configured() && took >= 60000 && ['done', 'failed'].includes(job.status)) {
      const u = await db.one('select email from users where id = $1', [job.createdBy]);
      const s = summary(job);
      if (u) out.email = await mailer.send({ to: u.email, subject: job.status === 'done' ? `Your search is ready: ${s.people} people found` : 'Your search stopped with an error', text: job.status === 'done' ? `"${s.label}" has finished.\n\n${s.people} people found in ${s.companies} companies; ${s.verified} verified.` : `"${s.label}" stopped: ${job.error || 'unknown error'}.`, button: baseUrl ? { label: 'Open the results', url: `${baseUrl}/` } : null });
    }
  } catch (err) { logger.warn(`Job ${job.id}: finish email not sent: ${err.message}`); }
  return out;
}

module.exports = { clients, addClient, clientOf, removeClient, createKey, keys, revokeKey, contextOfKey, checkWebhookUrl, webhookOf, setWebhook, sign, searchFinished, summary, KEY_PREFIX };
