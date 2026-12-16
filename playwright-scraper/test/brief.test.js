// Plain-language brief -> structured ICP.
const assert = require('assert');
const brief = require('../src/brief');
const roles = require('../src/roles');
const { parseIcp, parseGeography } = require('../src/jobs');
const fit = require('../src/fit');

const ids = (p) => p.questions.map((q) => q.id);
const who = (p) => p.understood.find((u) => u.label === 'Who');

(async () => {
  // every designation the builder writes is read back as its own department
  for (const f of Object.keys(brief.NAME)) {
    for (const t of [...(brief.CHIEFS[f] || []), ...brief.headTitles(f), ...brief.managerTitles(f)]) {
      const r = roles.read(t);
      assert.ok(r.confident && r.functions.includes(f), `${t} should read as ${f}`);
    }
  }

  // a complete brief: nothing assumed, nothing asked
  let p = await brief.understand('We sell fleet tracking to logistics companies in South India. Reach the operations and fleet heads, 3 people per company, no consultants.');
  assert.deepStrictEqual(p.functions, ['operations', 'fleet']);
  assert.deepStrictEqual(p.regions, ['South India']);
  assert.deepStrictEqual(p.industries, ['Logistics']);
  assert.strictEqual(p.peoplePerCompany, 3);
  assert.deepStrictEqual(p.exclude, ['consultants']);
  assert.deepStrictEqual(ids(p), []);
  assert.strictEqual(p.groups.length, 1);
  assert.ok(p.groups[0].titles.includes('Head of Fleet') && p.groups[0].titles.includes('COO'));
  assert.ok(!p.groups[0].titles.some((t) => /manager/i.test(t) && !/^GM /.test(t)), 'heads only: no managers');
  assert.ok(!who(p).assumed);
  // the output runs through the parsers the job already uses
  const icp = parseIcp(p.icp);
  assert.deepStrictEqual(icp.industries, ['Logistics']);
  assert.ok(icp.keywords.includes('Fleet Head'));
  assert.ok(parseGeography(p.geography).includes('Tamil Nadu, India'));
  const role = fit.roleOf(p.groups[0].titles, 'Priority 1');
  assert.deepStrictEqual(role.functions.slice().sort(), ['fleet', 'operations']);

  // what is sold is not who buys: the department is guessed, marked and asked
  p = await brief.understand('We make payroll software for SMEs.');
  assert.deepStrictEqual(p.functions, ['hr']);
  assert.ok(who(p).assumed);
  assert.deepStrictEqual(ids(p), ['buyer', 'region', 'level']);
  assert.strictEqual(p.groups.length, 2);
  assert.strictEqual(p.companySize.assumed, true);
  // answering a question = adding its sentence and reading again
  const yes = p.questions[0].options[0];
  p = await brief.understand(`${p.text} ${yes.add} People based in India. Decision-makers only.`);
  assert.deepStrictEqual(ids(p), []);
  assert.deepStrictEqual(p.functions, ['hr']);
  assert.deepStrictEqual(p.regions, ['India']);
  assert.strictEqual(p.groups.length, 1);
  assert.ok(!who(p).assumed);

  // the pronoun "it" is not the IT department; "contact us" is not the US
  p = await brief.understand('Can you find it for us? Please contact us. We sell office furniture.');
  assert.deepStrictEqual(p.functions, ['admin']);
  assert.deepStrictEqual(p.regions, []);
  p = await brief.understand('IT heads and CIOs of hospitals in the US and UK with more than 500 employees');
  assert.deepStrictEqual(p.functions, ['it']);
  assert.deepStrictEqual(p.regions, ['US', 'UK']);
  assert.deepStrictEqual(p.industries, ['Healthcare']);
  assert.deepStrictEqual(p.companySize, { min: 500, max: null, assumed: false });
  assert.strictEqual(p.geography, 'US; UK');

  // each department keeps the seniority written next to it
  p = await brief.understand('Plant managers and maintenance heads at automotive factories in Tamil Nadu');
  assert.ok(p.groups[0].titles.includes('Head of Maintenance'));
  assert.ok(!p.groups[0].titles.includes('Head of Operations'));
  assert.ok(p.groups[1].titles.includes('Operations Manager') && p.groups[1].titles.includes('Plant Manager'));
  assert.ok(!p.groups[1].titles.includes('Maintenance Manager'));

  // founders; managers only; anywhere; nothing to go on
  p = await brief.understand('Founders of startups in Bangalore');
  assert.ok(p.owners && p.groups[0].titles.includes('Founder'));
  assert.deepStrictEqual(p.regions, ['Bengaluru, India']);
  p = await brief.understand('people who run procurement in manufacturing companies worldwide. managers only');
  assert.deepStrictEqual(p.groups.map((g) => g.label), ['Managers']);
  assert.deepStrictEqual(ids(p), []);
  p = await brief.understand('We want more customers.');
  assert.strictEqual(p.ready, false);
  assert.strictEqual(p.icp, '');
  assert.ok(ids(p).includes('buyer'));
  p = await brief.understand('');
  assert.strictEqual(p.ready, false);

  // AI reading: fills only what the rules left empty, through the same readers
  const calls = [];
  const fake = (reply) => async (url, opts) => { calls.push(JSON.parse(opts.body)); return { ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify(reply) } }] }) }; };
  const llm = { apiKey: 'k', model: 'm' };
  p = await brief.understand('We help companies keep their workers from getting hurt on site, across the Emirates.', { llm, fetchImpl: fake({ buyer_functions: ['safety', 'wizardry'], regions: ['Mars', 'France'], seniority: ['top'], titles: ['EHS Head', 'Wizard', 'Safety Intern'], industries: ['Construction'] }) });
  assert.strictEqual(calls.length, 1);
  assert.deepStrictEqual(p.functions, ['safety']);
  assert.deepStrictEqual(p.regions, ['UAE'], 'the region the user wrote wins over the AI');
  assert.ok(p.groups[0].titles.includes('EHS Head') && !p.groups[0].titles.includes('Wizard') && !p.groups.some((g) => g.titles.includes('Safety Intern')));
  assert.strictEqual(p.by, 'rules + AI');
  assert.ok(p.aiFilled.includes('department'));
  // a failing AI call leaves the rule reading intact
  p = await brief.understand('IT heads in India', { llm, fetchImpl: async () => ({ ok: false, status: 500 }) });
  assert.deepStrictEqual(p.functions, ['it']);
  assert.strictEqual(p.by, 'rules');
  console.log('PASS: plain-language brief');
})().catch((e) => { console.error('FAIL:', e); process.exit(1); });
