// AI title reading, company size and "not wanted" filters.
const assert = require('assert');
const ai = require('../src/ai');
const titleai = require('../src/titleai');
const roles = require('../src/roles');
const fit = require('../src/fit');
const jobs = require('../src/jobs');
const brief = require('../src/brief');
const websearch = require('../src/websearch');
const costs = require('../src/costs');
const sources = require('../src/sources');

// A stand-in for the Anthropic client: records requests, replies with `answer(request)`.
function fakeClient(answer) {
  const calls = [];
  const create = async (req) => { calls.push(req); return { stop_reason: 'end_turn', usage: { input_tokens: 100, output_tokens: 50 }, content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: JSON.stringify(answer(req)) }] }; };
  return { calls, messages: { create }, beta: { messages: { create } } };
}
const readings = (map) => (req) => ({ readings: req.messages[0].content.split('\n').map((l) => l.replace(/^\d+\.\s*/, '')).map((t) => ({ title: t, ...(map[t] || { is_job_title: false, department: 'none', level: 1 }) })) });

(async () => {
  // ---- ai.askJson: request shape and failure handling
  let client = fakeClient(() => ({ ok: true }));
  const counter = {};
  let out = await ai.askJson({ system: 's', user: 'u', schema: { type: 'object' } }, { client, model: 'claude-opus-5-5', effort: 'low' }, { counter });
  assert.deepStrictEqual(out, { ok: true });
  assert.strictEqual(client.calls[0].model, 'claude-opus-5-5');
  assert.deepStrictEqual(client.calls[0].output_config, { effort: 'low', format: { type: 'json_schema', schema: { type: 'object' } } });
  assert.strictEqual(client.calls[0].fallbacks, 'default');
  assert.deepStrictEqual(counter, { aiCalls: 1, aiInputTokens: 100, aiOutputTokens: 50 });
  await ai.askJson({ system: 's', user: 'u', schema: {} }, { client, model: 'claude-haiku-5-5' });
  assert.strictEqual(client.calls[1].fallbacks, undefined, 'no fallback parameter on a model that does not take it');
  const refusing = { beta: { messages: { create: async () => ({ stop_reason: 'refusal', content: [] }) } } };
  await assert.rejects(ai.askJson({ system: 's', user: 'u', schema: {} }, { client: refusing, model: 'claude-opus-5-5' }), /declined/);
  await assert.rejects(ai.askJson({ system: 's', user: 'u', schema: {} }, null), /not configured/);
  assert.strictEqual(ai.configFromEnv({}).configured, false);
  assert.deepStrictEqual(ai.configFromEnv({ ANTHROPIC_API_KEY: 'k', AI_MODEL: 'claude-haiku-5-5' }), { apiKey: 'k', configured: true, model: 'claude-haiku-5-5', effort: 'low' });
  // AI spend is costed from tokens
  assert.strictEqual(costs.costOf({ aiInputTokens: 1e6, aiOutputTokens: 1e6 }).llm, 24);

  // ---- titles the rules cannot read are read by the AI, once
  for (const t of ['HRBP', 'HRIS Manager', 'Site Leader', 'Workplace Lead']) assert.ok(!roles.read(t).confident || t === 'HRIS Manager' || t === 'Workplace Lead', t);
  assert.ok(!roles.read('HRBP').confident && !roles.read('Site Leader').confident);
  client = fakeClient(readings({
    HRBP: { is_job_title: true, department: 'hr', level: 1 },
    'Site Leader': { is_job_title: true, department: 'operations', level: 4 },
    'Senior HRBP': { is_job_title: true, department: 'hr', level: 3 },
    'Chief Vibes Wizard': { is_job_title: true, department: 'none', level: 6 }
  }));
  const cfg = { client, model: 'claude-opus-5-5' };
  let res = await titleai.learn(['HRBP', 'Site Leader', 'Senior HRBP', 'Chief Vibes Wizard', 'Acme Corp Pvt Ltd', 'Head of IT', '', 'HRBP'], cfg);
  assert.deepStrictEqual(res, { asked: 5, learned: 3 });
  assert.strictEqual(client.calls.length, 1);
  assert.ok(!client.calls[0].messages[0].content.includes('Head of IT'), 'titles the rules read are never sent');
  let r = roles.read('Site Leader');
  assert.deepStrictEqual([r.confident, r.functions, r.level, r.by], [true, ['operations'], 4, 'ai']);
  assert.match(roles.describe(r), /Operations, Head \/ Director level \(read by AI\)/);
  assert.ok(!roles.read('Chief Vibes Wizard').confident, 'no department -> stays unread');
  assert.ok(!roles.read('Acme Corp Pvt Ltd').confident, 'not a job title -> stays unread');
  assert.strictEqual(roles.read('Head of IT').by, undefined, 'rule readings are untouched');
  res = await titleai.learn(['HRBP', 'Chief Vibes Wizard', 'Site Leader'], cfg);
  assert.deepStrictEqual(res, { asked: 0, learned: 0 });
  assert.strictEqual(client.calls.length, 1, 'nothing is asked twice');
  // a reading the model invents for a title that was not sent is ignored
  const liar = fakeClient(() => ({ readings: [{ title: 'Janitor', is_job_title: true, department: 'it', level: 6 }] }));
  await titleai.learn(['Zzz Qqq'], { client: liar, model: 'claude-opus-5-5' });
  assert.ok(!roles.read('Janitor').confident);
  // a failing AI call leaves things as they were
  const broken = { beta: { messages: { create: async () => { throw new Error('boom'); } } } };
  assert.deepStrictEqual(await titleai.learn(['Terminal Chief Person'], { client: broken, model: 'claude-opus-5-5' }), { asked: 0, learned: 0 });
  // an AI-read title now fits by role
  const group = { titles: ['Head of Operations', 'Operations Director'], role: fit.roleOf(['Head of Operations', 'Operations Director'], 'Priority 1'), label: 'Priority 1' };
  const f = jobs.fitOf('Site Leader', group);
  assert.strictEqual(f.kind, 'role');
  assert.match(f.reason, /read by AI/);

  // ---- "not wanted" words
  assert.strictEqual(jobs.notWanted('Senior Consultant - IT', ['consultants']), 'consultants');
  assert.strictEqual(jobs.notWanted('Digital Marketing Agency', ['agencies']), 'agencies');
  assert.strictEqual(jobs.notWanted('Insultant', ['consultants']), null);
  assert.strictEqual(jobs.notWanted('IT Head', []), null);
  const ex = jobs.fitOf('IT Head (Consultant)', { titles: ['IT Head'], exclude: ['consultants'] });
  assert.strictEqual(ex.kind, 'none');
  assert.match(ex.reason, /asked to leave out/);
  assert.strictEqual(jobs.fitOf('IT Head', { titles: ['IT Head'], exclude: ['consultants'] }).kind, 'exact');

  // ---- company size
  assert.deepStrictEqual(jobs.parseSize('50-1,000'), { min: 50, max: 1000 });
  assert.deepStrictEqual(jobs.parseSize('500+'), { min: 500, max: null });
  assert.deepStrictEqual(jobs.parseSize('-50'), { min: null, max: 50 });
  assert.strictEqual(jobs.parseSize(''), null);
  assert.deepStrictEqual(websearch.parseEmployees('Company size: 501-1,000 employees'), { min: 501, max: 1000 });
  assert.deepStrictEqual(websearch.parseEmployees('10,001+ employees'), { min: 10001, max: null });
  let c = await jobs.sizeCheck({ name: 'Acme', employees: 20 }, { companySize: { min: 50, max: 1000 } }, {});
  assert.ok(c.skip && /20 employees.*50 to 1000/.test(c.reason), c.reason);
  c = await jobs.sizeCheck({ name: 'Acme', employees: 200 }, { companySize: { min: 50, max: 1000 } }, {});
  assert.deepStrictEqual(c, { skip: false });
  c = await jobs.sizeCheck({ name: 'Acme', employees: null }, { companySize: { min: 50, max: null } }, {});
  assert.ok(!c.skip && /not found/.test(c.note), 'unknown size: kept, and said so');
  assert.deepStrictEqual(await jobs.sizeCheck({ name: 'Acme', employees: 5 }, {}, {}), { skip: false });
  // size read from the LinkedIn page in a search result when the source has none
  const searchFetch = async () => ({ ok: true, status: 200, json: async () => ({ organic: [{ title: 'Bigco Logistics | LinkedIn', link: 'https://www.linkedin.com/company/bigco', snippet: 'Company size: 5,001-10,000 employees. Headquarters: Chennai' }] }) });
  const org = { name: 'Bigco Logistics', employees: null };
  c = await jobs.sizeCheck(org, { companySize: { min: null, max: 1000 }, searchProviders: [{ name: 'serper', key: 'k' }] }, { fetchImpl: searchFetch, ledger: {} });
  assert.ok(c.skip && /5001-10000 employees \(from its LinkedIn page\)/.test(c.reason), c.reason);

  // ---- a whole job: size and not-wanted skip companies and people; AI reads a title
  const people = { 'small.com': [{ name: 'Sam Small', title: 'IT Head' }], 'agency.com': [{ name: 'Ann Agent', title: 'IT Head' }], 'good.com': [{ name: 'Asha Rao', title: 'IT Head' }, { name: 'Con Sult', title: 'IT Head - Consultant' }] };
  const orgs = { 'small.com': { employees: 10, industry: 'Retail' }, 'agency.com': { employees: 300, industry: 'Marketing Agencies' }, 'good.com': { employees: 300, industry: 'Retail' } };
  const source = sources.defineSource({
    name: 'fake', newLedger: () => ({ peopleSearch: 0 }),
    findOrganization: async () => null,
    searchPeople: async (o, filters) => { const all = (people[o.domain] || []).filter((p) => !filters.titles.length || filters.titles.some((t) => p.title.toLowerCase().includes(t.toLowerCase()))); return { people: all.map((p, i) => ({ ...p, apolloId: `${o.domain}-${i}`, firstName: p.name.split(' ')[0], company: o.name })), total: all.length }; }
  });
  const csv = Buffer.from('Company Name,Website\r\nSmall,small.com\r\nAgency,agency.com\r\nGood,good.com\r\n');
  // the source gives no headcount by domain, so set it the way an enriched org would carry it
  const origSearch = source.searchPeople;
  source.searchPeople = async (o, filters, opts) => { Object.assign(o, orgs[o.domain] || {}); return origSearch(o, filters, opts); };
  const { rows } = await jobs.runJob({ source, fileBuffer: csv, filename: 'c.csv', fetchImpl: async () => { throw new Error('no network'); }, params: { locations: [], industries: [], icpKeywords: ['IT Head'], priorities: null, peoplePerCompany: 3, resolve: 'none', exclude: ['consultants', 'agencies'], companySize: null } });
  const byCo = (n) => rows.filter((x) => x.company === n);
  assert.deepStrictEqual(byCo('Good').map((x) => x.name), ['Asha Rao'], 'the consultant is left out');
  assert.ok(rows.length >= 3);

  // ---- brief: size and exclusions come out in the form the run takes; Claude fills gaps
  let p = await brief.understand('IT heads at logistics companies in India with 50-1000 employees, no consultants or agencies');
  assert.strictEqual(p.size, '50-1000');
  assert.strictEqual(p.excludeText, 'consultants, agencies');
  assert.ok(!/noted only/.test(JSON.stringify(p.understood)));
  client = fakeClient(() => ({ industries: [], regions: ['Germany'], buyer_functions: ['safety'], seniority: ['top'], titles: [], people_per_company: null }));
  p = await brief.understand('We help companies keep their workers from getting hurt on site.', { ai: { client, model: 'claude-opus-5-5' } });
  assert.deepStrictEqual(p.functions, ['safety']);
  assert.deepStrictEqual(p.regions, ['Germany']);
  assert.strictEqual(p.by, 'rules + AI');
  assert.strictEqual(client.calls[0].output_config.format.type, 'json_schema');
  console.log('PASS: AI title reading, company size, not wanted');
})().catch((e) => { console.error('FAIL:', e); process.exit(1); });
