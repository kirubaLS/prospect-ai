// The search engine: settings, the automation rounds and the tasks a worker
// runs. No HTTP here, so the same code serves the web process and the workers.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const logger = require('./logger');
const { stampRow, pickOrder, parseSize, learnTitles, runJob, parseGeography, parseIcp, findPeople, resolvePeople, applyProfileFacts, disqualified, personKey, sortRowsByActivity } = require('./jobs');
const { parseCompaniesFile } = require('./files');
const llm = require('./llm');
const ai = require('./ai');
const { resolveMode } = require('./brand');
const { providersFromEnv } = require('./websearch');
const { sourceFromEnv } = require('./sources');
const costs = require('./costs');
const activity = require('./activity');
const verify = require('./verify');
const exclusions = require('./exclusions');

// The people-data source every job uses (PEOPLE_SOURCE, default apollo); null when its key is missing.
const PEOPLE_SOURCE = sourceFromEnv();
// USD per unit of usage (COST_RATES overrides the estimates in costs.js).
const COST_RATES = costs.ratesFromEnv();
// Also accept people whose title is not listed but reads as the same function
// and seniority as a priority group (ROLE_MATCHING=0 keeps to listed titles only).
const ROLE_MATCHING = process.env.ROLE_MATCHING !== '0';
// How people are chosen for a company: 'coverage' keeps one of each buying role
// first (best score first); PICKER=priority keeps them in priority-list order.
const PICKER = process.env.PICKER === 'priority' ? 'priority' : 'coverage';
// Web research for companies the people source leaves short: at most this many
// search queries per company (0 turns it off).
const RESEARCH_MAX_SEARCHES = Math.max(0, parseInt(process.env.RESEARCH_MAX_SEARCHES ?? '3', 10) || 0);
const PROJECTS_DIR = process.env.PROJECTS_DIR || path.resolve(__dirname, '..', '..', 'projects');
const MAX_QUEUED = 10;
const MAX_PEOPLE_PER_COMPANY = 25;
const SEARCH_PROVIDERS = providersFromEnv();
const APIFY = activity.configFromEnv();
const LLM = llm.configFromEnv(); // Groq designation expansion (optional)
const AI = ai.configFromEnv(); // main AI model: reads unclear designations and customer descriptions
const AUTO_MAX_ROUNDS = 10; // pool mode keeps drawing batches until the reserve is empty or this many rounds

function presets() {
  try {
    return fs
      .readdirSync(PROJECTS_DIR, { withFileTypes: true })
      .filter((d) => d.isDirectory() && fs.existsSync(path.join(PROJECTS_DIR, d.name, 'config.json')))
      .map((d) => {
        const c = JSON.parse(fs.readFileSync(path.join(PROJECTS_DIR, d.name, 'config.json'), 'utf8'));
        const industries = (c.prescreen && c.prescreen.industriesAnyOf) || [];
        return {
          slug: d.name,
          name: c.name || d.name,
          geography: (c.personLocations || []).join('; '),
          icp: (industries.length ? industries.join(', ') + '; ' : '') + (c.titlePriorities ? c.titlePriorities.map((g) => g.titles.join(', ')).join(' > ') : (c.titleKeywords || []).join(', ')),
          peoplePerCompany: c.targetPerCompany || 4,
          activityCheck: !!c.activityCheck,
          activityScheme: c.activityScheme || 'standard',
          activityMaxItems: c.activityMaxItems || null,
          activityAutoFill: !!c.activityAutoFill,
          auto: c.auto !== false,
          candidatePool: c.candidatePool || 7,
          autoRounds: c.autoRounds || 2
        };
      });
  } catch (err) {
    logger.warn(`Could not read presets from ${PROJECTS_DIR}: ${err.message}`);
    return [];
  }
}

function presetBySlug(slug) {
  if (!slug || !/^[\w-]+$/.test(slug)) return null;
  return presets().find((p) => p.slug === slug) || null;
}

const sameCompanyAs = (row) => (r) => r.company === row.company && r.companyWebsite === row.companyWebsite && r.companyUrl === row.companyUrl;

function applyActivityResult(job, row, a) {
  if (!a) return;
  applyProfileFacts(row, a, (job.progress && job.progress.apollo) || null);
  const prog = (job.activity && job.activity.progress) || null;
  if (prog && a.label) { prog.total = (prog.total || 0) + 1; prog.done = (prog.done || 0) + 1; const k = String(a.label).toLowerCase(); if (k in prog) prog[k]++; }
}

const companyKey = (r) => `${r.company}|${r.companyWebsite}|${r.companyUrl}`;
const poolLeft = (job, key) => ((job.pools && job.pools[key]) || []).length;

// The next `n` people for a company. In pool mode the job already holds every
// Apollo match for the company (all priorities, AI-expanded designations) in
// job.pools[key]; the next batch is taken from there and only then resolved
// (web search for the LinkedIn URL), so nothing is spent on people that are
// never looked at. Without a pool (older jobs, non-auto runs) Apollo is
// searched again with everyone seen so far excluded.
async function nextCandidates(job, key, org, n, exclude) {
  const ledger = job.progress.apollo || null;
  const opts = { exclude, ...(ledger ? { ledger } : {}) };
  if (job.pools && job.pools[key]) {
    const pool = job.pools[key];
    const people = [];
    while (pool.length && people.length < n) {
      const batch = [];
      while (pool.length && batch.length < n - people.length) { const p = pool.shift(); if (!exclude.has(personKey(p))) batch.push(p); }
      if (!batch.length) break;
      people.push(...notSkipped(job, await resolvePeople(PEOPLE_SOURCE, org, batch, job.params, opts))); // rejected (non-ICP on LinkedIn) and skipped people are not returned, so draw again
    }
    logger.info(`Job ${job.id}: ${org.name}: ${people.length} taken from the reserve, ${pool.length} left`);
    return people;
  }
  return notSkipped(job, await findPeople(PEOPLE_SOURCE, org, { ...job.params, peoplePerCompany: n }, opts));
}
// People on the do-not-contact list, or already in the workspace's earlier searches, never enter a search.
function notSkipped(job, people) {
  const f = exclusions.filterPeople(job._skip, people);
  if (f.dropped && job.progress) job.progress.alreadyHad = (job.progress.alreadyHad || 0) + f.dropped;
  return f.keep;
}

// Remove job.rows[idx] (remembered so it never comes back) and, unless
// replace is false, search that company once more for someone new. With
// awaitActivity the newcomer's label is fetched before returning; otherwise
// it is fetched in the background when the job already carries labels.
async function removeAndReplace(job, idx, { replace = true, awaitActivity = false } = {}) {
  const row = job.rows[idx];
  if (!row || row.companyStatus !== 'Found' || !row.name) throw new Error('no such person row');
  const same = sameCompanyAs(row);
  job.removed = job.removed || [];
  job.removed.push({ company: row.company, name: row.name, title: row.title, profileUrl: row.profileUrl, key: personKey(row) });
  job.rows.splice(idx, 1);
  job.progress.prospects = Math.max(0, (job.progress.prospects || 0) - 1);
  if (!replace) { logger.info(`Job ${job.id}: deleted ${row.name} (${row.company}), no replacement`); return { row, replacement: null, message: `${row.name} deleted` }; }
  const exclude = new Set([...job.removed.filter((r) => r.company === row.company).map((r) => r.key), ...job.rows.filter((r) => same(r) && r.name).map(personKey)]);
  const org = { id: row.apolloOrgId || null, domain: row.apolloDomain || null, name: row.company, industry: row.industry || '', employees: row.employees ?? null };
  if (!org.id && !org.domain) return { row, replacement: null, message: 'removed; cannot search again for this company (no company id or domain on the row)' };
  const people = await nextCandidates(job, companyKey(row), org, 1, exclude);
  const p = people[0] || null;
  if (!p) { logger.info(`Job ${job.id}: removed ${row.name} (${row.company}); no one left in Apollo`); return { row, replacement: null, message: `${row.name} removed; no one else in the database matches this company's geography/ICP` }; }
  const companyBits = Object.fromEntries(Object.entries(row).filter(([k]) => ['company', 'companyUrl', 'companyWebsite', 'companyStatus', 'apolloOrg', 'apolloOrgId', 'apolloDomain', 'industry', 'employees', 'hq'].includes(k)));
  const after = job.rows.map((r, i) => (same(r) ? i : -1)).filter((i) => i >= 0).pop();
  const at = after == null ? Math.min(idx, job.rows.length) : after + 1;
  const replacement = { ...companyBits, ...p, note: p.note || '', replaced: row.name };
  job.rows.splice(at, 0, replacement);
  job.progress.prospects = (job.progress.prospects || 0) + 1;
  logger.info(`Job ${job.id}: removed ${row.name} (${row.company}); replacement: ${p.name} (${p.title})`);
  const wantLabel = job.params.activityCheck && APIFY.configured && job.activity && replacement.profileUrl;
  if (wantLabel) {
    replacement.activityPending = true;
    const check = activity.runActivityCheck(APIFY, [replacement], { scheme: job.params.activityScheme, maxItems: job.params.activityMaxItems })
      .then(({ results }) => applyActivityResult(job, replacement, results[0]))
      .catch((err) => { replacement.activityReason = `activity check failed: ${err.message}`; })
      .finally(() => { delete replacement.activityPending; sortRowsByActivity(job.rows); });
    if (awaitActivity) await check;
  }
  return { row, replacement, message: `${row.name} removed; ${p.name} (${p.title}) added` };
}

// Sharp-style auto fill: a company must end with `want` HIGH/MEDIUM people.
// LOW (then Unknown) people are swapped for new matches, each labelled on
// arrival, until the target is met, Apollo runs out, or the attempt cap hits.
const AUTOFILL_MAX_SWAPS = 6;
const isGood = (r) => !disqualified(r) && ['high', 'medium'].includes(String(r.activity || '').toLowerCase());
async function autoFill(job) {
  const want = job.params.peoplePerCompany;
  const stats = { companies: 0, swapped: 0, filled: 0, exhausted: 0 };
  job.activity.progress.autofill = stats;
  const keys = [...new Set(job.rows.filter((r) => r.companyStatus === 'Found' && r.name).map((r) => `${r.company}|${r.companyWebsite}|${r.companyUrl}`))];
  for (const key of keys) {
    if (job.activity.stopRequested) break;
    const rowsOf = () => job.rows.filter((r) => `${r.company}|${r.companyWebsite}|${r.companyUrl}` === key && r.companyStatus === 'Found' && r.name);
    let swaps = 0;
    stats.companies++;
    while (rowsOf().filter(isGood).length < want && swaps < AUTOFILL_MAX_SWAPS && !job.activity.stopRequested) {
      const weak = rowsOf().find((r) => String(r.activity || '').toLowerCase() === 'low') || rowsOf().find((r) => !isGood(r) && !r.activityPending);
      if (!weak) break; // nothing left to swap: fewer than `want` people in Apollo
      const idx = job.rows.indexOf(weak);
      job.activity.progress.current = `${weak.company}: swapping ${weak.name} (${weak.activity || 'no label'})`;
      swaps++; stats.swapped++;
      let res;
      try { res = await removeAndReplace(job, idx, { replace: true, awaitActivity: true }); } catch (err) { logger.warn(`autofill ${weak.company}: ${err.message}`); break; }
      if (!res.replacement) { stats.exhausted++; break; }
    }
    if (rowsOf().filter(isGood).length >= want) stats.filled++;
  }
  job.activity.progress.current = '';
  logger.info(`Job ${job.id} autofill: ${stats.swapped} swaps over ${stats.companies} companies; ${stats.filled} reached ${want} HIGH/MEDIUM, ${stats.exhausted} ran out of people`);
}

// ---- single-click automation ----
// Round 1: the job itself fetched `candidatePool` people per company (priority
// order, strict ICP). Label them; keep `finalTarget` HIGH/MEDIUM (HIGH first).
// Short company: fetch `candidatePool` more (everyone seen so far excluded, so
// the search moves on to the remaining priorities), label the newcomers, and
// judge again. After `autoRounds` rounds a short company keeps its good people,
// drops the rest, and waits for a human to press "Next round".
const foundRows = (job, key) => job.rows.filter((r) => companyKey(r) === key && r.companyStatus === 'Found' && r.name);
const labelRank = (r) => (String(r.activity || '').toLowerCase() === 'high' ? 0 : 1);

async function labelRows(job, people) {
  if (!people.length || !APIFY.configured) return;
  for (const p of people) p.activityPending = true;
  try {
    const { results } = await activity.runActivityCheck(APIFY, people, { onProgress: (st) => { job.activity.progress.current = `labelling ${st.done}/${people.length}`; }, shouldStop: () => job.activity.stopRequested, scheme: job.params.activityScheme, maxItems: job.params.activityMaxItems });
    await learnTitles(results.map((a) => a && a.currentTitle), job.params, { ledger: job.progress.apollo }); // unclear LinkedIn designations are read by AI before the re-check
    people.forEach((p, i) => applyActivityResult(job, p, results[i]));
  } finally { for (const p of people) delete p.activityPending; }
}

async function fetchMore(job, key, n) {
  const ref = foundRows(job, key)[0] || job.rows.find((r) => companyKey(r) === key);
  if (!ref) return [];
  const org = { id: ref.apolloOrgId || null, domain: ref.apolloDomain || null, name: ref.company, industry: ref.industry || '', employees: ref.employees ?? null };
  if (!org.id && !org.domain) return [];
  job.removed = job.removed || [];
  const exclude = new Set([...job.removed.filter((r) => r.company === ref.company).map((r) => r.key), ...foundRows(job, key).map(personKey)]);
  const people = await nextCandidates(job, key, org, n, exclude);
  if (!people.length) return [];
  const bits = Object.fromEntries(Object.entries(ref).filter(([k]) => ['company', 'companyUrl', 'companyWebsite', 'apolloOrg', 'apolloOrgId', 'apolloDomain', 'industry', 'employees', 'hq'].includes(k)));
  const last = job.rows.map((r, i) => (companyKey(r) === key ? i : -1)).filter((i) => i >= 0).pop();
  const fresh = people.map((p) => ({ ...bits, companyStatus: 'Found', ...p, note: p.note || '', round: job.auto.round }));
  // a company that had "No people found" now has people: drop the placeholder
  if (ref.companyStatus !== 'Found') {
    // "No people found" was never counted as found; a "Not filled" placeholder already was
    if (ref.companyStatus === 'No people found') { job.progress.noPeople = Math.max(0, (job.progress.noPeople || 0) - 1); job.progress.found++; }
    job.rows.splice(job.rows.indexOf(ref), 1, ...fresh);
  }
  else job.rows.splice(last + 1, 0, ...fresh);
  job.progress.prospects = (job.progress.prospects || 0) + fresh.length;
  return fresh;
}

function dropRows(job, rows, why) {
  job.removed = job.removed || [];
  for (const r of rows) {
    const i = job.rows.indexOf(r);
    if (i < 0) continue;
    job.removed.push({ company: r.company, name: r.name, title: r.title, profileUrl: r.profileUrl, key: personKey(r), why });
    job.rows.splice(i, 1);
    job.progress.prospects = Math.max(0, (job.progress.prospects || 0) - 1);
  }
}

// Decide one company. Returns 'filled' or 'short'.
function judgeCompany(job, key) {
  const target = job.params.finalTarget;
  const rows = foundRows(job, key);
  // Which good people to keep: one of each buying role first, best score first;
  // without the picker, HIGH before MEDIUM in the order found.
  const inOrder = rows.filter(isGood).sort((x, y) => job.rows.indexOf(x) - job.rows.indexOf(y));
  const good = job.params.picker === 'coverage' ? pickOrder(inOrder, { annotate: true }) : inOrder.sort((x, y) => labelRank(x) - labelRank(y) || job.rows.indexOf(x) - job.rows.indexOf(y));
  const comp = job.auto.companies[key] || (job.auto.companies[key] = { company: rows[0] ? rows[0].company : key, rounds: 0, good: 0 });
  comp.good = good.length;
  for (const r of rows) { delete r.needsRound; delete r.autoNote; }
  if (good.length >= target) {
    const keep = new Set(good.slice(0, target));
    dropRows(job, rows.filter((r) => !keep.has(r)), job.params.picker === 'coverage' ? 'not among the people chosen to cover the buying roles' : 'not among the top HIGH/MEDIUM');
    for (const r of foundRows(job, key)) if (disqualified(r)) dropRows(job, [r], disqualified(r));
    comp.state = 'filled';
    for (const r of foundRows(job, key)) r.autoNote = `${target}/${target} HIGH/MEDIUM after round ${comp.rounds}`;
  } else {
    comp.state = 'short';
  }
  return comp.state;
}

async function autoStage(job, { fromRound, toRound, onlyKey = null }) {
  job.auto = job.auto || { round: 0, stage: '', companies: {} };
  job.activity = job.activity || { status: 'running', startedAt: new Date().toISOString(), finishedAt: null, progress: { total: 0, done: 0, high: 0, medium: 0, low: 0, unknown: 0, failed: 0, scheme: job.params.activityScheme, autofill: null }, stopRequested: false };
  job.activity.status = 'running'; job.activity.stopRequested = false;
  job.status = 'automating';
  // companies with people, plus short ones whose only row is now a "Not filled" placeholder
  const keys = onlyKey ? [onlyKey] : [...new Set([...job.rows.filter((r) => r.companyStatus === 'Found' && r.name).map(companyKey), ...Object.entries(job.auto.companies).filter(([, c]) => c.state === 'short').map(([k]) => k)])];
  try {
    for (let round = fromRound; round <= toRound; round++) {
      if (job.stopRequested || job.activity.stopRequested) break;
      job.auto.round = round;
      let pending = keys.filter((k) => !job.auto.companies[k] || job.auto.companies[k].state !== 'filled');
      if (round > 1) pending = pending.filter((k) => !(job.auto.companies[k] && job.auto.companies[k].exhausted));
      if (!pending.length) break;
      if (round > 1) {
        job.auto.stage = `round ${round}: fetching ${job.params.candidatePool} more for ${pending.length} short compan${pending.length === 1 ? 'y' : 'ies'}`;
        for (const k of pending) {
          if (job.stopRequested) break;
          const comp = job.auto.companies[k];
          job.activity.progress.current = `${comp ? comp.company : k}: searching further priorities`;
          try { const got = await fetchMore(job, k, job.params.candidatePool); if (!got.length && comp) comp.exhausted = true; } catch (err) { logger.warn(`auto round ${round} ${k}: ${err.message}`); }
        }
      }
      job.auto.stage = `round ${round}: LinkedIn activity`;
      const toLabel = job.rows.filter((r) => pending.includes(companyKey(r)) && r.companyStatus === 'Found' && r.profileUrl && !r.activity);
      await labelRows(job, toLabel);
      job.auto.stage = `round ${round}: judging`;
      for (const k of pending) { const c = job.auto.companies[k] || (job.auto.companies[k] = { company: k.split('|')[0], rounds: 0, good: 0 }); c.rounds = round; judgeCompany(job, k); }
    }
    // after the allowed rounds: short companies keep their good people, lose the rest, and wait for a human
    for (const k of keys) {
      const c = job.auto.companies[k];
      if (!c || c.state !== 'short') continue;
      const rows = foundRows(job, k);
      const sample = rows[0] || job.rows.find((r) => companyKey(r) === k) || {};
      const bits = Object.fromEntries(Object.entries(sample).filter(([kk]) => ['company', 'companyUrl', 'companyWebsite', 'apolloOrg', 'apolloOrgId', 'apolloDomain', 'industry', 'employees', 'hq'].includes(kk)));
      dropRows(job, rows.filter((r) => !isGood(r)), 'LOW/Unknown after the automatic rounds');
      const left = foundRows(job, k);
      c.needsRound = c.rounds + 1;
      if (job.pools && job.pools[k] && !poolLeft(job, k)) c.exhausted = true;
      const msg = c.exhausted ? `${c.good}/${job.params.finalTarget} HIGH/MEDIUM - every match for this geography/ICP (all priorities) has been checked` : `${c.good}/${job.params.finalTarget} HIGH/MEDIUM after ${c.rounds} round${c.rounds === 1 ? '' : 's'} - ${poolLeft(job, k)} more in reserve; press Next round to check the next batch`;
      if (left.length) for (const r of left) { r.autoNote = msg; r.needsRound = c.exhausted ? 0 : c.needsRound; }
      else {
        const ref = job.rows.find((r) => companyKey(r) === k);
        if (ref) { ref.companyStatus = 'Not filled'; ref.name = 'Not filled'; ref.title = ''; ref.location = ''; ref.profileUrl = ''; ref.activity = ''; ref.note = msg; ref.needsRound = c.exhausted ? 0 : c.needsRound; }
        else job.rows.push({ company: k.split('|')[0], companyWebsite: k.split('|')[1], companyUrl: k.split('|')[2], ...bits, companyStatus: 'Not filled', name: 'Not filled', note: msg, needsRound: c.exhausted ? 0 : c.needsRound });
      }
    }
    job.auto.stage = 'done';
  } catch (err) {
    job.auto.stage = `failed: ${err.message}`;
    logger.error(`Job ${job.id} automation failed: ${err.message}`);
  } finally {
    job.status = job.stopRequested ? 'stopped' : 'done';
    job.activity.status = job.activity.stopRequested ? 'stopped' : 'done';
    job.activity.finishedAt = new Date().toISOString();
    job.activity.progress.current = '';
    sortRowsByActivity(job.rows);
    const cs = Object.values(job.auto.companies);
    logger.info(`Job ${job.id} automation: round ${job.auto.round}; ${cs.filter((c) => c.state === 'filled').length} filled, ${cs.filter((c) => c.state === 'short').length} short`);
  }
}

// ---- Jobs as stored records and queued tasks ----

// Settings that hold keys or model names: never stored, put back when a job is opened.
const secrets = () => ({ llm: LLM, searchProviders: SEARCH_PROVIDERS.map((p) => ({ ...p })), ai: AI.configured ? AI : null });

// Figures shown in lists, kept with the job so a list never loads every row.
function summarize(job) {
  return { rows: job.rows.length, cost: costs.summarize((job.progress && job.progress.apollo) || null, job.rows, COST_RATES) };
}

function publicJob(j, ahead = null) {
  const sum = j._light && j.summary ? j.summary : summarize(j);
  return {
    id: j.id,
    project: j.project || null,
    client: j.client || null,
    ahead: j.taskStatus === 'queued' ? ahead : null,
    activity: j.activity ? { status: j.activity.status, progress: j.activity.progress, error: j.activity.error || null, startedAt: j.activity.startedAt, finishedAt: j.activity.finishedAt } : null,
    auto: j.auto ? { round: j.auto.round, stage: j.auto.stage, short: Object.values(j.auto.companies).filter((c) => c.state === 'short').length, filled: Object.values(j.auto.companies).filter((c) => c.state === 'filled').length, reserve: j.reserveLeft != null && j._light ? j.reserveLeft : Object.values(j.pools || {}).reduce((a, p) => a + p.length, 0) } : null,
    expansions: j.expansionCount || (j.expansions && Object.keys(j.expansions).length) || 0,
    label: j.label,
    filename: j.filename,
    params: { geography: j.paramsText.geography, icp: j.paramsText.icp, peoplePerCompany: j.params.peoplePerCompany, locations: j.params.locations, icpKeywords: j.params.icpKeywords, industries: j.params.industries, priorities: j.params.priorities || null, companySize: j.params.companySize || null, exclude: j.params.exclude || [], resolve: j.params.resolve, activityCheck: !!j.params.activityCheck, activityScheme: j.params.activityScheme || 'standard', activityAutoFill: !!j.params.activityAutoFill, auto: !!j.params.auto, finalTarget: j.params.finalTarget || j.params.peoplePerCompany, candidatePool: j.params.candidatePool || null, autoRounds: j.params.autoRounds || null, searchExhausted: !!j.params.searchExhausted, skipKnown: !!j.params.skipKnown },
    status: j.status,
    queuedAt: j.queuedAt || null,
    startedAt: j.startedAt,
    finishedAt: j.finishedAt,
    progress: j.progress,
    // estimated spend so far and how the rows stand (Verified / Likely / Unverified / Rejected)
    cost: sum.cost,
    error: j.error || null,
    notice: j.notice || null,
    rows: sum.rows
  };
}

// Checks the request and builds the job record plus its first task. Nothing is stored here.
function createJob({ owner = null, workspaceId = 'local', createdBy = null, fileBuffer, filename, project = null, geography, icp, size = '', exclude = '', peoplePerCompany, label, resolve, activityCheck = false, activityScheme = 'standard', activityMaxItems = null, activityAutoFill = false, auto = false, candidatePool = 7, autoRounds = 2, maxCompanies = null, features = null, skipKnown = false }) {
  // `features` (accounts mode) is what the workspace's plan includes; anything else asked for is left out and noted
  const left = [];
  if (features) {
    if (!features.activityCheck) { if (auto || activityCheck) left.push('the LinkedIn activity check'); auto = false; activityCheck = false; activityAutoFill = false; }
    if (!features.filters && (String(size || '').trim() || String(exclude || '').trim())) { left.push('the company size and "not wanted" filters'); size = ''; exclude = ''; }
  }
  const aiOff = !!(features && !features.aiTitles);
  if (!PEOPLE_SOURCE) throw new Error('the people data source is not configured on the server');
  const finalTarget = Math.min(MAX_PEOPLE_PER_COMPANY, Math.max(1, parseInt(peoplePerCompany, 10) || 4));
  // Single-click automation searches a wider pool per company (7 by default),
  // labels them, and keeps `finalTarget` HIGH/MEDIUM people.
  const pool = Math.min(MAX_PEOPLE_PER_COMPANY, Math.max(finalTarget, parseInt(candidatePool, 10) || 7));
  const count = auto ? pool : finalTarget;
  const locations = parseGeography(geography);
  const { industries, keywords, priorities } = parseIcp(icp);
  if (!keywords.length) throw new Error('ICP is empty - list the roles/functions to look for (e.g. "IT, Administration, Procurement, Finance")');
  // Default is always the free path: people search (0 credits) + web search for
  // the LinkedIn URL. Credit-costing enrichment runs only when asked for
  // explicitly; a missing web search key is an error, never a silent switch to credits.
  resolve = resolveMode(resolve); // public names 'enrich' / 'enrich+search'
  resolve = ['search', 'apollo', 'apollo+search', 'none'].includes(resolve) ? resolve : 'search';
  if ((resolve === 'search' || resolve === 'apollo+search') && !SEARCH_PROVIDERS.length) throw new Error('web search is not configured on the server (SERPER_API_KEY, TAVILY_API_KEY, BRAVE_SEARCH_API_KEY or GOOGLE_CSE_API_KEY + GOOGLE_CSE_CX) - choose paid enrichment or none');
  if (maxCompanies) {
    const n = parseCompaniesFile(fileBuffer, filename).length; // also rejects an unreadable file before it is queued
    if (n > maxCompanies) { const err = new Error(`this file has ${n} companies; your plan allows ${maxCompanies} per search - split the file or upgrade`); err.status = 402; throw err; }
  }

  const id = crypto.randomBytes(8).toString('hex');
  const job = {
    id,
    owner,
    workspaceId,
    createdBy,
    project: project ? { slug: project.slug, name: project.name, edited: !!project.edited } : null,
    label: label || filename,
    filename,
    paramsText: { geography, icp },
    pools: {}, // company key -> matches not yet looked at (auto mode)
    expansions: {}, // company key -> [{ priority, added: [...designations] }]
    notice: left.length ? `Not included in your plan, so left out of this search: ${left.join(' and ')}.` : null,
    params: { ...secrets(), ...(aiOff ? { ai: null, aiOff: true } : {}), skipKnown: !!skipKnown, locations, industries, icpKeywords: keywords, priorities, peoplePerCompany: count, resolve, activityCheck: !!activityCheck, activityScheme: ['yard', 'sharp'].includes(activityScheme) ? activityScheme : 'standard', activityMaxItems: parseInt(activityMaxItems, 10) || null, activityAutoFill: !!activityAutoFill && !auto, auto: !!auto, finalTarget, candidatePool: pool, autoRounds: Math.max(1, parseInt(autoRounds, 10) || 2), roleMatching: ROLE_MATCHING, picker: PICKER, companySize: parseSize(size), exclude: String(exclude || '').split(/[,;\n]+/).map((x) => x.trim()).filter((x) => x.length >= 3).slice(0, 20), research: RESEARCH_MAX_SEARCHES > 0 && SEARCH_PROVIDERS.length > 0, researchMaxSearches: RESEARCH_MAX_SEARCHES },
    status: 'queued',
    queuedAt: new Date().toISOString(),
    startedAt: null,
    finishedAt: null,
    progress: { total: 0, done: 0, found: 0, notFound: 0, noPeople: 0, prospects: 0, errors: 0, current: '' },
    rows: [],
    stopRequested: false
  };
  if (resolve === 'apollo' || resolve === 'apollo+search') logger.warn(`Job ${id}: paid enrichment chosen - 1 credit per person`);
  logger.info(`Job ${id} "${job.label}" (workspace ${workspaceId}${project ? `, project ${project.slug}` : ', custom settings'}): ${count}/company, resolve=${resolve}, geography=[${locations.join(' | ') || 'any'}], ICP=${priorities ? priorities.map((g, i) => `P${i + 1}[${g.join(', ')}]`).join(' > ') : `[${keywords.join(', ')}]`}${industries.length ? `, industries=[${industries.join(', ')}]` : ''}`);
  return { job, task: { type: 'run' } };
}

const busy = (job) => !!job.taskStatus;

// The people search for every company in the file. Continues where an
// interrupted run stopped: finished companies are not searched again.
async function taskRun(job, { upload }) {
  if (!job.runDone) {
    const resume = job.startedAt && job.progress && job.progress.done > 0 ? { done: job.progress.done, state: job.progress } : null;
    job.status = 'running';
    job.startedAt = job.startedAt || new Date().toISOString();
    const { state } = await runJob({
      source: PEOPLE_SOURCE,
      fileBuffer: upload,
      filename: job.filename,
      params: job.params,
      onProgress: (s) => { job.progress = { ...s }; },
      shouldStop: () => job.stopRequested,
      rows: job.rows,
      resume,
      avoid: job._skip ? { companyBlocked: (d) => exclusions.companyBlocked(job._skip, d), filterPeople: (people) => exclusions.filterPeople(job._skip, people) } : null,
      onPool: (company, org, pool, expansions) => {
        const key = `${(org && org.name) || company['Company Name'] || ''}|${company.Website || ''}|${company['LinkedIn URL'] || ''}`;
        job.pools[key] = pool;
        if (expansions && expansions.length) job.expansions[key] = expansions;
      }
    });
    job.progress = { ...state };
    job.status = state.fatal ? 'failed' : job.stopRequested ? 'stopped' : 'done';
    if (state.fatal) job.error = state.fatal;
    if (job._shutdown && job.status === 'stopped') return; // the process is going down: another worker continues from here
    job.runDone = true;
  } else if (job.status === 'automating') {
    // interrupted during the labelling rounds: clear half-done marks and run the rounds again
    for (const r of job.rows) delete r.activityPending;
    job.status = 'done';
  }
  if (job.params.auto && job.status === 'done' && APIFY.configured) {
    // with a reserve the rounds continue by themselves until every short company is filled or its reserve is empty
    const rounds = Object.keys(job.pools).length ? Math.max(job.params.autoRounds, AUTO_MAX_ROUNDS) : job.params.autoRounds;
    await autoStage(job, { fromRound: Math.max(1, (job.auto && job.auto.round) || 1), toRound: rounds });
  } else if (job.params.auto && job.status === 'done') {
    job.auto = { round: 0, stage: 'skipped: activity-check tokens missing on the server', companies: {} };
  }
}

// One more automation round for one short company (task.only) or all short ones.
async function taskAuto(job, task) {
  for (const [k, c] of Object.entries((job.auto && job.auto.companies) || {})) if (c.state === 'short' && (!task.only || k === task.only)) delete c.needsRound;
  await autoStage(job, { fromRound: task.round, toRound: task.round, onlyKey: task.only || null });
}

// Who an activity check would cover, and the progress record shown while it waits and runs.
function activityPeople(job, all) {
  const everyone = job.rows.filter((r) => r.companyStatus === 'Found' && r.profileUrl);
  return { everyone, people: all ? everyone : everyone.filter((r) => !r.activity && !r.activityPending) };
}
function beginActivity(job, all) {
  const { everyone, people } = activityPeople(job, all);
  if (!people.length) return { everyone, people };
  const prior = all ? [] : everyone.filter((r) => r.activity);
  const count = (lbl) => prior.filter((r) => String(r.activity || '').toLowerCase() === lbl).length;
  job.activity = { status: 'running', startedAt: new Date().toISOString(), finishedAt: null, progress: { total: everyone.length, done: prior.length, high: count('high'), medium: count('medium'), low: count('low'), unknown: count('unknown'), failed: 0, scheme: job.params.activityScheme, autofill: null, incremental: !all, newPeople: people.length }, stopRequested: false };
  if (all) for (const r of everyone) { r.activity = ''; r.activityReason = ''; r.activityProof = ''; r.activityDate = ''; }
  return { everyone, people };
}

// LinkedIn activity labels for people without one (task.all rechecks everyone).
async function taskActivity(job, task) {
  const { people, everyone } = beginActivity(job, !!task.all);
  const all = !!task.all;
  if (!people.length) { if (job.activity) { job.activity.status = 'done'; job.activity.finishedAt = new Date().toISOString(); } return; }
  logger.info(`Activity check for job ${job.id}: ${people.length}${all ? '' : ' unlabelled'} people`);
  const base = { ...job.activity.progress };
  const merge = (st) => ({ ...base, ...st, total: base.total, done: base.done + (st.done || 0), high: base.high + (st.high || 0), medium: base.medium + (st.medium || 0), low: base.low + (st.low || 0), unknown: base.unknown + (st.unknown || 0) });
  try {
    const { results, state } = await activity.runActivityCheck(APIFY, people, { onProgress: (st) => { job.activity.progress = merge(st); }, shouldStop: () => job.activity.stopRequested || job.stopRequested, scheme: job.params.activityScheme, maxItems: job.params.activityMaxItems });
    await learnTitles(results.map((a) => a && a.currentTitle), job.params, { ledger: job.progress && job.progress.apollo });
    people.forEach((r, i) => { if (results[i]) applyProfileFacts(r, results[i], (job.progress && job.progress.apollo) || null); });
    job.activity.progress = merge(state);
    if (job.params.activityAutoFill && !job.activity.stopRequested && !job.stopRequested) {
      job.activity.status = 'filling';
      await autoFill(job);
    }
    job.activity.status = job.activity.stopRequested || job.stopRequested ? 'stopped' : 'done';
    sortRowsByActivity(job.rows);
  } catch (err) {
    job.activity.status = 'failed'; job.activity.error = err.message;
    logger.error(`Activity check ${job.id} failed: ${err.message}`);
  } finally {
    job.activity.finishedAt = new Date().toISOString();
  }
}

// Runs the job's waiting task to its end. Errors are recorded on the job, never thrown,
// unless the process itself is going down (then the task stays queued for another worker).
async function runTask(job, ctx = {}) {
  job._skip = ctx.skip || null; // do-not-contact list and people already delivered (not stored with the job)
  const task = job.task || { type: 'run' };
  const priorStatus = job.status;
  try {
    if (task.type === 'run') await taskRun(job, ctx);
    else if (task.type === 'auto') await taskAuto(job, task);
    else if (task.type === 'activity') await taskActivity(job, task);
    else throw new Error(`unknown task ${task.type}`);
  } catch (err) {
    if (task.type === 'run') { job.status = 'failed'; job.error = err.message; } else job.status = ['running', 'automating', 'queued'].includes(job.status) ? priorStatus : job.status;
    logger.error(`Job ${job.id} ${task.type} failed: ${err.message}`);
  }
  if (job._shutdown && task.type === 'run' && !job.runDone && job.status === 'stopped') { job.status = 'running'; job.stopRequested = false; return; }
  if (job.stopRequested && job.status === 'done' && task.type === 'run') job.status = 'stopped';
  job.finishedAt = new Date().toISOString();
  job.stopRequested = false;
  if (job.activity) job.activity.stopRequested = false;
  // list figures that would otherwise need the reserve lists
  job.reserveLeft = Object.values(job.pools || {}).reduce((a, p) => a + p.length, 0);
  job.expansionCount = Object.keys(job.expansions || {}).length;
}

module.exports = {
  PEOPLE_SOURCE, COST_RATES, SEARCH_PROVIDERS, APIFY, LLM, AI, MAX_QUEUED, MAX_PEOPLE_PER_COMPANY, PROJECTS_DIR,
  presets, presetBySlug, secrets, summarize, publicJob, createJob, runTask, busy, removeAndReplace, activityPeople, beginActivity
};
