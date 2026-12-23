// Provider gateway: every call to an outside service passes through here.
// Per service it applies a time limit, a cap on calls in flight, a calls-per-
// second limit, a circuit breaker (stop calling a service that keeps failing)
// and, for public lookups, a shared cache. Installed once per process over the
// global fetch, so no module can call a service around it.
const crypto = require('crypto');
const cache = require('./cache');
const db = require('./db');
const logger = require('./logger');

// timeoutMs: give up after this long; concurrent: calls in flight per process;
// perSecond: calls started per second - a total across all workers when a
// database is configured, otherwise per process; cacheSeconds: reuse an
// identical successful lookup for this long (0 = never).
const DEFAULTS = {
  people: { timeoutMs: 45000, concurrent: 6, perSecond: 4, cacheSeconds: 0 },
  search: { timeoutMs: 20000, concurrent: 8, perSecond: 5, cacheSeconds: 7 * 86400 },
  activity: { timeoutMs: 240000, concurrent: 6, perSecond: 2, cacheSeconds: 3 * 86400 },
  ai: { timeoutMs: 60000, concurrent: 6, perSecond: 4, cacheSeconds: 0 },
  billing: { timeoutMs: 20000, concurrent: 4, perSecond: 5, cacheSeconds: 0 }
};
const HOSTS = [
  [/(^|\.)apollo\.io$/, 'people'],
  [/(^|\.)serper\.dev$|(^|\.)tavily\.com$|search\.brave\.com$|^www\.googleapis\.com$/, 'search'],
  [/(^|\.)apify\.com$/, 'activity'],
  [/(^|\.)groq\.com$|(^|\.)anthropic\.com$|(^|\.)openai\.com$/, 'ai'],
  [/(^|\.)stripe\.com$/, 'billing']
];
const BREAKER_FAILS = 8; // failures in a row before the breaker opens
const BREAKER_OPEN_MS = 30000;

function settings(env = process.env) {
  const out = JSON.parse(JSON.stringify(DEFAULTS));
  if (env.GATEWAY_LIMITS) { try { for (const [k, v] of Object.entries(JSON.parse(env.GATEWAY_LIMITS))) out[k] = { ...(out[k] || DEFAULTS.search), ...v }; } catch { /* keep defaults */ } }
  return out;
}

// Counts a call in the current second for this service, across every process
// that shares the database. Returns 0 to go ahead, or how many ms to wait.
async function sharedSlot(name, perSecond) {
  const r = await db.asSystem(() => db.one(`insert into gateway_windows (service, window_start, count) values ($1, date_trunc('second', now()), 1)
    on conflict (service) do update set count = case when gateway_windows.window_start = excluded.window_start then gateway_windows.count + 1 else 1 end, window_start = excluded.window_start
    returning count, (1000 - extract(milliseconds from now())::int % 1000) as left_ms`, [name]));
  return r.count <= Math.max(1, Math.floor(perSecond)) ? 0 : Math.max(20, r.left_ms);
}

// shared: (name, perSecond) -> ms to wait (0 = go). When given, perSecond is a
// total for all processes; without it each process limits only itself.
function create({ fetchImpl, limits = settings(), now = () => Date.now(), sleep = (ms) => new Promise((r) => setTimeout(r, ms)), store = cache, shared = null } = {}) {
  const state = {};
  const stats = {};
  const st = (name) => (state[name] = state[name] || { inFlight: 0, waiting: [], nextAt: 0, fails: 0, openUntil: 0 });
  const tally = (name) => (stats[name] = stats[name] || { calls: 0, cached: 0, errors: 0, timeouts: 0, rejected: 0 });
  const serviceOf = (url) => { let h; try { h = new URL(url).hostname; } catch { return null; } const hit = HOSTS.find(([re]) => re.test(h)); return hit ? hit[1] : null; };

  async function acquire(name, lim) {
    const s = st(name);
    if (s.inFlight >= lim.concurrent) await new Promise((r) => s.waiting.push(r)); else s.inFlight++;
    if (shared) {
      // if the shared counter cannot be reached, fall through to this process's own pacing
      try { for (let i = 0; i < 100; i++) { const waitMs = await shared(name, lim.perSecond); if (!waitMs) return; await sleep(waitMs); } } catch { /* below */ }
    }
    const gap = 1000 / lim.perSecond;
    const at = Math.max(now(), s.nextAt);
    s.nextAt = at + gap;
    if (at > now()) await sleep(at - now());
  }
  function release(name) { const s = st(name); const next = s.waiting.shift(); if (next) next(); else s.inFlight--; }

  async function gatewayFetch(input, init = {}) {
    const url = typeof input === 'string' ? input : input && input.url ? input.url : String(input);
    const name = serviceOf(url);
    if (!name) return fetchImpl(input, init); // our own URLs (keep-alive pings) and anything unlisted
    const lim = limits[name];
    const s = st(name);
    const t = tally(name);
    if (s.openUntil > now()) { t.rejected++; throw new Error(`the ${name} service is failing right now - paused for a short while, try again in a minute`); }

    // the key never includes headers, so API keys are not part of it
    const method = String(init.method || 'GET').toUpperCase();
    const cacheKey = lim.cacheSeconds ? `gw:${name}:${crypto.createHash('sha256').update(`${method} ${url.replace(/([?&](?:key|token|api_key)=)[^&]*/gi, '$1')} ${typeof init.body === 'string' ? init.body : ''}`).digest('hex')}` : null;
    if (cacheKey) {
      const hit = await store.get(cacheKey);
      if (hit) { t.cached++; return new Response(hit.body, { status: 200, headers: { 'Content-Type': hit.type || 'application/json', 'X-Cache': 'hit' } }); }
    }

    await acquire(name, lim);
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), lim.timeoutMs);
    try {
      t.calls++;
      const res = await fetchImpl(input, { ...init, signal: ctl.signal });
      if (res.status >= 500) { s.fails++; t.errors++; } else s.fails = 0;
      if (s.fails >= BREAKER_FAILS) { s.openUntil = now() + BREAKER_OPEN_MS; s.fails = 0; logger.warn(`gateway: ${name} failed ${BREAKER_FAILS} times in a row - pausing calls for ${BREAKER_OPEN_MS / 1000}s`); }
      if (cacheKey && res.status === 200) {
        const body = await res.text();
        if (body.length < 2000000) await store.set(cacheKey, { body, type: res.headers.get('content-type') || 'application/json' }, lim.cacheSeconds);
        return new Response(body, { status: 200, headers: { 'Content-Type': res.headers.get('content-type') || 'application/json' } });
      }
      return res;
    } catch (err) {
      s.fails++; t.errors++;
      if (s.fails >= BREAKER_FAILS) { s.openUntil = now() + BREAKER_OPEN_MS; s.fails = 0; }
      if (err.name === 'AbortError') { t.timeouts++; throw new Error(`the ${name} service did not answer within ${Math.round(lim.timeoutMs / 1000)}s`); }
      throw err;
    } finally {
      clearTimeout(timer);
      release(name);
    }
  }
  gatewayFetch.stats = stats;
  return gatewayFetch;
}

let installed = null;
function install() {
  if (installed) return installed;
  const original = globalThis.fetch;
  installed = create({ fetchImpl: (...a) => original(...a), shared: db.enabled() ? sharedSlot : null });
  globalThis.fetch = installed;
  return installed;
}
const stats = () => (installed ? installed.stats : {});

module.exports = { create, install, stats, settings, sharedSlot, DEFAULTS };
