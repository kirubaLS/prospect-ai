// People-source interface, per-field valid-result tests and the waterfall.
const assert = require('assert');
const sources = require('../src/sources');
const fields = require('../src/fields');
const jobs = require('../src/jobs');

(async () => {
  // --- per-field tests ---
  assert.ok(fields.check('profileUrl', 'https://www.linkedin.com/in/priya-nathan').ok);
  assert.ok(fields.check('profileUrl', 'http://in.linkedin.com/in/priya').ok);
  assert.ok(!fields.check('profileUrl', 'https://www.linkedin.com/company/kosmoderma').ok, 'a company page is not a person');
  assert.ok(!fields.check('profileUrl', 'https://example.com/in/priya').ok);
  assert.ok(!fields.check('profileUrl', '').ok);
  assert.ok(fields.check('name', 'Priya Nathan', {}).ok);
  assert.ok(!fields.check('name', 'Priya Na***n', {}).ok, 'masked surname is not a name');
  assert.ok(!fields.check('name', 'Priya Nathan', { nameMasked: true }).ok);
  assert.ok(fields.check('title', 'Head - IT').ok);
  assert.ok(!fields.check('title', '---').ok);
  assert.ok(fields.check('location', 'Chennai, Tamil Nadu, India').ok);
  assert.ok(!fields.check('location', '500+ connections').ok);
  assert.ok(fields.check('company', '3M').ok);
  assert.throws(() => fields.check('email', 'x'), /no validator/);
  assert.deepStrictEqual(fields.missing({ name: 'A B', profileUrl: '' }, ['profileUrl', 'name']), ['profileUrl']);
  console.log('PASS: per-field valid-result tests');

  // --- waterfall: stops when everyone is complete, rejects bad answers, records sources ---
  const calls = [];
  const people = [
    { id: 1, name: 'Asha Rao', profileUrl: 'https://www.linkedin.com/in/asha' }, // already complete
    { id: 2, name: 'Ravi Ku***r', nameMasked: true, profileUrl: '' },
    { id: 3, name: 'Meena Iyer', profileUrl: '' }
  ];
  const steps = [
    { name: 'first', run: (list) => { calls.push('first'); return list.map((p) => (p.id === 2 ? { ...p, name: 'Ravi Kumar', nameMasked: false, profileUrl: 'https://www.linkedin.com/in/ravi' } : p.id === 3 ? { ...p, profileUrl: 'https://www.linkedin.com/company/acme' } : p)); } },
    { name: 'second', sourceOf: () => 'brave', run: (list) => { calls.push('second'); for (const p of list) if (p.id === 3) p.profileUrl = 'https://www.linkedin.com/in/meena'; } },
    { name: 'third', run: () => { calls.push('third'); } }
  ];
  const seen = [];
  const out = await fields.waterfall(people, steps, { fields: ['profileUrl', 'name'], initialSource: 'db', onStep: (n, s) => seen.push([n, s.filled, s.stillShort]) });
  assert.deepStrictEqual(calls, ['first', 'second'], 'third step never runs: nobody is short');
  assert.deepStrictEqual(seen, [['first', 2, 1], ['second', 1, 0]]);
  assert.deepStrictEqual(out[0].fieldSources, { profileUrl: 'db', name: 'db' });
  assert.deepStrictEqual(out[1].fieldSources, { profileUrl: 'first', name: 'first' });
  assert.deepStrictEqual(out[2].fieldSources, { name: 'db', profileUrl: 'brave' });
  assert.deepStrictEqual(out[2].fieldIssues, {}, 'the rejected company-page answer is cleared once a valid one arrives');
  // an invalid answer that nothing replaces is dropped and explained
  const [left] = await fields.waterfall([{ name: 'Meena Iyer', profileUrl: '' }], [steps[0]].map((s) => ({ ...s, run: (l) => l.map((p) => ({ ...p, profileUrl: 'https://www.linkedin.com/company/acme' })) })), { fields: ['profileUrl', 'name'] });
  assert.strictEqual(left.profileUrl, '');
  assert.match(left.fieldIssues.profileUrl, /first: not a linkedin\.com\/in\/ profile URL/);
  await assert.rejects(fields.waterfall([{ name: 'A B', profileUrl: '' }], [{ name: 'bad', run: () => [] }], { fields: ['profileUrl'] }), /changed the number of people/);
  await assert.rejects(fields.waterfall([], [], {}), /wanted fields/);
  console.log('PASS: waterfall');

  // --- source interface ---
  assert.throws(() => sources.defineSource({ name: 'x' }), /missing "searchPeople"/);
  assert.throws(() => sources.asSource(''), /data source is not configured/);
  assert.strictEqual(sources.sourceFromEnv({}), null, 'no key -> not configured');
  assert.strictEqual(sources.sourceFromEnv({ APOLLO_API_KEY: 'k' }).name, 'apollo');
  assert.throws(() => sources.sourceFromEnv({ PEOPLE_SOURCE: 'nope' }), /unknown PEOPLE_SOURCE/);
  const bare = sources.defineSource({ name: 'bare', newLedger: () => ({}), searchPeople: async () => ({ people: [], total: 0 }) });
  assert.deepStrictEqual(bare.capabilities, { organizationLookup: false, enrich: false });
  await assert.rejects(bare.enrichPeople([]), /does not support enrichment/);

  // --- a second, non-Apollo source runs the whole job with no vendor call ---
  const asked = [];
  const fake = sources.defineSource({
    name: 'fakedb',
    newLedger: () => ({ webSearches: 0 }),
    async searchPeople(org, filters) {
      asked.push({ org: org.domain, titles: filters.titles });
      return { total: 2, people: [
        { apolloId: 'f1', name: 'Asha Rao', firstName: 'Asha', title: 'Head of IT', seniority: 'head', departments: ['information_technology'], profileUrl: 'https://www.linkedin.com/in/asha', location: 'Chennai, India', company: 'Acme' },
        { apolloId: 'f2', name: 'Vik S', firstName: 'Vik', title: 'IT Manager', seniority: 'manager', departments: [], profileUrl: '', location: 'Chennai, India', company: 'Acme' }
      ] };
    },
    async enrichPeople(list) {
      return { requested: 1, enriched: 1, people: list.map((p) => (p.apolloId === 'f2' ? { ...p, profileUrl: 'https://www.linkedin.com/in/vik' } : p)) };
    }
  });
  registerAndCheck();
  function registerAndCheck() {
    sources.registerSource('fakedb', () => fake);
    assert.strictEqual(sources.sourceFromEnv({ PEOPLE_SOURCE: 'fakedb' }), fake);
  }
  const noNetwork = async (url) => { throw new Error(`unexpected network call to ${url}`); };
  const csv = Buffer.from('Company Name,Website\nAcme,https://acme.example\n');
  const { rows, state } = await jobs.runJob({ source: fake, fileBuffer: csv, filename: 'c.csv', fetchImpl: noNetwork, params: { locations: ['India'], industries: [], icpKeywords: ['IT'], priorities: null, peoplePerCompany: 4, resolve: 'apollo' } });
  assert.strictEqual(state.found, 1);
  assert.strictEqual(asked[0].org, 'acme.example');
  assert.deepStrictEqual(rows.map((r) => r.name), ['Asha Rao', 'Vik S']);
  assert.strictEqual(rows[1].profileUrl, 'https://www.linkedin.com/in/vik');
  assert.deepStrictEqual(rows[1].fieldSources, { name: 'fakedb', profileUrl: 'fakedb' });
  assert.strictEqual(rows[1].resolvedBy, 'fakedb');
  await assert.rejects(jobs.runJob({ fileBuffer: csv, filename: 'c.csv', params: {} }), /data source is not configured/);
  console.log('PASS: people-source interface');
})().catch((err) => { console.error('FAIL:', err.stack || err.message); process.exit(1); });
