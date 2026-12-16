// Row verification states and cost accounting.
const assert = require('assert');
const verify = require('../src/verify');
const costs = require('../src/costs');
const jobs = require('../src/jobs');
const websearch = require('../src/websearch');

(async () => {
  const now = Date.parse('2026-12-16T00:00:00Z');
  const person = (extra = {}) => ({ companyStatus: 'Found', company: 'Kosmoderma', name: 'Priya Nathan', profileUrl: 'https://www.linkedin.com/in/priya', title: 'IT Head', ...extra });
  const state = (r) => verify.verification(r, { now }).state;

  // --- states ---
  assert.strictEqual(state(person({ titleSource: 'Database (not verified on LinkedIn)' })), 'Unverified', 'database-only designation');
  assert.strictEqual(state(person({ titleSource: 'LinkedIn (web search)', employerCheck: 'Employer shown on LinkedIn search result', checkedAt: '2026-12-10' })), 'Likely');
  assert.strictEqual(state(person({ titleSource: 'LinkedIn profile', employerCheck: 'Current employer confirmed on LinkedIn profile', checkedAt: '2026-12-10' })), 'Verified');
  const stale = verify.verification(person({ titleSource: 'LinkedIn profile', employerCheck: 'Current employer confirmed on LinkedIn profile', checkedAt: '2026-06-01' }), { now });
  assert.strictEqual(stale.state, 'Likely', 'an old profile read no longer verifies');
  assert.match(stale.note, /198 days ago/);
  // profile confirmed the employer but showed no title: designation still from the search result
  const half = verify.verification(person({ titleSource: 'LinkedIn (web search)', employerCheck: 'Current employer confirmed on LinkedIn profile', checkedAt: '2026-12-10' }), { now });
  assert.strictEqual(half.state, 'Likely');
  assert.match(half.note, /confirm the designation$/);
  assert.strictEqual(state(person({ titleSource: 'LinkedIn profile', employerCheck: '', checkedAt: '2026-12-10' })), 'Unverified', 'designation seen but employer never confirmed');
  assert.strictEqual(state(person({ profileUrl: '', titleSource: 'LinkedIn profile', employerCheck: 'Current employer confirmed on LinkedIn profile' })), 'Unverified', 'no profile URL');
  assert.strictEqual(state(person({ name: 'Priya Na***n', nameMasked: true, titleSource: 'LinkedIn (web search)', employerCheck: 'Employer shown on LinkedIn search result' })), 'Unverified', 'masked surname');
  assert.strictEqual(state(person({ leftCompany: 'now at New Place', titleSource: 'LinkedIn profile', employerCheck: 'Left - now at New Place' })), 'Rejected');
  assert.strictEqual(state(person({ icpMismatch: 'shows Sales Executive', titleSource: 'LinkedIn profile' })), 'Rejected');
  assert.strictEqual(verify.verification({ companyStatus: 'Company not found', name: 'Company not found' }), null, 'not a person row');
  const stamped = verify.stamp({ companyStatus: 'No people found', name: 'No people found' });
  assert.strictEqual(stamped.verification, '');
  assert.deepStrictEqual(verify.countStates([person({ titleSource: 'LinkedIn profile', employerCheck: 'Current employer confirmed on LinkedIn profile', checkedAt: '2026-12-10' }), person(), person({ leftCompany: 'x' }), { companyStatus: 'Error', name: 'Error' }], { now }), { verified: 1, likely: 0, unverified: 1, rejected: 1 });
  console.log('PASS: verification states');

  // --- the facts that drive the state come from the pipeline itself ---
  const row = person({ apolloTitle: 'IT Head', searchTitles: ['IT Head'], titleSource: 'LinkedIn (web search)', employerCheck: 'Employer shown on LinkedIn search result', checkedAt: '2026-12-01' });
  const ledger = {};
  jobs.applyProfileFacts(row, { label: 'HIGH', counts: {}, employer: 'match', currentCompany: 'Kosmoderma', currentTitle: 'IT Head', checkedAt: '2026-12-16', checked: ['profile', 'posts'] }, ledger);
  assert.strictEqual(state(row), 'Verified', 'reading the profile upgrades Likely to Verified');
  assert.deepStrictEqual(row.usage, { actorRuns: 2 });
  assert.strictEqual(ledger.actorRuns, 2);
  jobs.applyProfileFacts(row, { label: 'HIGH', counts: {}, employer: 'moved', currentCompany: 'New Place', checkedAt: '2026-12-17', checked: ['profile'] }, ledger);
  assert.strictEqual(state(row), 'Rejected');
  assert.strictEqual(ledger.actorRuns, 3, 'a recheck is more spend');
  const csv = jobs.toCsv([row]);
  assert.match(csv.split('\r\n')[0], /Employer Check,Verification,Verification Note,Evidence,/);
  assert.match(csv, /,Rejected,"?left the company:/);
  assert.ok(!/usage|cost/i.test(csv.split('\r\n')[0]), 'cost is internal, never exported');
  console.log('PASS: states follow the checks');

  // --- usage counting: web search by provider, on the ledger and the person ---
  const led = {}; const mine = {};
  const fetchImpl = async () => ({ ok: true, status: 200, json: async () => ({ web: { results: [] } }), clone() { return this; }, text: async () => '' });
  await websearch.webSearch({ name: 'brave', key: 'k' }, 'q', { fetchImpl, counter: [led, mine, null] });
  await websearch.webSearch({ name: 'brave', key: 'k' }, 'q2', { fetchImpl, counter: led });
  assert.deepStrictEqual(led, { webSearches: 2, webSearchesBy: { brave: 2 } });
  assert.deepStrictEqual(mine, { webSearches: 1, webSearchesBy: { brave: 1 } });

  // --- money ---
  const rates = costs.ratesFromEnv({ COST_RATES: '{"webSearch":{"brave":0.01},"actorRun":0.1}' });
  assert.strictEqual(rates.webSearch.brave, 0.01);
  assert.strictEqual(rates.webSearch.serper, costs.DEFAULT_RATES.webSearch.serper, 'unlisted rates keep their default');
  assert.throws(() => costs.ratesFromEnv({ COST_RATES: '{bad' }), /COST_RATES is not valid JSON/);
  assert.deepStrictEqual(costs.costOf({ webSearches: 3, webSearchesBy: { brave: 2 }, estimatedCredits: 5, actorRuns: 4, llmCalls: 2 }, rates),
    { webSearch: 0.025, credits: 0.1, actorRuns: 0.4, llm: 0.001, total: 0.526 }, '2 brave at 0.01 + 1 unattributed at the default 0.005');
  assert.strictEqual(costs.costOf({ enrichCredits: 1, actorRuns: 2 }, rates).total, 0.22, 'a row counts its own enrichment credit');
  assert.strictEqual(costs.costOf(null, rates).total, 0);
  const good = person({ titleSource: 'LinkedIn profile', employerCheck: 'Current employer confirmed on LinkedIn profile', checkedAt: '2026-12-10' });
  const sum = costs.summarize({ webSearches: 10, webSearchesBy: { brave: 10 }, actorRuns: 9 }, [good, { ...good }, person(), row], rates, { now });
  assert.strictEqual(sum.total, 1);
  assert.deepStrictEqual(sum.states, { verified: 2, likely: 0, unverified: 1, rejected: 1 });
  assert.strictEqual(sum.perVerified, 0.5, 'all spend, including on dropped people, over the verified rows');
  assert.strictEqual(costs.summarize({}, [person()], rates, { now }).perVerified, null, 'no verified rows yet');
  assert.strictEqual(sum.estimate, true);
  console.log('PASS: cost accounting');
})().catch((err) => { console.error('FAIL:', err.stack || err.message); process.exit(1); });
