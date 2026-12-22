// The supplier's name never reaches a customer.
const assert = require('assert');
const brand = require('../src/brand');
const sources = require('../src/sources');
const jobs = require('../src/jobs');

(async () => {
  // keys and mode values are renamed; data is left alone
  const out = brand.publicView({
    progress: { apollo: { estimatedCredits: 2 } }, params: { resolve: 'apollo+search' },
    rows: [{ company: 'Apollo Hospitals', name: 'apollo', apolloTitle: 'IT Head', apolloOrgId: 'x1', resolvedBy: 'apollo', fieldSources: { profileUrl: 'apollo', name: 'serper' }, note: 'works at Apollo Tyres' }]
  });
  assert.deepStrictEqual(out, {
    progress: { usage: { estimatedCredits: 2 } }, params: { resolve: 'enrich+search' },
    rows: [{ company: 'Apollo Hospitals', name: 'apollo', sourceTitle: 'IT Head', sourceOrgId: 'x1', resolvedBy: 'database', fieldSources: { profileUrl: 'database', name: 'serper' }, note: 'works at Apollo Tyres' }]
  });
  assert.ok(!/"apollo/.test(JSON.stringify(out).replace(/"name":"apollo"/, '')));
  assert.strictEqual(brand.resolveMode('enrich'), 'apollo');
  assert.strictEqual(brand.resolveMode('enrich+search'), 'apollo+search');
  assert.strictEqual(brand.resolveMode('search'), 'search');

  // supplier error text
  const m = brand.publicMessage('Apollo /mixed_people/api_search failed (422): no details from Apollo');
  assert.ok(!/apollo|mixed_people/i.test(m), m);
  assert.ok(!/apollo/i.test(brand.publicMessage('Apollo credits are exhausted - use "Apollo enrichment" or set APOLLO_API_KEY')));

  // errors thrown by the built-in source are public, and still recognised as fatal
  const src = sources.apolloSource('bad-key');
  const fetchImpl = async () => ({ ok: false, status: 401, headers: { get: () => null }, text: async () => 'Invalid access credentials' , json: async () => ({}) });
  let err = null;
  try { await src.searchPeople({ id: 'o1', name: 'Acme' }, { titles: ['CIO'], locations: [] }, { fetchImpl, ledger: src.newLedger() }); } catch (e) { err = e; }
  assert.ok(err, 'the call fails');
  assert.ok(!/apollo|mixed_people/i.test(err.message), err.message);
  assert.ok(src.isFatal(err), 'a rejected key still stops the run');

  // the export never names the supplier
  const csv = jobs.toCsv([{ company: 'Acme', name: 'Asha Rao', title: 'IT Head', apolloTitle: 'IT Head', titleSource: 'Database (not verified on LinkedIn)', profileUrl: '' }]);
  assert.ok(!/apollo/i.test(csv), 'no supplier name in the sheet');
  assert.ok(/Listed Designation/.test(csv.split('\r\n')[0]));
  console.log('PASS: supplier name stays on the server');
})().catch((e) => { console.error('FAIL:', e); process.exit(1); });
