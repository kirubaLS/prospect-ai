// Title reader and ICP fit scoring.
const assert = require('assert');
const roles = require('../src/roles');
const fit = require('../src/fit');
const jobs = require('../src/jobs');
const sources = require('../src/sources');

(async () => {
  // --- the reader: same meaning, different words ---
  const lf = (t) => { const r = roles.read(t); return [r.level, r.functions.join('+'), r.confident]; };
  for (const t of ['Head - IT', 'GM IT', 'IT Head', 'Head of Information Technology', 'General Manager (IT)', 'Director - Technology']) assert.deepStrictEqual(lf(t), [4, 'it', true], t);
  assert.deepStrictEqual(lf('DGM (Information Technology)'), [3, 'it', true]);
  assert.deepStrictEqual(lf('AGM - Finance & Accounts'), [3, 'finance', true]);
  assert.deepStrictEqual(lf('AVP Finance'), [3, 'finance', true], 'Indian AVP sits below VP');
  assert.deepStrictEqual(lf('Sr. Vice President - Operations'), [5, 'operations', true]);
  assert.deepStrictEqual(lf('Sr. GM - IT & Admin'), [4, 'it+admin', true]);
  assert.deepStrictEqual(lf('CFO'), [6, 'finance', true]);
  assert.deepStrictEqual(lf('Chief Information Officer'), [6, 'it', true]);
  assert.deepStrictEqual(lf('Founder & CEO'), [7, 'general_management', true]);
  assert.deepStrictEqual(lf('Managing Director'), [6, 'general_management', true]);
  assert.deepStrictEqual(lf('Assistant Manager - HR'), [1, 'hr', true], 'assistant manager is not a manager');
  assert.deepStrictEqual(lf('Deputy Head of IT'), [3, 'it', true]);
  assert.deepStrictEqual(lf('Chief Manager - Accounts'), [3, 'finance', true], 'a bank "Chief Manager" is not C-level');
  assert.deepStrictEqual(lf('Purchase Manager'), [2, 'procurement', true]);
  assert.deepStrictEqual(lf('Fleet Maintenance Manager'), [2, 'fleet+maintenance', true]);
  assert.strictEqual(roles.read('Software Developer').confident, false, 'no seniority word: not matched by role');
  assert.strictEqual(roles.read('Consultant').confident, false);
  assert.strictEqual(roles.read('').confident, false);
  assert.strictEqual(roles.describe(roles.read('GM IT')), 'IT, Head / Director level');
  assert.strictEqual(roles.read('GM IT'), roles.read('GM IT'), 'readings are cached');
  console.log('PASS: title reader');

  // --- a priority group becomes a role ---
  const group = ['IT Head', 'Head of IT', 'IT Manager'];
  const role = fit.roleOf(group, 'Priority 1');
  assert.deepStrictEqual(role, { label: 'Priority 1', functions: ['it'], ranges: { it: [2, 4] }, minLevel: 2, maxLevel: 4 });
  assert.strictEqual(fit.describeRole(role), 'IT, Manager to Head / Director');
  assert.strictEqual(fit.roleOf(['Consultant', 'Advisor']), null, 'unreadable titles give no role');

  // --- scoring ---
  const s = (title, employees) => jobs.fitOf(title, { titles: group, role, label: 'Priority 1' }, employees);
  assert.deepStrictEqual([s('IT Head').kind, s('IT Head').fit], ['exact', 100]);
  assert.deepStrictEqual([s('GM - Information Technology').kind, s('GM - Information Technology').fit], ['role', 85], 'unlisted wording, same role');
  assert.match(s('GM - Information Technology').reason, /reads as IT, Head \/ Director level; same function and level as Priority 1 lists IT, Manager to Head \/ Director/);
  assert.deepStrictEqual([s('DGM IT').kind, s('DGM IT').fit], ['role', 85]);
  assert.deepStrictEqual([s('Vice President - Technology').kind, s('Vice President - Technology').fit], ['role', 75], 'one level above still decides');
  assert.match(s('CIO').reason, /more than one level above/);
  assert.match(s('Assistant Manager IT').reason, /excluded kind of title/, 'exclusions come first');
  assert.match(s('IT Trainee').reason, /excluded/);
  assert.match(s('Finance Head').reason, /different function/);
  assert.strictEqual(s('Finance Head').kind, 'none');
  assert.match(s('Technology Consultant').reason, /too unclear to match by role/);
  assert.strictEqual(s('Founder & CEO').kind, 'none', 'company size unknown: the founder is not the IT role');
  assert.deepStrictEqual([s('Founder & CEO', 30).kind, s('Founder & CEO', 30).fit], ['role', 70], 'at 30 people the founder decides');
  assert.strictEqual(s('Founder & CEO', 5000).kind, 'none');
  // without a role only the listed words count (the previous behaviour)
  assert.strictEqual(jobs.fitOf('GM - Information Technology', { titles: group }).kind, 'none');
  assert.strictEqual(jobs.fitOf('Sr. IT Manager', { titles: group }).kind, 'exact');
  const junior = fit.roleOf(['IT Head', 'CIO'], 'P1');
  assert.match(jobs.fitOf('IT Manager', { titles: ['IT Head', 'CIO'], role: junior, label: 'P1' }).reason, /too junior/);
  // a mixed group keeps a separate seniority range per function
  const mixedTitles = ['CIO', 'IT Head', 'Finance Manager'];
  const mixed = fit.roleOf(mixedTitles, 'P1');
  assert.deepStrictEqual(mixed.ranges, { it: [4, 6], finance: [2, 2] });
  assert.strictEqual(fit.describeRole(mixed), 'IT, Head / Director to C-level; Finance, Manager');
  const m = (t) => jobs.fitOf(t, { titles: mixedTitles, role: mixed, label: 'P1' });
  assert.match(m('IT Manager').reason, /P1 lists IT, Head \/ Director to C-level - too junior/, 'a listed Finance Manager does not let an IT Manager in');
  assert.strictEqual(m('Senior Manager - Finance').fit, 75);
  assert.match(m('CFO').reason, /P1 lists Finance, Manager - more than one level above/);
  assert.strictEqual(m('Head - IT & Finance').fit, 85, 'two functions: the better fit counts');
  console.log('PASS: fit scoring');

  // --- in a job: role fits are used on the wider pass, in priority order ---
  const people = [
    { apolloId: 'a', name: 'Asha Rao', firstName: 'Asha', title: 'GM - Information Technology', seniority: 'director', departments: [], profileUrl: 'https://www.linkedin.com/in/a', location: 'Chennai, India', company: 'Acme' },
    { apolloId: 'b', name: 'Bala K', firstName: 'Bala', title: 'Finance Head', seniority: 'head', departments: [], profileUrl: 'https://www.linkedin.com/in/b', location: 'Chennai, India', company: 'Acme' },
    { apolloId: 'c', name: 'Chitra M', firstName: 'Chitra', title: 'Purchase Manager', seniority: 'manager', departments: [], profileUrl: 'https://www.linkedin.com/in/c', location: 'Chennai, India', company: 'Acme' },
    { apolloId: 'd', name: 'Dev S', firstName: 'Dev', title: 'Assistant Manager IT', seniority: 'manager', departments: [], profileUrl: 'https://www.linkedin.com/in/d', location: 'Chennai, India', company: 'Acme' }
  ];
  const db = sources.defineSource({ name: 'db', newLedger: () => ({}), searchPeople: async (org, f) => {
    // like a real database: exact search returns the listed titles; the "similar" search returns related people in that function
    const listed = (p) => (f.titles || []).some((t) => p.title.toLowerCase().includes(t.toLowerCase()));
    const related = (p) => (f.titles || []).some((t) => /IT/.test(t)) ? /IT|Information|Finance/.test(p.title) : listed(p);
    const got = people.filter(f.includeSimilar === false ? listed : related);
    return { total: got.length, people: got };
  } });
  const csv = Buffer.from('Company Name,Website\nAcme,https://acme.example\n');
  const params = { locations: ['India'], industries: [], icpKeywords: ['IT Head', 'Head of IT', 'Purchase Manager'], priorities: [['IT Head', 'Head of IT'], ['Purchase Manager']], peoplePerCompany: 4, resolve: 'none' };
  const strict = await jobs.runJob({ source: db, fileBuffer: csv, filename: 'c.csv', params });
  assert.deepStrictEqual(strict.rows.map((r) => r.name), ['Chitra M'], 'listed designations only: the GM - IT is missed');
  const wide = await jobs.runJob({ source: db, fileBuffer: csv, filename: 'c.csv', params: { ...params, roleMatching: true } });
  assert.deepStrictEqual(wide.rows.map((r) => [r.name, r.match, !!r.roleMatch]), [['Asha Rao', 'Priority 1', true], ['Chitra M', 'Priority 2', false]], 'role fit for Priority 1 ranks before a listed Priority 2; other functions and deputies never appear');
  const out = jobs.toCsv(wide.rows);
  assert.match(out.split('\r\n')[0], /Designation,Buying Role,ICP Fit,Fit Reason,Designation Source/);
  assert.match(out, /GM - Information Technology,IT decision-maker,85,/);
  assert.match(out, /Purchase Manager,Procurement manager,100,/);
  // the LinkedIn re-check accepts a role-consistent title and still rejects another function
  const asha = { ...wide.rows[0] };
  assert.strictEqual(jobs.verifyTitle(asha, 'Head - IT & Systems', 'LinkedIn profile'), true);
  assert.strictEqual(jobs.verifyTitle(asha, 'Head - Finance', 'LinkedIn profile'), false);
  assert.match(asha.rejected, /Head - Finance/);
  console.log('PASS: role fit in a job');
})().catch((err) => { console.error('FAIL:', err.stack || err.message); process.exit(1); });
