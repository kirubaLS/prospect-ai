// Load test: many made-up users sign up, start a search each and wait for the
// result, all at the same time. It measures this app only - run it against a
// server started with PEOPLE_SOURCE=fake, so no outside service is called and
// nothing costs money. Never point it at the live service.
//
//   node scripts/loadtest.js --url http://127.0.0.1:3000 --users 1000 --companies 5 --ramp 30
//
// The server under test needs: PEOPLE_SOURCE=fake, SIGNUPS_PER_HOUR and
// REQUESTS_PER_MINUTE set high (all test users share one IP address).
const args = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map((p) => p.trim().split(/\s+/)));
const URL_ = args.url || 'http://127.0.0.1:3000';
const USERS = parseInt(args.users || '100', 10);
const COMPANIES = parseInt(args.companies || '5', 10);
const RAMP_S = parseInt(args.ramp || '20', 10); // users start spread over this many seconds
const POLL_MS = 2500; // the web app's own polling pace
const TIMEOUT_S = parseInt(args.timeout || '600', 10);

const lat = {}; const errors = {};
const note = (k, ms) => (lat[k] = lat[k] || []).push(ms);
const fail = (k, why) => { errors[k] = errors[k] || {}; errors[k][why] = (errors[k][why] || 0) + 1; };
async function req(kind, path, opts = {}, cookie = '') {
  const t = performance.now();
  try {
    const r = await fetch(URL_ + path, { ...opts, headers: { ...(opts.headers || {}), ...(cookie ? { Cookie: cookie } : {}) } });
    const body = await r.text();
    note(kind, performance.now() - t);
    if (!r.ok) { fail(kind, `${r.status} ${body.slice(0, 60)}`); return { ok: false, r }; }
    return { ok: true, r, data: body ? JSON.parse(body) : null };
  } catch (err) { note(kind, performance.now() - t); fail(kind, err.message.slice(0, 60)); return { ok: false }; }
}
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? Math.round(s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))]) : 0; };

async function user(i, runId) {
  await new Promise((r) => setTimeout(r, (i / USERS) * RAMP_S * 1000));
  const t0 = performance.now();
  const su = await req('sign up', '/auth/signup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: `load-${runId}-${i}@example.com`, password: 'load-test-password', name: `Load ${i}` }) });
  if (!su.ok) return null;
  const cookie = (su.r.headers.get('set-cookie') || '').split(';')[0];
  const csv = 'Company Name,Website\n' + Array.from({ length: COMPANIES }, (_, c) => `Co ${i}-${c},co-${runId}-${i}-${c}.example`).join('\n');
  const st = await req('start search', '/jobs?' + new URLSearchParams({ filename: 'c.csv', icp: 'IT, Finance', count: '2', resolve: 'none' }), { method: 'POST', body: csv }, cookie);
  if (!st.ok) return null;
  const id = st.data.job.id;
  const started = performance.now();
  for (;;) {
    await new Promise((r) => setTimeout(r, POLL_MS));
    const j = await req('poll list', '/jobs', {}, cookie);
    const job = j.ok && j.data.jobs.find((x) => x.id === id);
    if (job && ['done', 'failed', 'stopped'].includes(job.status)) {
      const rows = await req('read results', `/jobs/${id}/rows`, {}, cookie);
      const people = rows.ok ? rows.data.rows.filter((r) => r.companyStatus === 'Found').length : 0;
      if (job.status !== 'done' || people !== COMPANIES * 2) fail('search result', `${job.status}, ${people} people`);
      return { wait: performance.now() - started, total: performance.now() - t0 };
    }
    if (performance.now() - started > TIMEOUT_S * 1000) { fail('search result', 'timed out'); return null; }
  }
}

(async () => {
  const runId = Date.now().toString(36);
  const cfg = await req('config', '/config');
  if (!cfg.ok || !cfg.data.accounts) { console.error('The server is not reachable or has no accounts (DATABASE_URL) - nothing to test.'); process.exit(1); }
  console.log(`${USERS} users, ${COMPANIES} companies each, starting over ${RAMP_S}s, against ${URL_}`);
  const t0 = performance.now();
  const done = (await Promise.all(Array.from({ length: USERS }, (_, i) => user(i, runId)))).filter(Boolean);
  const secs = (performance.now() - t0) / 1000;
  console.log(`\nFinished in ${secs.toFixed(1)}s. Searches completed: ${done.length} of ${USERS}.`);
  console.log(`Time from "start" to results (includes up to ${POLL_MS / 1000}s polling step): middle ${(pct(done.map((d) => d.wait), 50) / 1000).toFixed(1)}s, slowest 5% over ${(pct(done.map((d) => d.wait), 95) / 1000).toFixed(1)}s`);
  const total = Object.values(lat).reduce((a, v) => a + v.length, 0);
  console.log(`Requests: ${total} (${(total / secs).toFixed(0)} per second on average)\n`);
  console.log('request          count   middle   95%     99%     slowest (ms)');
  for (const [k, v] of Object.entries(lat)) console.log(`${k.padEnd(16)} ${String(v.length).padStart(5)}  ${String(pct(v, 50)).padStart(6)}  ${String(pct(v, 95)).padStart(6)}  ${String(pct(v, 99)).padStart(6)}  ${String(Math.round(Math.max(...v))).padStart(7)}`);
  const errs = Object.entries(errors);
  console.log(errs.length ? '\nErrors:' : '\nErrors: none');
  for (const [k, v] of errs) for (const [why, n] of Object.entries(v)) console.log(`  ${k}: ${n} x ${why}`);
  process.exit(errs.length ? 2 : 0);
})();
