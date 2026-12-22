// Capped web research for companies the people source leaves short.
const assert = require('assert');
const research = require('../src/research');
const jobs = require('../src/jobs');
const sources = require('../src/sources');
const websearch = require('../src/websearch');

(async () => {
  const matches = (title, titles) => jobs.titleMatches(title, titles) && !jobs.excludedTitle(title, titles);
  const ctx = { company: 'Kosmoderma Healthcare', titles: ['IT Head', 'CIO'], locations: ['Tamil Nadu, India'], matches };
  const res = (title, url = 'https://www.linkedin.com/in/x', snippet = 'Chennai, Tamil Nadu, India · IT Head · Kosmoderma') => ({ title, url, snippet });

  // --- a result must itself prove profile, designation, employer and geography ---
  const ok = research.personFromResult(res('Priya Nathan - IT Head - Kosmoderma Healthcare | LinkedIn', 'https://in.linkedin.com/in/priya-nathan?trk=x'), ctx);
  assert.deepStrictEqual(ok, { name: 'Priya Nathan', title: 'IT Head', companySeen: 'Kosmoderma Healthcare', location: 'Chennai, Tamil Nadu, India', profileUrl: 'https://in.linkedin.com/in/priya-nathan' });
  assert.match(research.personFromResult(res('Kosmoderma | LinkedIn', 'https://www.linkedin.com/company/kosmoderma'), ctx).skip, /not a personal LinkedIn profile/);
  assert.match(research.personFromResult(res('Priya Nathan - Kosmoderma Healthcare | LinkedIn'), ctx).skip, /both a designation and an employer/);
  assert.match(research.personFromResult(res('Priya Nathan - IT Head - Other Clinic | LinkedIn', undefined, 'Chennai, Tamil Nadu, India · previously at Kosmoderma'), ctx).skip, /employer shown is "Other Clinic"/, 'the company in the snippet alone does not count');
  assert.match(research.personFromResult(res('Priya Nathan - Sales Executive - Kosmoderma | LinkedIn'), ctx).skip, /designation shown is "Sales Executive"/);
  assert.match(research.personFromResult(res('Priya Nathan - Assistant IT Head - Kosmoderma | LinkedIn'), ctx).skip, /designation shown/, 'deputy forms are not the designation');
  assert.match(research.personFromResult(res('Priya Nathan - IT Head - Kosmoderma | LinkedIn', undefined, 'Mumbai, Maharashtra, India · IT Head'), ctx).skip, /location shown is "Mumbai, Maharashtra, India"/);
  assert.strictEqual(research.personFromResult(res('Priya Nathan - IT Head - Kosmoderma | LinkedIn', undefined, 'Experienced leader in technology'), ctx).location, '', 'no location shown: kept, location left blank');
  assert.ok(research.inGeography('Anywhere', []));
  assert.deepStrictEqual(research.buildQueries('Acme "Co"', ['CIO', 'IT Head', 'Head of IT', 'CTO', 'GM IT']), ['"Acme Co" ("CIO" OR "IT Head" OR "Head of IT" OR "CTO") site:linkedin.com/in', '"Acme Co" "GM IT" site:linkedin.com/in']);
  console.log('PASS: research result proof');

  // --- cap, limit, dedupe, evidence, provider fallback ---
  const queries = [];
  const page = (items) => ({ ok: true, status: 200, clone() { return this; }, text: async () => '', json: async () => ({ web: { results: items } }) });
  const fetchImpl = async (url) => {
    const u = new URL(url);
    if (u.hostname.includes('tavily')) return { ok: false, status: 429, clone() { return this; }, text: async () => 'quota' };
    const q = u.searchParams.get('q'); queries.push(q);
    if (/"CIO"/.test(q)) return page([
      { title: 'Asha Rao - CIO - Kosmoderma Healthcare | LinkedIn', url: 'https://www.linkedin.com/in/asha', description: 'Chennai, Tamil Nadu, India · CIO' },
      { title: 'Priya Nathan - IT Head - Kosmoderma Healthcare | LinkedIn', url: 'https://www.linkedin.com/in/priya', description: 'Chennai, Tamil Nadu, India' },
      { title: 'Someone Else - CIO - Other Co | LinkedIn', url: 'https://www.linkedin.com/in/other', description: '' }
    ]);
    return page([{ title: 'Vik Sen - IT Manager - Kosmoderma | LinkedIn', url: 'https://www.linkedin.com/in/vik', description: 'Chennai, Tamil Nadu, India' }]);
  };
  const providers = () => [{ name: 'tavily', key: 't' }, { name: 'brave', key: 'b' }];
  const groups = [{ label: 'Priority 1', titles: ['CIO', 'IT Head'] }, { label: 'Priority 2', titles: ['IT Manager'] }, { label: 'Priority 3', titles: ['Admin Head'] }];
  const ledger = {};
  const pv = providers();
  const r1 = await research.findPeople({ name: 'Kosmoderma Healthcare' }, groups, { providers: pv, limit: 5, maxSearches: 2, locations: ['Tamil Nadu, India'], matches, isKnown: (p) => p.name === 'Priya Nathan', counter: ledger, fetchImpl, now: Date.parse('2026-12-16') });
  assert.strictEqual(r1.searches, 2, 'stops at the cap');
  assert.strictEqual(queries.length, 2, 'the third group is never searched');
  assert.deepStrictEqual(r1.people.map((p) => [p.name, p.group]), [['Asha Rao', 'Priority 1'], ['Vik Sen', 'Priority 2']], 'known person skipped, priority order kept');
  assert.strictEqual(pv[0].exhausted, true, 'a provider out of quota is skipped');
  assert.deepStrictEqual(ledger.webSearchesBy, { tavily: 1, brave: 2 });
  assert.deepStrictEqual(r1.people[0].evidence, [{ claims: ['identity', 'designation', 'employer', 'location'], url: 'https://www.linkedin.com/in/asha', quote: 'Asha Rao - CIO - Kosmoderma Healthcare | LinkedIn', snippet: 'Chennai, Tamil Nadu, India · CIO', query: queries[0], provider: 'brave', date: '2026-12-16' }]);
  assert.strictEqual(r1.skipped['employer shown is ...'], 1);
  const r2 = await research.findPeople({ name: 'Kosmoderma Healthcare' }, groups, { providers: providers(), limit: 1, maxSearches: 5, locations: [], matches, fetchImpl });
  assert.strictEqual(r2.people.length, 1, 'stops at the shortfall');
  assert.strictEqual(r2.searches, 1);
  const none = await research.findPeople({ name: 'Kosmoderma' }, groups, { providers: [{ name: 'tavily', key: 't' }], limit: 2, matches, fetchImpl });
  assert.deepStrictEqual([none.people.length, none.searches, none.exhausted], [0, 0, true], 'every provider out of quota');
  await assert.rejects(research.findPeople({ name: 'x' }, groups, {}), /title matcher/);
  console.log('PASS: capped research');

  // --- in a job: only for the shortfall, after the people source ---
  websearch._cache.clear();
  let dbPeople = [{ apolloId: 'd1', name: 'Priya Na***n', firstName: 'Priya', lastMasked: 'Na***n', nameMasked: true, title: 'IT Head', seniority: 'head', departments: [], profileUrl: '', location: 'Chennai, India', company: 'Kosmoderma Healthcare' }];
  const db = sources.defineSource({ name: 'db', newLedger: () => ({}), searchPeople: async (org, f) => ({ total: dbPeople.length, people: (f.titles || []).includes('IT Head') ? dbPeople : [] }) });
  const csv = Buffer.from('Company Name,Website\nKosmoderma Healthcare,https://kosmoderma.example\n');
  const base = { locations: ['Tamil Nadu, India'], industries: [], icpKeywords: ['CIO', 'IT Head', 'IT Manager'], priorities: [['CIO', 'IT Head'], ['IT Manager']], resolve: 'none', searchProviders: [{ name: 'brave', key: 'b' }] };
  queries.length = 0;
  const off = await jobs.runJob({ source: db, fileBuffer: csv, filename: 'c.csv', fetchImpl, params: { ...base, peoplePerCompany: 3 } });
  assert.deepStrictEqual([off.rows.length, queries.length], [1, 0], 'research is off unless asked for');
  const on = await jobs.runJob({ source: db, fileBuffer: csv, filename: 'c.csv', fetchImpl, params: { ...base, peoplePerCompany: 3, research: true, researchMaxSearches: 2 } });
  assert.deepStrictEqual(on.rows.map((r) => [r.name, r.foundBy || 'db', r.match]), [['Priya Na***n', 'db', 'Priority 1'], ['Asha Rao', 'web research', 'Priority 1'], ['Vik Sen', 'web research', 'Priority 2']], 'the masked database person is not duplicated by the web result');
  const asha = on.rows[1];
  assert.strictEqual(asha.titleSource, 'LinkedIn (web search)');
  assert.strictEqual(asha.employerCheck, 'Employer shown on LinkedIn search result');
  assert.strictEqual(on.state.apollo.researchSearches, 2);
  const out = jobs.toCsv(on.rows);
  assert.match(out, /Likely/);
  assert.match(out, /""Asha Rao - CIO - Kosmoderma Healthcare \| LinkedIn"" - https:\/\/www\.linkedin\.com\/in\/asha \(brave, \d{4}-\d\d-\d\d; shows identity, designation, employer, location\)/);
  // a company the source fills completely costs no research
  dbPeople = ['a', 'b', 'c'].map((x) => ({ ...dbPeople[0], apolloId: x, name: `P${x} Q`, firstName: `P${x}`, nameMasked: false, lastMasked: '', profileUrl: `https://www.linkedin.com/in/${x}` }));
  queries.length = 0;
  const full = await jobs.runJob({ source: db, fileBuffer: csv, filename: 'c.csv', fetchImpl, params: { ...base, peoplePerCompany: 3, research: true } });
  assert.deepStrictEqual([full.rows.length, queries.length], [3, 0]);
  console.log('PASS: research fills only the shortfall');
})().catch((err) => { console.error('FAIL:', err.stack || err.message); process.exit(1); });
