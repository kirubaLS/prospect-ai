// Title reader: turns a job title as people write it into a job function and
// a seniority level, so "Head - IT", "GM IT", "IT Head" and "DGM (Information
// Technology)" can be compared by what they mean instead of by their words.
//
//   read('Sr. GM - IT & Admin')
//   -> { raw, normalized: 'senior general manager it and administration',
//        level: 4, band: 'Head / Director', functions: ['it', 'admin'],
//        confident: true }
//
// `confident` is false when the title shows no seniority word or no function:
// such a title is never matched by role, only by its exact words.
// Readings are cached; the dictionary below is the place to add a country's
// conventions (the Indian ladder GM / DGM / AGM / AVP is included).

const BANDS = ['Junior', 'Staff', 'Manager', 'Senior manager', 'Head / Director', 'VP', 'C-level', 'Owner'];

// token -> expansion, applied word by word before anything else
const ABBREVIATIONS = {
  sr: 'senior', snr: 'senior', jr: 'junior', asst: 'assistant', assoc: 'associate', dy: 'deputy', dep: 'deputy',
  mgr: 'manager', mngr: 'manager', exec: 'executive', dir: 'director', gm: 'general manager', sgm: 'senior general manager',
  dgm: 'deputy general manager', agm: 'assistant general manager', vp: 'vice president', svp: 'senior vice president',
  evp: 'executive vice president', avp: 'assistant vice president', dvp: 'deputy vice president', md: 'managing director',
  cmd: 'chairman managing director', ed: 'executive director', hod: 'head of department', ops: 'operations',
  admin: 'administration', fin: 'finance', scm: 'supply chain', bd: 'business development', mktg: 'marketing',
  infotech: 'information technology', hrd: 'human resources', 'r&d': 'research and development'
};

function normalize(title) {
  return String(title || '')
    .toLowerCase()
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[.]/g, '')
    .replace(/[^a-z0-9+ ]+/g, ' ')
    .split(/\s+/).filter(Boolean)
    .map((w) => ABBREVIATIONS[w] || w)
    .join(' ');
}

// Checked in order; the first pattern that matches decides the level, so the
// qualified forms ("assistant vice president") come before the bare ones.
const SENIORITY = [
  [0, /\b(intern|trainee|apprentice|student)\b/],
  [3, /\b(assistant|associate) vice president\b/],
  [4, /\bdeputy vice president\b/],
  [5, /\bvice president\b/],
  [7, /\b(founder|co founder|cofounder|owner|proprietor|promoter|managing partner)\b/],
  [6, /\bchief\b.*\bofficer\b|\b(ceo|cfo|cto|cio|coo|cmo|chro|ciso|cxo|cpo|cdo|cro|cso)\b|\bmanaging director\b|\b(chairman|chairperson)\b|\bpresident\b|\bpartner\b/],
  [5, /\bexecutive director\b/],
  [3, /\b(associate|assistant|deputy) director\b/],
  [4, /\bdirector\b/],
  [3, /\b(deputy|assistant) general manager\b/],
  [4, /\bgeneral manager\b/],
  [3, /\b(deputy|assistant|associate) head\b/],
  [4, /\bhead\b/],
  [3, /\b(senior|chief|principal|group) manager\b|\bcontroller\b|\bchief\b/],
  [1, /\b(assistant|deputy|associate|junior) manager\b/],
  [2, /\bmanager\b|\blead\b|\bin ?charge\b|\bsuperintendent\b|\bsupervisor\b/]
];

const FUNCTIONS = [
  ['it', /\bit\b|\binformation\b|\b(cio|cto|ciso)\b|\btechnology\b|\bsystems?\b|\binfrastructure\b|\bdigital\b|\bmis\b|\bsoftware\b|\berp\b|\bsap\b|\bnetworks?\b|\bcyber|\binformation security\b/],
  ['finance', /\bfinanc|\bcfo\b|\baccounts?\b|\baccounting\b|\bcontroller\b|\btreasury\b|\baudit|\btax/],
  ['hr', /\bhr\b|\bhuman resources?\b|\bpeople\b|\btalent\b|\bchro\b|\bpersonnel\b|\brecruit|\blearning and development\b/],
  ['operations', /\boperations?\b|\bcoo\b|\boperating\b|\bplant\b|\bproduction\b|\bmanufacturing\b|\bworks\b/],
  ['procurement', /\bprocurement\b|\bpurchas|\bsourcing\b|\bbuyer\b|\bmaterials\b/],
  ['supply_chain', /\bsupply chain\b|\blogistics\b|\btransport|\bwarehous|\bdistribution\b/],
  ['admin', /\badministrat|\bfacilit(y|ies)\b|\boffice management\b/],
  ['marketing', /\bmarketing\b|\bcmo\b|\bbrand\b|\bcommunications\b/],
  ['sales', /\bsales\b|\bbusiness development\b|\brevenue\b|\bcro\b|\bcommercial\b|\bkey accounts?\b/],
  ['fleet', /\bfleet\b/],
  ['maintenance', /\bmaintenance\b|\breliability\b/],
  ['safety', /\bsafety\b|\bhse\b|\behs\b/],
  ['engineering', /\bengineer|\bresearch and development\b/],
  ['legal', /\blegal\b|\bcompliance\b|\bcompany secretary\b|\bcounsel\b/],
  ['product', /\bproduct\b/],
  ['data', /\bdata\b|\banalytics\b/],
  ['quality', /\bquality\b|\bqa\b|\bqc\b/],
  ['customer', /\bcustomer (success|service|support|experience|care)\b/]
];
// People who run the whole business rather than one function.
const GENERAL = /\b(ceo|chief executive|managing director|founder|co founder|cofounder|owner|proprietor|promoter|chairman|chairperson|managing partner|country head|business head)\b/;

const cache = new Map();
const CACHE_MAX = 20000;
// Readings supplied from outside the rules (the AI reader, titleai.js) for
// titles the rules cannot read: raw title -> { functions, level }.
const learned = new Map();

function read(title) {
  const raw = String(title || '').trim();
  if (cache.has(raw)) return cache.get(raw);
  const n = normalize(raw);
  let level = null;
  for (const [lvl, re] of SENIORITY) if (re.test(n)) { level = lvl; break; }
  const functions = FUNCTIONS.filter(([, re]) => re.test(n)).map(([name]) => name);
  // A senior title that names no function runs the business or a unit of it.
  if (GENERAL.test(n) || (!functions.length && level != null && level >= 4)) functions.push('general_management');
  const seniorityShown = level != null;
  if (level == null) level = 1;
  let out = { raw, normalized: n, level, band: BANDS[level], functions, confident: seniorityShown && functions.length > 0 };
  // The rules win whenever they can read the title; a learned reading only fills in.
  const l = !out.confident && learned.get(raw);
  if (l) out = { raw, normalized: n, level: l.level, band: BANDS[l.level], functions: l.functions.slice(), confident: true, by: 'ai' };
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
  cache.set(raw, out);
  return out;
}

const FUNCTION_LABELS = { it: 'IT', hr: 'HR', admin: 'Administration', supply_chain: 'Supply chain', general_management: 'General management' };
const functionLabel = (f) => FUNCTION_LABELS[f] || f.charAt(0).toUpperCase() + f.slice(1).replace(/_/g, ' ');

// "IT, Head / Director level"; a reading that came from the AI says so
function describe(r) {
  return `${r.functions.length ? r.functions.map(functionLabel).join(' + ') : 'no clear function'}, ${r.band} level${r.by === 'ai' ? ' (read by AI)' : ''}`;
}

// Teaches the reader a title it cannot read by rules.
function learn(title, { functions, level }) {
  const raw = String(title || '').trim();
  if (!raw || !Array.isArray(functions) || !functions.length || !Number.isInteger(level) || level < 0 || level >= BANDS.length) return false;
  if (learned.size >= CACHE_MAX) learned.delete(learned.keys().next().value);
  learned.set(raw, { functions: functions.slice(), level });
  cache.delete(raw);
  return true;
}

module.exports = { read, normalize, describe, functionLabel, learn, BANDS, _cache: cache, _learned: learned };
