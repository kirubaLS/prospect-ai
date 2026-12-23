// Provider gateway: time limit, cache, circuit breaker, calls in flight.
const assert = require('assert');
const gateway = require('../src/gateway');

(async () => {
  const mem = new Map();
  const store = { get: async (k) => mem.get(k) || null, set: async (k, v) => { mem.set(k, v); } };
  const limits = { ...gateway.DEFAULTS, search: { timeoutMs: 80, concurrent: 2, perSecond: 1000, cacheSeconds: 60 }, people: { timeoutMs: 1000, concurrent: 2, perSecond: 1000, cacheSeconds: 0 } };

  // unlisted hosts pass straight through
  let calls = 0;
  let g = gateway.create({ fetchImpl: async () => { calls++; return new Response('{"a":1}', { status: 200 }); }, limits, store });
  await g('https://example.org/x');
  assert.strictEqual(calls, 1);

  // an identical search is answered from the cache; the key ignores the API key header
  calls = 0;
  const init = (key) => ({ method: 'POST', headers: { 'X-API-KEY': key }, body: JSON.stringify({ q: 'acme cto' }) });
  const r1 = await g('https://google.serper.dev/search', init('k1'));
  const r2 = await g('https://google.serper.dev/search', init('k2'));
  assert.strictEqual(calls, 1, 'second identical lookup must come from the cache');
  assert.deepStrictEqual(await r2.json(), { a: 1 });
  assert.strictEqual(r1.status, 200);
  assert.ok(![...mem.keys()].some((k) => k.includes('k1')) && !JSON.stringify([...mem.values()]).includes('k1'), 'no key material in the cache');
  await g('https://google.serper.dev/search', { method: 'POST', body: JSON.stringify({ q: 'other' }) });
  assert.strictEqual(calls, 2, 'a different question is a new call');

  // people-source calls are never cached
  calls = 0;
  await g('https://api.apollo.io/api/v1/x', { method: 'POST', body: '{}' });
  await g('https://api.apollo.io/api/v1/x', { method: 'POST', body: '{}' });
  assert.strictEqual(calls, 2);

  // a call that hangs is cut off
  g = gateway.create({ fetchImpl: (u, i) => new Promise((_, rej) => i.signal.addEventListener('abort', () => rej(Object.assign(new Error('aborted'), { name: 'AbortError' })))), limits, store: { get: async () => null, set: async () => {} } });
  await assert.rejects(() => g('https://api.tavily.com/search', { method: 'POST', body: '{"q":1}' }), /did not answer within/);

  // never more than `concurrent` calls in flight
  let inFlight = 0, peak = 0;
  g = gateway.create({ fetchImpl: async () => { inFlight++; peak = Math.max(peak, inFlight); await new Promise((r) => setTimeout(r, 15)); inFlight--; return new Response('{}', { status: 200 }); }, limits, store });
  await Promise.all(Array.from({ length: 9 }, (_, i) => g(`https://api.apollo.io/p${i}`)));
  assert.strictEqual(peak, 2, `peak in flight was ${peak}`);

  // after repeated failures calls are refused at once for a while, then allowed again
  let t = 1000; calls = 0;
  g = gateway.create({ fetchImpl: async () => { calls++; return new Response('down', { status: 503 }); }, limits, store, now: () => t, sleep: async () => {} });
  for (let i = 0; i < 8; i++) await g('https://api.apollo.io/x');
  await assert.rejects(() => g('https://api.apollo.io/x'), /failing right now/);
  assert.strictEqual(calls, 8, 'the refused call must not reach the service');
  t += 31000;
  await g('https://api.apollo.io/x');
  assert.strictEqual(calls, 9);

  // a shared limiter is asked before every call and can make it wait
  const asked = []; let slept = 0; let turn = 0;
  g = gateway.create({ fetchImpl: async () => new Response('{}', { status: 200 }), limits, store, sleep: async (ms) => { slept += ms; }, shared: async (name, per) => { asked.push([name, per]); return turn++ === 0 ? 250 : 0; } });
  await g('https://api.apollo.io/x');
  assert.deepStrictEqual(asked[0], ['people', 1000]);
  assert.strictEqual(slept, 250, 'waits as long as the shared limiter says');
  g = gateway.create({ fetchImpl: async () => new Response('{}', { status: 200 }), limits, store, shared: async () => { throw new Error('database down'); } });
  assert.strictEqual((await g('https://api.apollo.io/x')).status, 200, 'a broken shared limiter never blocks calls');

  console.log('PASS: provider gateway');
})().catch((err) => { console.error('FAIL:', err); process.exit(1); });
