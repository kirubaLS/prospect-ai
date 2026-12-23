// Ad-hoc prospecting job: a companies file + the parameters typed on the
// page (person geography, ICP keywords, people per company) -> one CSV of
// prospects, with a "Company not found" / "No people found" row for every
// company that produced nothing. No emails or phone numbers are ever kept.
const XLSX = require('xlsx');
const logger = require('./logger');
const sources = require('./sources');
const fields = require('./fields');
const verify = require('./verify');
const costs = require('./costs');
const research = require('./research');
const fit = require('./fit');
const roles = require('./roles');
const picker = require('./picker');
const titleai = require('./titleai');
const websearch = require('./websearch');
const llm = require('./llm');
const { nameFromLinkedInUrl, parseCompaniesFile } = require('./files');

// Friendly geography names -> Apollo person_locations values.
const GEO_ALIASES = {
  'south india': ['Tamil Nadu, India', 'Karnataka, India', 'Kerala, India', 'Andhra Pradesh, India', 'Telangana, India', 'Puducherry, India'],
  'north india': ['Delhi, India', 'Haryana, India', 'Punjab, India', 'Uttar Pradesh, India', 'Rajasthan, India', 'Uttarakhand, India', 'Himachal Pradesh, India', 'Chandigarh, India'],
  'west india': ['Maharashtra, India', 'Gujarat, India', 'Goa, India'],
  'east india': ['West Bengal, India', 'Odisha, India', 'Bihar, India', 'Jharkhand, India', 'Assam, India'],
  india: ['India'],
  us: ['United States'],
  usa: ['United States'],
  'united states': ['United States'],
  uk: ['United Kingdom'],
  uae: ['United Arab Emirates'],
  gcc: ['United Arab Emirates', 'Saudi Arabia', 'Qatar', 'Kuwait', 'Bahrain', 'Oman'],
  apac: ['India', 'Singapore', 'Malaysia', 'Indonesia', 'Philippines', 'Thailand', 'Vietnam', 'Sri Lanka', 'Bangladesh', 'Australia', 'New Zealand', 'Japan', 'South Korea', 'Hong Kong', 'Taiwan'],
  europe: ['United Kingdom', 'Germany', 'France', 'Netherlands', 'Spain', 'Italy', 'Sweden', 'Switzerland', 'Belgium', 'Ireland', 'Poland', 'Denmark', 'Norway', 'Finland', 'Austria'],
  'north america': ['United States', 'Canada'],
  worldwide: [],
  any: [],
  '': []
};

// "South India" / "US; Canada" / one per line -> Apollo location strings.
function parseGeography(text) {
  const parts = String(text || '')
    .split(/[\n;|]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const out = [];
  for (const p of parts) {
    const alias = GEO_ALIASES[p.toLowerCase()];
    if (alias) out.push(...alias);
    else out.push(p);
  }
  return [...new Set(out)];
}

// "Education, Healthcare, Retail; IT, Administration, Procurement" ->
// the part after ';' is people ICP; before it (if a ';' exists) is industries.
function parseIcp(text) {
  const raw = String(text || '');
  let industries = [];
  let people = raw;
  if (raw.includes(';')) {
    const [a, b] = raw.split(';');
    industries = a.split(/[,\n]+/).map((s) => s.trim()).filter(Boolean);
    people = b;
  }
  // "CIO, CTO > Head of IT, IT Head > IT Manager": '>' separates priority
  // groups, searched in order until enough people are found.
  const groups = people.split(/\s*>\s*/).map((g) => g.split(/[,\n]+/).map((s) => s.trim()).filter(Boolean)).filter((g) => g.length);
  const keywords = groups.flat();
  return { industries, keywords, priorities: groups.length > 1 ? groups : null };
}

// Title keyword expansions so "IT" also finds "Information Technology" etc.
const KEYWORD_EXPANSIONS = {
  it: ['IT', 'Information Technology', 'Technology', 'CIO', 'CTO', 'Systems', 'Infrastructure', 'Digital'],
  finance: ['Finance', 'Financial', 'CFO', 'Accounts', 'Controller', 'Treasury'],
  hr: ['HR', 'Human Resources', 'People', 'Talent', 'CHRO'],
  'human resources': ['Human Resources', 'HR', 'People', 'CHRO'],
  admin: ['Administration', 'Admin', 'Administrative'],
  administration: ['Administration', 'Admin', 'Administrative'],
  procurement: ['Procurement', 'Purchase', 'Purchasing', 'Sourcing', 'Supply Chain'],
  purchasing: ['Purchasing', 'Purchase', 'Procurement', 'Buyer'],
  purchase: ['Purchase', 'Purchasing', 'Procurement'],
  operations: ['Operations', 'COO', 'Operating'],
  ops: ['Operations', 'COO'],
  fleet: ['Fleet'],
  maintenance: ['Maintenance'],
  safety: ['Safety', 'HSE', 'EHS'],
  logistics: ['Logistics', 'Supply Chain', 'Transportation'],
  ceo: ['CEO', 'Chief Executive'],
  md: ['Managing Director', 'MD'],
  founder: ['Founder', 'Co-Founder'],
  cofounder: ['Co-Founder', 'Cofounder', 'Founder'],
  'co-founder': ['Co-Founder', 'Cofounder', 'Founder'],
  owner: ['Owner', 'Proprietor'],
  president: ['President'],
  'chief of staff': ['Chief of Staff'],
  facility: ['Facility', 'Facilities'],
  facilities: ['Facilities', 'Facility'],
  marketing: ['Marketing', 'CMO'],
  sales: ['Sales', 'CRO', 'Revenue']
};

function expandKeywords(keywords) {
  const out = [];
  for (const k of keywords) {
    const exp = KEYWORD_EXPANSIONS[k.toLowerCase()];
    out.push(...(exp || [k]));
  }
  return [...new Set(out)];
}

const SENIORITY_RANK = { owner: 0, founder: 0, c_suite: 1, partner: 1, vp: 2, head: 3, director: 3, manager: 4, senior: 5, entry: 6, intern: 7 };
const SENIORITY_LABEL = { owner: 'Owner', founder: 'Founder', c_suite: 'C-Suite', partner: 'Partner', vp: 'VP', head: 'Head', director: 'Director', manager: 'Manager', senior: 'Senior', entry: 'Entry', intern: 'Intern' };
const DECISION_MAKERS = ['owner', 'founder', 'c_suite', 'partner', 'vp', 'head', 'director'];
const MANAGERS = ['manager', 'senior'];

// Titles that are never prospects regardless of ICP. A listed title may
// still contain one of these words ("Executive Director", "Chief of Staff"):
// see excludedTitle.
const ALWAYS_EXCLUDE = /\b(intern|trainee|student|assistant|associate|executive|analyst|coordinator|receptionist|clerk|cashier|driver|dispatcher|technician|mechanic|developer|programmer|engineer(?!ing (manager|head|director))|recruiter|nurse|teacher|lecturer|professor|therapist|pharmacist|physician|surgeon|dentist|doctor|dr\.?|clinician|\w+ologist|\w+iatrist|medical officer|chief of staff|(?:md|cmd|ceo|cxo|coo|cfo|cto|chairman|chairperson|director|president|founder|promoter)['\u2019]?s? office|office of the|secretary to|\bea\b|\bpa\b)\b/i;

// Words in front of a matched title that change its meaning: "Vice President"
// is not a "President", "Associate Director" is not a "Director". A pattern
// that itself starts with such a word ("Vice President Operations") is fine.
const MODIFIERS = '(?:vice|assistant|asst|associate|deputy|junior|jr|sub|under)';

function titleMatches(title, patterns) {
  const t = String(title || '').replace(/&/g, 'and').replace(/[\u2013\u2014]/g, '-');
  return patterns.some((k) => {
    const k2 = k.replace(/&/g, 'and');
    const body = k2.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s*[-/,]?\\s*');
    return new RegExp(`(^|[^a-z0-9])(?<!\\b${MODIFIERS}[\\s.-]*)${body}($|[^a-z0-9])`, 'i').test(t);
  });
}

// True when the title carries an excluded word that none of the group's own
// patterns contains - so "Executive Director" survives a group listing it,
// but "Assistant Manager - MD's Office" never does.
function excludedTitle(title, patterns = []) {
  const m = ALWAYS_EXCLUDE.exec(String(title || ''));
  if (!m) return false;
  const word = m[0].toLowerCase().replace(/[^a-z ]/g, '');
  return !patterns.some((p) => String(p).toLowerCase().replace(/[^a-z ]/g, '').includes(word));
}

// How a title fits one priority group: exact (a listed designation), role
// (same function and seniority as the group, see fit.js) or none.
// group: { titles, role?, label? }
function fitOf(title, group, employees) {
  const word = notWanted(title, group.exclude);
  if (word) return { fit: 0, kind: 'none', reason: `"${String(title).trim()}" contains "${word}", which you asked to leave out` };
  return fit.score(title, group, { exact: titleMatches, excluded: excludedTitle, employees });
}

// "Not wanted" words from the brief ("consultants", "agencies"): the word a
// text contains, or null. Whole words only, singular and plural alike.
function notWanted(text, words) {
  if (!words || !words.length) return null;
  const t = String(text || '');
  for (const w of words) {
    const k = String(w || '').trim().toLowerCase();
    if (k.length < 3) continue;
    const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    const body = /ies$/.test(k) ? `${esc(k.slice(0, -3))}(?:y|ies)` : /y$/.test(k) ? `${esc(k.slice(0, -1))}(?:y|ies)` : /s$/.test(k) && !/ss$/.test(k) ? `${esc(k.slice(0, -1))}(?:s|es)?` : `${esc(k)}(?:s|es)?`;
    if (new RegExp(`(^|[^a-z0-9])${body}($|[^a-z0-9])`, 'i').test(t)) return k;
  }
  return null;
}

// "50-1000" / "500+" / "-50" -> { min, max } (null when empty or unreadable)
function parseSize(text) {
  const t = String(text || '').replace(/[,\s]/g, '');
  let m;
  if ((m = /^(\d+)(?:-|to)(\d+)$/i.exec(t))) return { min: +m[1], max: +m[2] };
  if ((m = /^(\d+)\+$/.exec(t)) || (m = /^>=?(\d+)$/.exec(t))) return { min: +m[1], max: null };
  if ((m = /^-(\d+)$/.exec(t)) || (m = /^<=?(\d+)$/.exec(t))) return { min: null, max: +m[1] };
  return null;
}
const sizeLabel = (s) => (s.min != null && s.max != null ? `${s.min} to ${s.max}` : s.min != null ? `${s.min} or more` : `up to ${s.max}`) + ' employees';

// Is the company outside the size asked for? Uses the headcount the people
// source gave; when it gave none and a web search key exists, one query
// reads the size the company's LinkedIn page states. A company whose size
// cannot be found is kept, and its rows say so.
// Returns { skip, reason?, note? }.
async function sizeCheck(org, params, opts) {
  const want = params.companySize;
  if (!want || (want.min == null && want.max == null)) return { skip: false };
  let lo = org.employees > 0 ? org.employees : null, hi = lo, from = 'the database';
  if (lo == null && (params.searchProviders || []).length) {
    try {
      const found = await websearch.findCompanySize(org, params.searchProviders, { fetchImpl: opts.fetchImpl, counter: opts.ledger });
      if (found) { lo = found.min; hi = found.max == null ? Infinity : found.max; from = 'its LinkedIn page'; if (org.employees == null && Number.isFinite(hi)) org.employees = Math.round((lo + hi) / 2); }
    } catch (err) { if (!err.quota) throw err; }
  }
  if (lo == null) return { skip: false, note: `company size not found, so the ${sizeLabel(want)} filter was not applied` };
  const shown = lo === hi ? `${lo}` : Number.isFinite(hi) ? `${lo}-${hi}` : `${lo}+`;
  // outside only when the whole stated range is outside what was asked
  const tooSmall = want.min != null && hi < want.min;
  const tooBig = want.max != null && lo > want.max;
  if (tooSmall || tooBig) return { skip: true, reason: `${shown} employees (from ${from}); you asked for ${sizeLabel(want)}` };
  return { skip: false };
}

// AI reading for titles the rules cannot read (titleai.js); a no-op without an AI key.
async function learnTitles(titles, params, opts = {}) {
  if (params && params.ai && (params.ai.configured || params.ai.client)) await titleai.learn(titles, params.ai, { counter: opts.ledger });
}

function sanitize(p, org, tier, icpHit) {
  // Explicitly whitelist fields: never emails, phones, or anything else.
  return {
    apolloId: p.apolloId,
    apolloOrgName: p.company && p.company !== org.name ? p.company : '',
    firstName: p.firstName || '',
    lastMasked: p.lastMasked || '',
    nameMasked: !!p.nameMasked,
    name: p.name,
    title: p.title,
    seniority: SENIORITY_LABEL[p.seniority] || p.seniority || '',
    seniorityKey: p.seniority || '',
    function: (p.departments || []).join(', '),
    profileUrl: p.profileUrl,
    location: p.location,
    company: org.name,
    match: icpHit ? 'ICP match' : tier.fallback ? 'Fallback (no ICP title)' : 'Decision maker',
    tier: tier.label
  };
}

// Tiered search mirroring the manual SOP:
//   1. decision makers whose title matches the ICP keywords
//   2. managers whose title matches the ICP keywords
//   3. any decision maker (the "All Employees / Decision makers" fallback)
// Two search strategies:
//   priorities (ICP given as "P1 titles > P2 titles > P3 titles"): each
//     group is searched in turn, exact titles only, until `want` people are
//     found; people Apollo returns as "similar" to a group's titles are
//     held back and used only if every group leaves the company short.
//   seniority (plain ICP keywords): decision makers with the keywords in
//     their title, then managers, then any decision maker.
// `opts.exclude` (iterable of person keys, see personKey) skips people already
// listed or removed, so a replacement search returns someone new.
function personKey(p) { return p.apolloId || p.profileUrl || `${p.name}|${p.title}`; }
// ---- Candidate pool (people source search only, 0 credits) ----
// Every person matching any priority group, priority 1 first, seniority
// ranked inside a group. With a Groq key each group's designations are first
// expanded for this company (opts.llm). Returns the pool and what was added.
async function searchCandidates(src, org, params, opts = {}) {
  const source = sources.asSource(src);
  const seen = new Set(opts.exclude || []);
  const keyOf = personKey;
  const limit = opts.limit || Infinity; // stop once this many are collected (findPeople uses the target)
  const perPage = Math.min(50, Math.max(((Number.isFinite(limit) ? limit : 10) + seen.size) * 2, 10));
  const out = [];
  const expansions = []; // [{ priority, added }] - only groups the model widened
  const expanded = {}; // priority -> full title list, reused on the "similar" pass

  if (params.priorities && params.priorities.length) {
    for (const includeSimilar of [false, true]) {
      if (out.length >= limit) break;
      if (includeSimilar && Number.isFinite(limit)) logger.info(`    short (${out.length}/${limit}) after exact titles - widening to similar titles`);
      for (let i = 0; i < params.priorities.length && out.length < limit; i++) {
        let group = params.priorities[i];
        const tier = { label: `Priority ${i + 1}`, priority: i + 1 };
        // The role is read from the designations the user typed, not from AI variants.
        if (params.roleMatching) await learnTitles(params.priorities[i], params, opts);
        const role = params.roleMatching ? fit.roleOf(params.priorities[i], tier.label) : null;
        if (!includeSimilar && opts.llm && opts.llm.configured) {
          const ex = await llm.expandTitles({ company: org.name, industry: org.industry, titles: group, priority: i + 1 }, opts.llm, { fetchImpl: opts.fetchImpl, counter: opts.ledger });
          if (ex.added.length) { expansions.push({ priority: i + 1, added: ex.added }); logger.info(`    ${tier.label}: AI added ${ex.added.length} designation variants (${ex.added.slice(0, 5).join(', ')}${ex.added.length > 5 ? ', ...' : ''})`); }
          group = ex.titles;
          expanded[i + 1] = group;
        } else if (expanded[i + 1]) group = expanded[i + 1];
        const { people, total } = await source.searchPeople(org, { titles: group, locations: params.locations, perPage, includeSimilar }, opts);
        logger.info(`    ${tier.label}${includeSimilar ? ' (similar)' : ''}: ${people.length} returned (${total} in Apollo)`);
        const fresh = people.filter((p) => p.name && !seen.has(keyOf(p)));
        // Listed designations first; on the wider pass, also people whose title
        // is not listed but reads as the same role (function + seniority).
        if (role && includeSimilar) await learnTitles(fresh.map((p) => p.title), params, opts); // only the wider pass matches by role
        const judged = fresh.map((p) => ({ p, f: fitOf(p.title, { titles: group, role, label: tier.label, exclude: params.exclude }, org.employees) }));
        const usable = judged.filter(({ f }) => f.kind === 'exact' || (includeSimilar && f.kind === 'role'))
          .sort((a, b) => b.f.fit - a.f.fit || (SENIORITY_RANK[a.p.seniority] ?? 9) - (SENIORITY_RANK[b.p.seniority] ?? 9));
        for (const { p, f } of usable) {
          if (out.length >= limit) break;
          seen.add(keyOf(p));
          out.push({ ...sanitize(p, org, tier, true), match: tier.label, searchTitles: group, icpLabel: tier.label, priority: tier.priority, ...(role ? { icpRole: role } : {}), ...(f.kind === 'role' ? { roleMatch: true } : {}), ...(params.exclude && params.exclude.length ? { exclude: params.exclude } : {}) });
        }
        // Titles that fit neither way are never used; a role fit waits for the wider pass.
        for (const { p, f } of judged) if (!seen.has(keyOf(p)) && f.kind === 'none') seen.add(keyOf(p));
      }
    }
  } else {
    const titles = expandKeywords(params.icpKeywords);
    const tiers = titles.length
      ? [{ label: 'Decision makers · ICP titles', seniorities: DECISION_MAKERS, titles }, { label: 'Managers · ICP titles', seniorities: MANAGERS, titles }]
      : [{ label: 'Decision makers · any title', seniorities: DECISION_MAKERS, titles: [], fallback: true }];
    for (const tier of tiers) {
      if (out.length >= limit) break;
      const { people, total } = await source.searchPeople(org, { seniorities: tier.seniorities, titles: tier.titles, locations: params.locations, perPage }, opts);
      logger.info(`    ${tier.label}: ${people.length} returned (${total} in Apollo)`);
      const ranked = people
        .filter((p) => p.name && !seen.has(keyOf(p)) && !excludedTitle(p.title, titles) && !notWanted(p.title, params.exclude))
        .map((p) => ({ p, icp: titles.length ? titleMatches(p.title, titles) : false }))
        .filter(({ icp }) => icp || !titles.length)
        .sort((a, b) => Number(b.icp) - Number(a.icp) || (SENIORITY_RANK[a.p.seniority] ?? 9) - (SENIORITY_RANK[b.p.seniority] ?? 9));
      for (const { p, icp } of ranked) {
        if (out.length >= limit) break;
        seen.add(keyOf(p));
        out.push({ ...sanitize(p, org, tier, icp), searchTitles: titles, ...(params.exclude && params.exclude.length ? { exclude: params.exclude } : {}) });
      }
    }
  }
  // With role matching the reserve stays in priority order: a role fit for
  // Priority 1 comes before a listed designation of Priority 2.
  if (params.roleMatching && params.priorities && params.priorities.length) {
    const at = new Map(out.map((p, i) => [p, i]));
    out.sort((a, b) => (a.priority || 99) - (b.priority || 99) || Number(!!a.roleMatch) - Number(!!b.roleMatch) || at.get(a) - at.get(b));
  }
  // ---- Capped web research for the shortfall ----
  // When the people source leaves the company short, look for more people
  // on the web. Only results that themselves show the profile, the
  // designation and the employer are kept (see research.js).
  const providers = params.searchProviders || [];
  // `need` (when given) is how many people are actually wanted; `limit` may be
  // wider so the picker has a choice. Paid web research only fills up to `need`.
  const want = Number.isFinite(opts.need) ? opts.need : Number.isFinite(limit) ? limit : (params.candidatePool || params.peoplePerCompany || 0);
  let researched = null;
  if (params.research && providers.length && out.length < want) {
    const groups = params.priorities && params.priorities.length
      ? params.priorities.map((g, i) => ({ label: `Priority ${i + 1}`, priority: i + 1, titles: expanded[i + 1] || g, role: params.roleMatching ? fit.roleOf(g, `Priority ${i + 1}`) : null }))
      : [{ label: 'ICP titles', titles: expandKeywords(params.icpKeywords || []) }].filter((g) => g.titles.length);
    const first = (s) => String(s || '').trim().split(/\s+/)[0].toLowerCase();
    // Already a candidate: same profile, or same first name with a surname that fits the source's mask.
    const isKnown = (p) => seen.has(p.profileUrl) || out.some((o) => {
      if (first(o.firstName || o.name) !== first(p.name)) return false;
      if (!o.nameMasked) return o.name.toLowerCase() === p.name.toLowerCase();
      const re = websearch.maskedToRegex(o.lastMasked);
      return !re || re.test(p.name.trim().split(/\s+/).pop().toLowerCase());
    });
    try {
      researched = await research.findPeople(org, groups, {
        providers, limit: want - out.length, maxSearches: params.researchMaxSearches || 3, locations: params.locations,
        matches: (title, titles) => fitOf(title, { ...(groups.find((g) => g.titles === titles) || { titles }), exclude: params.exclude }, org.employees).kind !== 'none',
        isKnown, counter: opts.ledger, fetchImpl: opts.fetchImpl
      });
    } catch (err) {
      logger.warn(`    web research failed for ${org.name}: ${err.message}`);
    }
    if (researched) {
      if (researched.exhausted) params.searchExhausted = true;
      if (opts.ledger) opts.ledger.researchSearches = (opts.ledger.researchSearches || 0) + researched.searches;
      logger.info(`    web research: ${researched.people.length} found in ${researched.searches} search${researched.searches === 1 ? '' : 'es'} (short by ${want - out.length})`);
      for (const p of researched.people) {
        seen.add(p.profileUrl);
        out.push({
          apolloId: '', apolloOrgName: '', firstName: p.firstName, lastMasked: '', nameMasked: false, name: p.name,
          title: p.title, apolloTitle: '', titleSource: 'LinkedIn (web search)', checkedAt: p.evidence[0].date,
          employerCheck: 'Employer shown on LinkedIn search result', seniority: '', seniorityKey: '', function: '',
          profileUrl: p.profileUrl, location: p.location, company: org.name, match: p.group, tier: p.group, searchTitles: p.searchTitles,
          resolvedBy: p.provider, foundBy: 'web research', evidence: p.evidence, icpLabel: p.group,
          ...((groups.find((g) => g.label === p.group) || {}).role ? { icpRole: groups.find((g) => g.label === p.group).role } : {}),
          fieldSources: { profileUrl: p.provider, name: p.provider },
          note: p.location ? 'found by web research' : 'found by web research; location not shown in the search result'
        });
      }
    }
  }
  return { pool: out, expansions, researched: researched ? { found: researched.people.length, searches: researched.searches } : null };
}

// ---- Resolution (LinkedIn URL / full name) for a batch of people ----
// Anti-hallucination rule for designations: the output carries what LinkedIn
// itself shows (the web-search result title, later the profile actor's
// current position), never a title the app or the model made up. Apollo's
// title is only the search key and stays in its own column. A LinkedIn title
// that is not one of the designations searched (typed or AI-widened, same
// exclusions) rejects the person instead of being written over.
function verifyTitle(p, seen, source) {
  const t = String(seen || '').replace(/\s+/g, ' ').trim();
  if (p.apolloTitle == null) p.apolloTitle = p.title || '';
  if (!t) return true;
  const titles = p.searchTitles || [];
  if (titles.length && fitOf(t, { titles, role: p.icpRole, label: p.icpLabel, exclude: p.exclude }, p.employees).kind === 'none') {
    p.rejected = notWanted(t, p.exclude) ? `${source} shows "${t}", which contains "${notWanted(t, p.exclude)}" - you asked to leave that out` : `${source} shows "${t}", which is not one of the designations searched (the database listed "${p.apolloTitle}")`;
    return false;
  }
  p.title = t;
  p.titleSource = source;
  p.checkedAt = new Date().toISOString().slice(0, 10); // the day this designation was seen on LinkedIn
  delete p.rejected;
  return true;
}

// Writes what one profile check found onto the row: the activity label, the
// date checked, whether the person is still at the company, and the
// designation the profile shows. Used by every path that checks a profile.
function applyProfileFacts(row, a, ledger = null) {
  if (!a) return;
  // every actor run of this check is spend on this person and on the job
  if (a.checked && a.checked.length) costs.add([ledger, (row.usage = row.usage || {})], 'actorRuns', a.checked.length);
  row.activity = a.label; row.activityReason = a.reason; row.activityProof = a.proof; row.activityDate = a.lastActivity; row.connections = a.connections ?? ''; row.followers = a.followers ?? ''; row.activityCounts = a.counts;
  const addNote = (t) => { if (!String(row.note || '').includes(t)) row.note = [row.note, t].filter(Boolean).join('; '); };
  if (a.checkedAt) row.checkedAt = a.checkedAt;
  delete row.leftCompany;
  // The profile's current position is at another employer: the person has
  // moved. Flagged, never kept by the automation, and their new title is not
  // written as the designation.
  if (a.employer === 'moved') {
    row.leftCompany = `LinkedIn profile shows the current employer as "${a.currentCompany}"${a.movedTitle ? ` (${a.movedTitle})` : ''}, not ${row.company}`;
    row.employerCheck = `Left - now at ${a.currentCompany}`;
    addNote(`LEFT COMPANY: ${row.leftCompany}`);
    return;
  }
  row.employerCheck = a.employer === 'match' ? 'Current employer confirmed on LinkedIn profile' : row.employerCheck || '';
  // The profile actor saw the person's current position: that is the
  // designation written out. Outside the ICP -> flagged, never kept by the
  // automation (a human sees why on the row).
  if (a.currentTitle) {
    const before = row.title;
    if (verifyTitle(row, a.currentTitle, 'LinkedIn profile')) { delete row.icpMismatch; row.checkedAt = a.checkedAt || row.checkedAt; if (before !== row.title) addNote(`designation from the LinkedIn profile (was "${before}")`); }
    else { row.icpMismatch = row.rejected; delete row.rejected; addNote(`NOT ICP: ${row.icpMismatch}`); }
  }
}

// Why a row can never count toward a company's target, or '' when it can.
const disqualified = (r) => r.leftCompany || r.icpMismatch || '';

// The fields a kept person must have before they are shown: a personal
// LinkedIn URL and a complete (unmasked) name. See fields.js for the tests.
const RESOLVE_FIELDS = ['profileUrl', 'name'];

// Waterfall step: the people source's own enrichment (exact, costs credits).
function enrichStep(source, opts) {
  return {
    name: source.name,
    async run(people) {
      const { people: full, requested, enriched } = await source.enrichPeople(people, opts);
      logger.info(`    enrichment: ${enriched}/${requested} filled in`);
      // one credit for each person the enrichment actually completed
      full.forEach((p, i) => { const was = people[i]; if (fields.missing(was, RESOLVE_FIELDS).length && (p.profileUrl !== was.profileUrl || p.nameMasked !== was.nameMasked)) { p.usage = { ...(was.usage || {}) }; costs.add(p.usage, 'enrichCredits'); } });
      return full.map((p) => ({ ...p, seniority: SENIORITY_LABEL[p.seniority] || p.seniority || '', function: p.function || (p.departments || []).join(', '), resolvedBy: p.profileUrl && !p.nameMasked ? source.name : p.resolvedBy }));
    }
  };
}

// Waterfall step: web search (free), verified against the masked surname and
// the employer. One person failing never fails the company.
function webSearchStep(org, params, opts) {
  return {
    name: 'web search',
    sourceOf: (p) => p.resolvedBy,
    async run(people) {
      const providers = params.searchProviders || [];
      if (!providers.length) throw new Error('no web search provider configured - set SERPER_API_KEY, TAVILY_API_KEY, BRAVE_SEARCH_API_KEY or GOOGLE_CSE_API_KEY + GOOGLE_CSE_CX on the server, or choose paid enrichment');
      const need = people.filter((p) => fields.missing(p, RESOLVE_FIELDS).length);
      let found = 0;
      for (const p of need) {
        try {
          const hit = await websearch.findProfile(
            { apolloId: p.apolloId, firstName: p.firstName, lastMasked: p.lastMasked, title: p.title, company: p.apolloOrgName || p.company || org.name },
            providers,
            { ...opts, gl: websearch.countryCode(params.locations), counter: [opts.ledger, (p.usage = p.usage || {})] }
          );
          if (hit) {
            found++;
            // scoreResult only accepts a result that shows the employer
            if (!p.employerCheck) p.employerCheck = 'Employer shown on LinkedIn search result';
            p.evidence = [...(p.evidence || []), { claims: ['identity', 'employer', ...(hit.titleSeen ? ['designation'] : []), ...(hit.location ? ['location'] : [])], url: hit.profileUrl, quote: hit.quote || '', query: hit.query, provider: hit.provider, date: new Date().toISOString().slice(0, 10) }];
            p.name = hit.fullName || p.name;
            p.nameMasked = false;
            p.profileUrl = hit.profileUrl;
            if (hit.location && fields.check('location', hit.location).ok) p.location = hit.location;
            p.resolvedBy = hit.provider;
            if (p.icpRole) await learnTitles([hit.titleSeen], params, opts);
            if (!verifyTitle(p, hit.titleSeen, 'LinkedIn (web search)')) logger.warn(`    rejected ${p.name}: ${p.rejected}`);
            else if (!hit.titleSeen) p.titleSource = 'Database (LinkedIn result showed no title)';
          } else {
            p.note = 'LinkedIn URL not found by web search';
          }
        } catch (err) {
          if (err.quota) {
            logger.warn(`    ${err.message}`);
            p.note = 'web search quota exhausted - rerun later or use paid enrichment';
            params.searchExhausted = true;
            // keep going so the remaining people are still listed (masked)
            for (const q of need) if (q !== p && fields.missing(q, RESOLVE_FIELDS).length && !q.note) q.note = p.note;
            break;
          }
          // One person's search failing (network blip, odd response) must not
          // fail the company: note it and carry on with the next person.
          logger.warn(`    web search failed for ${p.name}: ${err.message}`);
          p.note = `web search failed: ${err.message}`;
        }
      }
      logger.info(`    web search: ${found}/${need.length} profiles resolved`);
    }
  };
}

async function resolvePeople(src, org, out, params, opts = {}) {
  // Only the people being kept are resolved, and only those whose preview
  // lacked a LinkedIn URL or full name. params.resolve picks the waterfall:
  //   search         web search API, free, verified against the obfuscated surname
  //   apollo         the people source's enrichment, 1 credit per person
  //   apollo+search  enrichment first (exact), web search only for anyone
  //                  it left without a URL
  //   none           leave the preview as is
  const source = sources.asSource(src);
  for (const p of out) { if (p.apolloTitle == null) p.apolloTitle = p.title || ''; if (!p.titleSource) p.titleSource = 'Database (not verified on LinkedIn)'; }
  const short = (list) => list.filter((p) => fields.missing(p, RESOLVE_FIELDS).length);
  if (!short(out).length || params.resolve === 'none') return out;
  const steps = [];
  if (params.resolve === 'apollo' || params.resolve === 'apollo+search') steps.push(enrichStep(source, opts));
  if (params.resolve !== 'apollo') steps.push(webSearchStep(org, params, opts));
  out = await fields.waterfall(out, steps, {
    fields: RESOLVE_FIELDS,
    initialSource: source.name,
    onStep: (name, { stillShort }) => { if (stillShort && name === source.name && steps.length > 1) logger.info(`    ${stillShort} still without a URL after Apollo - trying web search`); }
  });
  if (params.resolve === 'apollo') for (const p of short(out)) p.note = 'Paid enrichment returned no LinkedIn URL for this person';
  const kept = out.filter((p) => !p.rejected);
  if (kept.length < out.length) logger.info(`    ${out.length - kept.length} dropped: LinkedIn shows a designation outside the ICP`);
  return kept;
}

// Search up to the target and resolve them: the one-shot path used by
// non-automatic runs, Replace, and tests.
async function findPeople(src, org, params, opts = {}) {
  const source = sources.asSource(src);
  // With the role-based picker, look at a wider set (still 0 credits) and keep
  // the people who cover the buying group; otherwise stop at the first N found.
  const n = params.peoplePerCompany;
  const wide = params.picker === 'coverage' ? Math.min(Math.max(n * 3, n + 4), 25) : n;
  const { pool } = await searchCandidates(source, org, params, { ...opts, limit: wide, need: n });
  const chosen = params.picker === 'coverage' ? pickOrder(pool, { annotate: true }).slice(0, n) : pool;
  return resolvePeople(source, org, chosen, params, opts);
}

// "Healthcare" should match Apollo's "hospital & health care", "Retail" its
// "retail" / "consumer goods & retail": compare letters only, both ways.
function industryMatches(apolloIndustry, wanted) {
  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z]/g, '');
  const have = norm(apolloIndustry);
  return wanted.some((w) => {
    const n = norm(w);
    return n && (have.includes(n) || (n.length > 4 && n.includes(have)));
  });
}

function companyRow(company, status, note, org) {
  return {
    company: (org && org.name) || company['Company Name'] || '',
    companyUrl: company['LinkedIn URL'] || '',
    companyWebsite: company.Website || '',
    companyStatus: status,
    note: note || '',
    apolloOrg: org ? org.name : '',
    apolloOrgId: org ? org.id || '' : '',
    apolloDomain: org ? org.domain || '' : '',
    industry: org ? org.industry : '',
    employees: org ? org.employees : '',
    hq: org ? [org.city, org.state, org.country].filter(Boolean).join(', ') : ''
  };
}

// Runs the whole job. `onProgress(state)` is called after each company so
// a UI can show live counts; `shouldStop()` lets a run end early.
// `resume` ({ done, state }) continues a run that was interrupted: the first `done`
// companies are skipped (their rows are already in `rows`) and the counters carry on.
async function runJob({ apiKey, source: givenSource = null, fileBuffer, filename, params, onProgress = () => {}, shouldStop = () => false, fetchImpl, rows = [], onPool = null, resume = null, avoid = null }) {
  // `avoid` ({ companyBlocked(domain), filterPeople(people) -> { keep, dropped } }) leaves out companies on the
  // do-not-contact list and people the workspace must not get again.
  if (!apiKey && !givenSource) throw new Error('the people data source is not configured on the server');
  const source = sources.asSource(givenSource || apiKey);
  const companies = parseCompaniesFile(fileBuffer, filename);
  // Every people-source call is counted here so the job can show where credits went.
  const ledger = source.newLedger();
  const opts = { ledger, ...(fetchImpl ? { fetchImpl } : {}) };
  // `rows` may be the caller's own array so partial results are downloadable mid-run.
  const state = { total: companies.length, done: 0, found: 0, notFound: 0, noPeople: 0, prospects: 0, errors: 0, current: '', apollo: ledger };
  const skip = resume && resume.done > 0 ? Math.min(resume.done, companies.length) : 0;
  if (skip) {
    const prev = resume.state || {};
    for (const k of ['found', 'notFound', 'noPeople', 'prospects', 'errors', 'skipped', 'pooled', 'alreadyHad']) if (typeof prev[k] === 'number') state[k] = prev[k];
    if (prev.apollo && typeof prev.apollo === 'object') for (const [k, v] of Object.entries(prev.apollo)) if (typeof v === 'number' || (v && typeof v === 'object')) ledger[k] = v;
    state.done = skip;
    logger.info(`Resuming after ${skip} of ${companies.length} companies`);
  }
  params = { resolve: 'search', ...params };
  if (params.enrich === false && !('resolve' in (arguments[0].params || {}))) params.resolve = 'none';
  if (params.enrich === true && !('resolve' in (arguments[0].params || {}))) params.resolve = 'apollo';

  for (const company of companies.slice(skip)) {
    if (shouldStop()) {
      logger.warn('Stop requested');
      break;
    }
    const name = company['Company Name'] || company['LinkedIn URL'] || company.Domain;
    state.current = name;
    onProgress(state);
    try {
      // A website domain lets People Search filter by employer directly, so
      // the company lookup (1 credit) is skipped entirely. The LinkedIn
      // URL / name route is used only when the row has no domain.
      let org, matchedBy, reason;
      if (company.Domain) {
        org = { id: null, domain: company.Domain, name: company['Company Name'] || company.Domain, industry: '', employees: null };
        matchedBy = 'domain';
      } else if (params.resolve === 'apollo' || params.resolve === 'apollo+search') {
        // Credit modes only: Apollo organization lookup (1 credit per company).
        ({ organization: org, matchedBy, reason } = await source.findOrganization(company, opts));
      } else {
        // Free modes: find the company website by web search, then let People
        // Search filter by that domain. No Apollo credit is ever spent here.
        const providers = params.searchProviders || [];
        const coName = company['Company Name'] || (company['LinkedIn URL'] ? nameFromLinkedInUrl(company['LinkedIn URL']) : '');
        if (!providers.length) reason = 'no Website column and web search is not configured - add a Website column (0 credits) or choose paid enrichment (1 credit per company)';
        else if (!coName) reason = 'no company name, website or LinkedIn URL';
        else {
          try {
            const hit = await websearch.findCompanyDomain({ name: coName, linkedinUrl: company['LinkedIn URL'] || '' }, providers, { ...opts, gl: websearch.countryCode(params.locations), counter: opts.ledger });
            if (hit) {
              company.Website = company.Website || hit.url;
              org = { id: null, domain: hit.domain, name: coName, industry: '', employees: null };
              matchedBy = `website ${hit.domain} via ${hit.provider}`;
            } else reason = `website not found by web search for "${coName}" - add a Website column`;
          } catch (err) {
            if (!err.quota) throw err;
            params.searchExhausted = true;
            reason = 'web search quota exhausted - add a Website column or rerun later';
          }
        }
      }
      if (!org) {
        logger.warn(`[${name}] not found: ${reason}`);
        rows.push({ ...companyRow(company, 'Company not found', reason), name: 'Company not found' });
        state.notFound++;
      } else {
        logger.info(`[${name}] -> ${org.name} (${matchedBy}) | ${org.industry || '?'} | ${org.employees ?? '?'} employees`);
        const industryNote =
          params.industries.length && org.industry && !industryMatches(org.industry, params.industries)
            ? `Industry "${org.industry}" not in ICP list`
            : '';
        // Company-level wishes from the brief: a kind of company not wanted, a size range.
        if (avoid && avoid.companyBlocked(org.domain || company.Domain || company.Website || '')) {
          logger.info(`[${name}] skipped: on the do-not-contact list`);
          rows.push({ ...companyRow(company, 'On your do-not-contact list', 'This company is on your do-not-contact list', org), name: 'On your do-not-contact list' });
          state.skipped = (state.skipped || 0) + 1;
          state.done++;
          onProgress(state);
          continue;
        }
        const unwanted = notWanted(`${org.industry || ''} | ${org.name || ''}`, params.exclude);
        const size = unwanted ? { skip: false } : await sizeCheck(org, params, opts);
        if (unwanted || size.skip) {
          const status = unwanted ? 'Company type not wanted' : 'Outside company size';
          const why = unwanted ? `"${unwanted}" is on your not-wanted list (${org.industry || org.name})` : size.reason;
          logger.info(`[${name}] skipped: ${why}`);
          rows.push({ ...companyRow(company, status, why, org), name: status });
          state.skipped = (state.skipped || 0) + 1;
          state.done++;
          onProgress(state);
          continue;
        }
        const sizeNote = size.note || '';
        let people, poolNote = '';
        if (params.auto && params.candidatePool) {
          // Whole pool once (0 credits), then only the first batch goes through URL lookup now;
          // later batches are drawn from the pool by the automation rounds.
          const { pool, expansions } = await searchCandidates(source, org, params, { ...opts, llm: params.llm || null });
          // Examine one of each buying role first, not just the top of the priority list.
          if (params.picker === 'coverage') { const ordered = pickOrder(pool); pool.length = 0; pool.push(...ordered); }
          const batch = pool.splice(0, params.candidatePool);
          people = await resolvePeople(source, org, batch, params, opts);
          if (typeof onPool === 'function' && (batch.length || pool.length)) onPool(company, org, pool, expansions);
          poolNote = pool.length ? `${pool.length} more candidate${pool.length === 1 ? '' : 's'} in reserve` : '';
          if (expansions.length) poolNote = [poolNote, `AI added ${expansions.reduce((a, e) => a + e.added.length, 0)} designation variants`].filter(Boolean).join(' · ');
          state.pooled = (state.pooled || 0) + pool.length;
        } else {
          people = await findPeople(source, org, params, opts);
        }
        if (avoid && people.length) {
          const f = avoid.filterPeople(people);
          if (f.dropped) {
            state.alreadyHad = (state.alreadyHad || 0) + f.dropped;
            people = f.keep;
            if (!people.length) {
              rows.push({ ...companyRow(company, 'Nothing new', `${f.dropped} matching ${f.dropped === 1 ? 'person is' : 'people are'} already in your earlier searches or on your do-not-contact list`, org), name: 'Nothing new' });
              state.skipped = (state.skipped || 0) + 1;
              state.done++;
              onProgress(state);
              continue;
            }
          }
        }
        // By domain the company's own name comes back on each person.
        if (!org.id && people.length && people[0].apolloOrgName && !company['Company Name']) org.name = people[0].apolloOrgName;
        if (!people.length) {
          // By domain, "nobody matched" and "Apollo has no such company" look the
          // same. One more free call without title or location filters tells
          // them apart, so the row says what actually happened.
          let known = !!org.id, anyone = null;
          if (!org.id) {
            try { const probe = await source.searchPeople(org, { titles: [], locations: [], perPage: 1 }, opts); anyone = probe.total; known = probe.total > 0 || probe.people.length > 0; if (known && probe.people[0] && probe.people[0].company) org.name = company['Company Name'] || probe.people[0].company; } catch (err) { logger.warn(`    probe for ${org.domain} failed: ${err.message}`); }
          }
          const why = known
            ? `The database lists ${anyone != null ? anyone + ' people' : 'people'} for ${org.domain || org.name}, but none with the searched designations in the chosen geography`
            : `The database has no people under the domain ${org.domain} - check the company's website domain and paste that`;
          rows.push({ ...companyRow(company, known ? 'No people found' : 'Company not found', [industryNote, why].filter(Boolean).join('; '), org), name: known ? 'No people found' : 'Company not found' });
          if (known) state.noPeople++; else state.notFound++;
        } else {
          people.forEach((p, i) => rows.push({ ...companyRow(company, 'Found', [industryNote, sizeNote].filter(Boolean).join('; '), org), ...p, note: [p.note, industryNote, sizeNote].filter(Boolean).join('; '), rank: i + 1, ...(i === 0 && poolNote ? { poolNote } : {}) }));
          state.found++;
          state.prospects += people.length;
          logger.info(`[${name}] ${people.length} people: ${people.map((p) => `${p.name} (${p.title})`).join('; ')}`);
        }
      }
    } catch (err) {
      logger.error(`[${name}] error: ${err.message}`);
      rows.push({ ...companyRow(company, 'Error', err.message), name: 'Error' });
      state.errors++;
      if (source.isFatal(err)) {
        state.fatal = err.message;
        break;
      }
    }
    state.done++;
    onProgress(state);
  }
  state.current = '';
  logger.info(`Apollo calls: ${ledger.peopleSearch} people searches (0 credits), ${ledger.orgEnrich} company enrichments, ${ledger.orgSearch} company searches, ${ledger.peopleEnrich} enrichment batches (${ledger.peopleEnriched} people) - about ${ledger.estimatedCredits} credits; ${ledger.webSearches || 0} web search queries`);
  return { rows, state, params };
}

// After labelling, order each company's people HIGH -> MEDIUM -> LOW ->
// Unknown -> unlabelled; company blocks keep their order. Mutates in place so
// row indexes used by Replace/Delete match what every tab shows.
const LABEL_RANK = { high: 0, medium: 1, low: 2, unknown: 3 };
function sortRowsByActivity(rows) {
  const groups = [];
  let cur = null;
  for (const r of rows) {
    const key = `${r.company}|${r.companyWebsite}|${r.companyUrl}`;
    if (!cur || cur.key !== key) { cur = { key, rows: [] }; groups.push(cur); }
    cur.rows.push(r);
  }
  const rank = (r) => (r.name && r.companyStatus === 'Found' ? (LABEL_RANK[String(r.activity || '').toLowerCase()] ?? 4) : -1);
  const out = [];
  for (const g of groups) out.push(...g.rows.map((r, i) => ({ r, i })).sort((a, b) => rank(a.r) - rank(b.r) || a.i - b.i).map((x) => x.r));
  rows.splice(0, rows.length, ...out);
  for (let i = 0; i < rows.length; i++) if (rows[i].name && rows[i].companyStatus === 'Found') rows[i].rank = i + 1;
  return rows;
}

// Exactly what the researchers asked for: who, their designation, where
// they are, the profile link; Activity is left blank for them to fill from
// the profile (no data API has it). Company Status / Note explain rows
// with nothing found. Nothing else, and never emails or phone numbers.
const OUTPUT_COLUMNS = [
  ['Company', 'company'], ['Company Status', 'companyStatus'], ['Name', 'name'], ['Designation', 'title'], ['Buying Role', 'buyingRole'], ['ICP Fit', 'icpFit'], ['Fit Reason', 'fitReason'], ['Designation Source', 'titleSource'], ['Verified On', 'checkedAt'], ['Employer Check', 'employerCheck'], ['Verification', 'verification'], ['Verification Note', 'verificationNote'], ['Evidence', 'evidenceText'], ['Listed Designation', 'apolloTitle'], ['Location', 'location'],
  ['LinkedIn URL', 'profileUrl'], ['Activity', 'activity'], ['Activity Proof', 'activityProof'], ['Activity Note', 'activityReason'], ['Last Activity', 'activityDate'], ['Connections', 'connections'], ['Followers', 'followers'],
  ['Note', 'note'], ['Company Website', 'companyWebsite'], ['Company LinkedIn URL', 'companyUrl']
];

function csvEscape(v) {
  const s = v == null ? '' : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// Verification state is derived from the row at write time, so an export is never stale.
// The Evidence cell quotes what a source showed, where and when.
function evidenceText(r) {
  return (r.evidence || []).map((e) => `"${e.quote}" - ${e.url} (${e.provider}, ${e.date}; shows ${e.claims.join(', ')})`).join(' | ');
}
// Derived columns, computed from the row each time it is shown or exported:
// verification state, ICP fit with its reason, and the evidence text.
function stampRow(r) {
  verify.stamp(r);
  r.evidenceText = evidenceText(r);
  r.icpFit = ''; r.fitReason = ''; r.buyingRole = '';
  if (verify.isPerson(r) && r.title) r.buyingRole = picker.buyingRole(r.title, r.icpRole).label;
  if (r.priority == null) { const m = String(r.icpLabel || r.match || '').match(/Priority (\d+)/); if (m) r.priority = parseInt(m[1], 10); }
  if (verify.isPerson(r) && r.title && (r.searchTitles || []).length) {
    const f = fitOf(r.title, { titles: r.searchTitles, role: r.icpRole, label: r.icpLabel || r.match, exclude: r.exclude }, r.employees);
    r.icpFit = f.fit;
    r.fitReason = f.kind === 'exact' ? `${f.reason}; reads as ${roles.describe(roles.read(r.title))}` : f.reason;
  }
  return r;
}
const stamped = (rows) => rows.map(stampRow);

// People in the order they should be kept or examined: one of each buying
// role first, best score first (see picker.js). Scores use the rows' current
// fit, verification and activity.
function pickOrder(people, opts) {
  return picker.order(people.map(stampRow), opts);
}

function toCsv(rows) {
  rows = stamped(rows);
  const lines = [OUTPUT_COLUMNS.map(([h]) => csvEscape(h)).join(',')];
  for (const r of rows) lines.push(OUTPUT_COLUMNS.map(([, k]) => csvEscape(k === '_manual' ? '' : r[k])).join(','));
  return lines.join('\r\n') + '\r\n';
}

// Same columns as the CSV, as an .xlsx workbook (sheet "Prospects") so the
// output can be handed over as Excel without a conversion step.
function toXlsx(rows) {
  rows = stamped(rows);
  const headers = OUTPUT_COLUMNS.map(([h]) => h);
  const data = rows.map((r) => Object.fromEntries(OUTPUT_COLUMNS.map(([h, k]) => [h, k === '_manual' ? '' : r[k] == null ? '' : r[k]])));
  const sheet = XLSX.utils.json_to_sheet(data, { header: headers });
  sheet['!cols'] = headers.map((h) => ({ wch: /url/i.test(h) ? 48 : /company|name|designation|note|location/i.test(h) ? 30 : 14 }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, 'Prospects');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
}

// format: 'csv' | 'xlsx' -> { buffer, contentType, extension }
// Tab-separated, no quoting (tabs/newlines inside a cell become spaces):
// pastes straight into a spreadsheet, one cell per column.
function toTsv(rows) {
  rows = stamped(rows);
  const cell = (v) => String(v ?? '').replace(/[\t\r\n]+/g, ' ');
  const lines = [OUTPUT_COLUMNS.map(([h]) => h).join('\t')];
  for (const r of rows) lines.push(OUTPUT_COLUMNS.map(([, k]) => cell(k === '_manual' ? '' : r[k])).join('\t'));
  return lines.join('\n') + '\n';
}

function exportRows(rows, format) {
  if (format === 'tsv') return { buffer: Buffer.from(toTsv(rows), 'utf8'), contentType: 'text/tab-separated-values; charset=utf-8', extension: 'tsv' };
  if (format === 'xlsx') {
    return { buffer: toXlsx(rows), contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', extension: 'xlsx' };
  }
  return { buffer: Buffer.from(toCsv(rows), 'utf8'), contentType: 'text/csv; charset=utf-8', extension: 'csv' };
}

module.exports = { stampRow, fitOf, pickOrder, notWanted, parseSize, sizeCheck, learnTitles, runJob, searchCandidates, resolvePeople, verifyTitle, applyProfileFacts, disqualified, personKey, companyRow, sortRowsByActivity, toTsv, titleMatches, excludedTitle, toCsv, toXlsx, exportRows, industryMatches, parseGeography, parseIcp, expandKeywords, findPeople, GEO_ALIASES, OUTPUT_COLUMNS };
