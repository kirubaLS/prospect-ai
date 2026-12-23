// Plans and payment. The app talks to this module only; the payment provider
// sits behind it. One adapter is included (Stripe-style hosted checkout and
// signed webhooks, called over plain HTTPS). Prices live at the provider:
// set its price ids in STRIPE_PRICE_STARTER / _GROWTH (and optional *_YEARLY).
//
// NOT TESTED AGAINST A LIVE PROVIDER: only the signature check and the
// plan-change handling are covered by tests. Run a test-mode payment before launch.
const crypto = require('crypto');
const db = require('./db');
const logger = require('./logger');
const { PLANS } = require('./plans');

const KEY = () => process.env.STRIPE_SECRET_KEY || '';
const WEBHOOK_SECRET = () => process.env.STRIPE_WEBHOOK_SECRET || '';
const API = 'https://api.stripe.com/v1';
const fail = (status, message) => Object.assign(new Error(message), { status });

const priceIds = (env = process.env) => {
  const out = {};
  for (const plan of Object.keys(PLANS)) for (const period of ['monthly', 'yearly']) {
    const id = env[`STRIPE_PRICE_${plan.toUpperCase()}${period === 'yearly' ? '_YEARLY' : ''}`];
    if (id) out[id] = { plan, period };
  }
  return out;
};
const configured = () => !!KEY() && Object.keys(priceIds()).length > 0;

const form = (obj) => new URLSearchParams(Object.entries(obj).filter(([, v]) => v != null)).toString();
async function call(path, body, { fetchImpl = fetch } = {}) {
  const res = await fetchImpl(`${API}${path}`, { method: 'POST', headers: { Authorization: `Bearer ${KEY()}`, 'Content-Type': 'application/x-www-form-urlencoded' }, body: form(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw fail(502, `the payment provider refused the request: ${(data.error && data.error.message) || res.status}`);
  return data;
}

// A hosted payment page for the plan; returns its URL. The plan changes only
// when the provider's signed webhook arrives, never from the browser's return.
async function checkoutUrl(ctx, { plan, period = 'monthly', baseUrl }, opts = {}) {
  if (!configured()) throw fail(503, 'payments are not set up on this server yet');
  const price = Object.entries(priceIds()).find(([, v]) => v.plan === plan && v.period === period);
  if (!price) throw fail(400, 'this plan cannot be bought online - contact us');
  const ws = await db.one('select billing_customer_id from workspaces where id = $1', [ctx.workspaceId]);
  const s = await call('/checkout/sessions', {
    mode: 'subscription', 'line_items[0][price]': price[0], 'line_items[0][quantity]': '1',
    success_url: `${baseUrl}/?billing=done`, cancel_url: `${baseUrl}/?billing=cancelled`,
    client_reference_id: ctx.workspaceId, 'subscription_data[metadata][workspace_id]': ctx.workspaceId,
    ...(ws && ws.billing_customer_id ? { customer: ws.billing_customer_id } : { customer_email: ctx.email })
  }, opts);
  return s.url;
}
// The provider's page where the customer changes card, plan or cancels.
async function portalUrl(ctx, { baseUrl }, opts = {}) {
  if (!configured()) throw fail(503, 'payments are not set up on this server yet');
  const ws = await db.one('select billing_customer_id from workspaces where id = $1', [ctx.workspaceId]);
  if (!ws || !ws.billing_customer_id) throw fail(400, 'this workspace has no paid plan yet');
  return (await call('/billing_portal/sessions', { customer: ws.billing_customer_id, return_url: `${baseUrl}/` }, opts)).url;
}

// Header form: "t=<unix seconds>,v1=<hex hmac of `${t}.${rawBody}`>". Old or altered messages are refused.
function verifySignature(rawBody, header, secret, { now = Date.now(), toleranceSeconds = 300 } = {}) {
  if (!secret || !header) return false;
  const parts = Object.fromEntries(String(header).split(',').map((p) => p.trim().split('=')).filter((p) => p.length === 2).map(([k, v]) => [k, v]));
  const sigs = String(header).split(',').map((p) => p.trim()).filter((p) => p.startsWith('v1=')).map((p) => p.slice(3));
  const t = parseInt(parts.t, 10);
  if (!t || !sigs.length || Math.abs(now / 1000 - t) > toleranceSeconds) return false;
  const want = crypto.createHmac('sha256', secret).update(`${t}.${rawBody}`).digest();
  return sigs.some((s) => { const got = Buffer.from(s, 'hex'); return got.length === want.length && crypto.timingSafeEqual(got, want); });
}

async function setPlan(workspaceId, plan, { customer = null, subscription = null, renewsAt = null } = {}) {
  await db.query('update workspaces set plan = $2, billing_customer_id = coalesce($3, billing_customer_id), billing_subscription_id = $4, plan_renews_at = $5 where id = $1', [workspaceId, plan, customer, subscription, renewsAt]);
  await db.query("insert into audit_log (workspace_id, action, detail) values ($1, 'plan.changed', $2)", [workspaceId, JSON.stringify({ plan })]);
  logger.info(`billing: workspace ${workspaceId} is now on ${plan}`);
}

// Handles one verified provider event. Each event id is handled once.
async function handleEvent(event) {
  if (!event || !event.id || !event.type) throw fail(400, 'not an event');
  const first = await db.query('insert into billing_events (id, type) values ($1, $2) on conflict do nothing', [event.id, event.type]);
  if (!first.rowCount) return 'duplicate';
  const o = (event.data && event.data.object) || {};
  if (event.type === 'checkout.session.completed') {
    if (o.client_reference_id && o.customer) await db.query('update workspaces set billing_customer_id = $2 where id = $1', [o.client_reference_id, o.customer]);
    return 'customer linked';
  }
  if (event.type === 'customer.subscription.created' || event.type === 'customer.subscription.updated' || event.type === 'customer.subscription.deleted') {
    const ws = (o.metadata && o.metadata.workspace_id && await db.one('select id from workspaces where id = $1', [o.metadata.workspace_id])) || await db.one('select id from workspaces where billing_customer_id = $1', [o.customer || '']);
    if (!ws) return 'no workspace';
    const live = event.type !== 'customer.subscription.deleted' && ['active', 'trialing', 'past_due'].includes(o.status);
    const priceId = o.items && o.items.data && o.items.data[0] && o.items.data[0].price && o.items.data[0].price.id;
    const known = priceIds()[priceId];
    await setPlan(ws.id, live && known ? known.plan : 'free', { customer: o.customer || null, subscription: live ? o.id : null, renewsAt: live && o.current_period_end ? new Date(o.current_period_end * 1000) : null });
    return live && known ? known.plan : 'free';
  }
  return 'ignored';
}

async function webhook(rawBody, signatureHeader) {
  if (!verifySignature(rawBody, signatureHeader, WEBHOOK_SECRET())) throw fail(400, 'bad signature');
  return handleEvent(JSON.parse(rawBody));
}

module.exports = { configured, checkoutUrl, portalUrl, verifySignature, handleEvent, webhook, setPlan, priceIds };
