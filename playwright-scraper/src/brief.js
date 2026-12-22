// Plain-language brief -> structured ICP.
//
// The user describes their customer in their own words:
//   "We sell fleet tracking to logistics companies in South India. Reach the
//    operations and fleet heads, 3 people per company, no consultants."
// understand() reads that into a profile the rest of the app already runs on
// (industries, region, priority groups of designations, people per company),
// says back in words what it understood and which parts it assumed, and asks
// about what is missing. Nothing is searched here.
//
// Reading is by rules, so it works with no AI key. With an AI key the model
// is asked for the same fields and only fills what the rules could not find;
// every designation it offers must still be read by the title reader
// (roles.js) before it is used.
const roles = require('./roles');
const logger = require('./logger');
const aiModel = require('./ai');

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const MAX_TEXT = 4000;

// ---- Where ----------------------------------------------------------------
// [what the user may write, the value put in the region field]. Longest
// names are tried first and a matched stretch is not read twice, so
// "South India" does not also count as "India".
const PLACES = [
  ['south india', 'South India'], ['north india', 'North India'], ['west india', 'West India'], ['east india', 'East India'],
  ['north america', 'North America'], ['united states', 'US'], ['usa', 'US'], ['america', 'US'], ['united kingdom', 'UK'], ['britain', 'UK'], ['england', 'UK'],
  ['united arab emirates', 'UAE'], ['uae', 'UAE'], ['emirates', 'UAE'], ['gcc', 'GCC'], ['middle east', 'GCC'], ['gulf', 'GCC'],
  ['apac', 'APAC'], ['asia pacific', 'APAC'], ['europe', 'Europe'], ['india', 'India'],
  ['saudi arabia', 'Saudi Arabia'], ['qatar', 'Qatar'], ['kuwait', 'Kuwait'], ['oman', 'Oman'], ['bahrain', 'Bahrain'],
  ['singapore', 'Singapore'], ['malaysia', 'Malaysia'], ['indonesia', 'Indonesia'], ['philippines', 'Philippines'], ['thailand', 'Thailand'], ['vietnam', 'Vietnam'],
  ['sri lanka', 'Sri Lanka'], ['bangladesh', 'Bangladesh'], ['nepal', 'Nepal'], ['australia', 'Australia'], ['new zealand', 'New Zealand'], ['japan', 'Japan'],
  ['south korea', 'South Korea'], ['canada', 'Canada'], ['mexico', 'Mexico'], ['brazil', 'Brazil'], ['germany', 'Germany'], ['france', 'France'],
  ['netherlands', 'Netherlands'], ['spain', 'Spain'], ['italy', 'Italy'], ['ireland', 'Ireland'], ['sweden', 'Sweden'], ['switzerland', 'Switzerland'],
  ['south africa', 'South Africa'], ['nigeria', 'Nigeria'], ['kenya', 'Kenya'], ['egypt', 'Egypt'],
  ['tamil nadu', 'Tamil Nadu, India'], ['karnataka', 'Karnataka, India'], ['kerala', 'Kerala, India'], ['andhra pradesh', 'Andhra Pradesh, India'], ['telangana', 'Telangana, India'],
  ['maharashtra', 'Maharashtra, India'], ['gujarat', 'Gujarat, India'], ['rajasthan', 'Rajasthan, India'], ['punjab', 'Punjab, India'], ['haryana', 'Haryana, India'],
  ['uttar pradesh', 'Uttar Pradesh, India'], ['west bengal', 'West Bengal, India'],
  ['chennai', 'Chennai, India'], ['bengaluru', 'Bengaluru, India'], ['bangalore', 'Bengaluru, India'], ['mumbai', 'Mumbai, India'], ['delhi', 'Delhi, India'], ['ncr', 'Delhi, India'],
  ['hyderabad', 'Hyderabad, India'], ['pune', 'Pune, India'], ['kolkata', 'Kolkata, India'], ['ahmedabad', 'Ahmedabad, India'], ['coimbatore', 'Coimbatore, India'], ['kochi', 'Kochi, India'],
  ['dubai', 'Dubai, United Arab Emirates'], ['abu dhabi', 'Abu Dhabi, United Arab Emirates'], ['london', 'London, United Kingdom']
].sort((a, b) => b[0].length - a[0].length);
const ANYWHERE = /\b(anywhere|worldwide|world wide|globally|global|any country|any region|all countries|across the world)\b/i;

// ---- Which companies ------------------------------------------------------
const INDUSTRIES = [
  ['Healthcare', /\b(healthcare|health care|hospitals?|clinics?|diagnostic\w*|medical)\b/i],
  ['Pharmaceuticals', /\b(pharma\w*|life sciences?|biotech\w*)\b/i],
  ['Education', /\b(education\w*|schools?|colleges?|universit\w+|edtech|institutes?)\b/i],
  ['Logistics', /\b(logistics|transport\w*|freight|trucking|shipping|courier|3pl|fleet operators?|warehous\w+)\b/i],
  ['Manufacturing', /\b(manufactur\w+|factor(y|ies)|industrial)\b/i],
  ['Retail', /\b(retail\w*|supermarkets?|stores)\b/i],
  ['E-commerce', /\b(e-?commerce|d2c|online stores?|marketplaces?)\b/i],
  ['Financial services', /\b(banks?|banking|bfsi|nbfcs?|insurance|financial services|fintech|lenders?)\b/i],
  ['IT services', /\b(it services|software compan\w+|saas|it compan\w+|tech compan\w+|technology compan\w+)\b/i],
  ['Real estate', /\b(real estate|property developers?|builders|realty)\b/i],
  ['Construction', /\b(construction|infrastructure compan\w+|epc)\b/i],
  ['Hospitality', /\b(hospitality|hotels?|restaurants?|resorts?)\b/i],
  ['Automotive', /\b(automotive|automobile\w*|auto dealers?|dealerships?|oems?)\b/i],
  ['FMCG', /\b(fmcg|consumer goods|cpg|food and beverage|f&b)\b/i],
  ['Energy', /\b(energy|oil and gas|oil & gas|power compan\w+|renewables?|solar)\b/i],
  ['Telecom', /\b(telecom\w*)\b/i],
  ['Media', /\b(media|publishing|broadcast\w*|advertising agenc\w+)\b/i],
  ['Textiles', /\b(textiles?|garments?|apparel)\b/i],
  ['Agriculture', /\b(agricultur\w+|agri\w*|farming)\b/i],
  ['Government', /\b(government|public sector|psus?|municipal\w*)\b/i],
  ['Professional services', /\b(law firms?|consulting firms?|accounting firms?|ca firms?|staffing)\b/i]
];

// ---- Who ------------------------------------------------------------------
// How each function is written in ordinary sentences. "IT" is matched in
// capitals only (in `caseSensitive`) so the pronoun "it" is never a department.
const FN_WORDS = {
  it: { re: /information technology|tech(?:nology)?|infosec|cyber ?security|infrastructure|digital/, cs: /\bIT\b|\bI\.T\.?/ },
  finance: { re: /finance|financial|accounts|accounting|treasury/ },
  hr: { re: /hr|human resources?|talent|recruit(?:ment|ing)|payroll|l&d|learning and development/ },
  operations: { re: /operations|ops|plant|production/ },
  procurement: { re: /procurement|purchas(?:e|ing)|sourcing/ },
  supply_chain: { re: /supply chain|logistics|warehous(?:e|ing)|transport(?:ation)?|distribution/ },
  admin: { re: /admin(?:istration)?|facilit(?:y|ies)/ },
  marketing: { re: /marketing|brand|growth/ },
  sales: { re: /sales|business development|revenue/ },
  fleet: { re: /fleet/ },
  maintenance: { re: /maintenance/ },
  safety: { re: /safety|ehs|hse/ },
  engineering: { re: /engineering|r&d/ },
  legal: { re: /legal|compliance/ },
  product: { re: /product/ },
  data: { re: /data|analytics/ },
  quality: { re: /quality/ },
  customer: { re: /customer (?:success|service|support|experience|care)/ }
};
// Words that show a function is named as the buyer, not as the thing sold:
// "IT heads", "head of finance", "the HR department", "people who run operations".
const PERSON = 'heads?|managers?|directors?|leaders?|leadership|teams?|departments?|dept|decision[- ]?makers?|people|folks|chiefs?|vps?|vice presidents?|executives?|officers?|professionals?|buyers?|in-?charges?|function';
const RUNS = 'run|runs|running|manage|manages|managing|handle|handles|handling|lead|leads|leading|head|heads|heading|look after|looks after|looking after|oversee|oversees|responsible for|in charge of';
// C-titles name both the function and the level.
const C_TITLES = { cio: 'it', cto: 'it', ciso: 'it', cfo: 'finance', chro: 'hr', coo: 'operations', cmo: 'marketing', cro: 'sales' };
const OWNERS = { test: (t) => /\b(founders?|co-?founders?|owners?|promoters?|proprietors?|ceos?|managing directors?|business heads?|entrepreneurs?)\b/i.test(t) || /\bMDs?\b/.test(t) };
// What is sold -> the department that usually buys it. Used only when the
// brief names no buyer, and always shown as an assumption with a question.
const PRODUCT_BUYERS = [
  ['hr', /\b(hrms|hris|payroll|recruit\w+|hiring|attendance|employee (engagement|benefits|wellness|training)|background (check|verification)|staffing|appraisal)\b/i],
  ['it', /\b(cyber ?security|cloud|erp|software development|it (services|support|infrastructure)|data cent(er|re)|network\w*|laptops?|servers?|saas|managed services|devops|helpdesk)\b/i],
  ['finance', /\b(accounting|invoic\w+|expense\w*|tax\w*|audit\w*|bookkeeping|payments?|lending|loans?|insurance|treasury)\b/i],
  ['fleet', /\b(fleet|telematics|gps track\w+|vehicle track\w+|dashcams?|fuel cards?)\b/i],
  ['supply_chain', /\b(freight|warehouse management|wms|tms|shipping|last[- ]mile|logistics software)\b/i],
  ['procurement', /\b(raw materials?|packaging|industrial supplies|spare parts|vendor management)\b/i],
  ['marketing', /\b(seo|advertis\w+|marketing automation|social media|lead generation|content marketing|branding|pr services)\b/i],
  ['sales', /\b(crm|sales (training|enablement|automation)|dialer)\b/i],
  ['admin', /\b(office (supplies|furniture|space)|housekeeping|facility management|cafeteria|pantry|security guards?|co-?working|travel desk)\b/i],
  ['safety', /\b(ppe|safety (equipment|training|gear)|fire safety)\b/i],
  ['maintenance', /\b(amc|maintenance services|lubricants?|predictive maintenance)\b/i],
  ['legal', /\b(contract management|legal services|compliance software)\b/i],
  ['customer', /\b(call cent(er|re)|chatbots?|customer support software|helpdesk software)\b/i]
];

// Designations written for a function at each level. Every one of these is
// read back by the title reader as that function (checked in the tests).
const NAME = { it: 'IT', finance: 'Finance', hr: 'HR', operations: 'Operations', procurement: 'Procurement', supply_chain: 'Supply Chain', admin: 'Administration', marketing: 'Marketing', sales: 'Sales', fleet: 'Fleet', maintenance: 'Maintenance', safety: 'Safety', engineering: 'Engineering', legal: 'Legal', product: 'Product', data: 'Data', quality: 'Quality', customer: 'Customer Success' };
const CHIEFS = {
  it: ['CIO', 'CTO', 'Chief Information Officer', 'Chief Technology Officer'], finance: ['CFO', 'Chief Financial Officer'],
  hr: ['CHRO', 'Chief Human Resources Officer', 'Chief People Officer'], operations: ['COO', 'Chief Operating Officer'],
  procurement: ['Chief Procurement Officer'], supply_chain: ['Chief Supply Chain Officer'], marketing: ['CMO', 'Chief Marketing Officer'],
  sales: ['CRO', 'Chief Revenue Officer', 'Chief Sales Officer'], legal: ['Chief Legal Officer'], data: ['Chief Data Officer'],
  product: ['Chief Product Officer'], safety: ['Chief Safety Officer'], quality: ['Chief Quality Officer'],
  engineering: ['Chief Engineering Officer']
};
const OWNER_TITLES = ['Founder', 'Co-Founder', 'CEO', 'Managing Director', 'Owner'];
const headTitles = (f) => [`Head of ${NAME[f]}`, `${NAME[f]} Head`, `${NAME[f]} Director`, `Director of ${NAME[f]}`, `VP ${NAME[f]}`, `Vice President ${NAME[f]}`, `GM ${NAME[f]}`];
const managerTitles = (f) => [`${NAME[f]} Manager`, `Senior Manager ${NAME[f]}`, `${NAME[f]} Lead`];

const uniq = (list) => { const seen = new Set(); return list.filter((x) => { const k = String(x).toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }); };
const num = (s) => parseInt(String(s).replace(/[, ]/g, '').replace(/k$/i, '000'), 10);
const label = (f) => (f === 'general_management' ? 'Founders / owners' : roles.functionLabel(f));

function readPlaces(text) {
  const out = [];
  let rest = ' ' + text + ' ';
  // "US" and "UK" count only in capitals ("contact us" is not a country).
  for (const [re, name] of [[/\bU\.?S\.?A?\b\.?/g, 'US'], [/\bU\.?K\b\.?/g, 'UK']]) {
    if (re.test(rest)) { out.push(name); rest = rest.replace(re, ' '); }
  }
  let low = rest.toLowerCase();
  for (const [word, name] of PLACES) {
    const re = new RegExp(`\\b${word}\\b`, 'g');
    if (re.test(low)) { out.push(name); low = low.replace(re, ' '); }
  }
  return uniq(out);
}

function readSize(text) {
  const n = '(\\d[\\d,]*k?)';
  const unit = '\\s*\\+?\\s*(?:employees|employee|staff|people|headcount|team members|workers)';
  let m;
  if ((m = new RegExp(`${n}\\s*(?:-|–|to|and)\\s*${n}${unit}`, 'i').exec(text))) return { min: num(m[1]), max: num(m[2]), assumed: false };
  if ((m = new RegExp(`(?:more than|over|above|at least|minimum|min|>)\\s*${n}${unit}`, 'i').exec(text))) return { min: num(m[1]), max: null, assumed: false };
  if ((m = new RegExp(`${n}\\s*\\+${unit}`, 'i').exec(text))) return { min: num(m[1]), max: null, assumed: false };
  if ((m = new RegExp(`(?:less than|fewer than|under|below|up to|upto|maximum|max|<)\\s*${n}${unit}`, 'i').exec(text))) return { min: null, max: num(m[1]), assumed: false };
  if (/\b(start-?ups?|small business(es)?|small compan\w+)\b/i.test(text)) return { min: null, max: 50, assumed: true, word: 'small companies' };
  if (/\b(smes?|smbs?|msmes?|mid-?size\w*|mid-?market|medium[- ]sized?)\b/i.test(text)) return { min: 50, max: 1000, assumed: true, word: 'mid-sized companies' };
  if (/\b(enterprises?|large compan\w+|large corporat\w+|big compan\w+|fortune \d+)\b/i.test(text)) return { min: 1000, max: null, assumed: true, word: 'large companies' };
  return null;
}
function sizeText(s) {
  const range = s.min && s.max ? `${s.min} to ${s.max} employees` : s.min ? `${s.min} or more employees` : `up to ${s.max} employees`;
  return s.assumed ? `${s.word} (taken as ${range})` : range;
}

// Functions named as the buyer (each with the seniority written next to it,
// when there is one), and functions that only appear as the thing sold.
// `rest` is the text with those phrases taken out, so "IT heads" does not
// also count as a general wish for heads.
const TOP_WORD = /heads?\b|directors?|leaders?|leadership|decision|chiefs?|vps?\b|vice president|executives?/i;
function readFunctions(text) {
  const stated = new Map(); // fn -> { top, managers }
  let rest = text;
  const note = (f, phrase) => {
    const cur = stated.get(f) || { top: false, managers: false };
    const p = phrase.replace(/general managers?|managing directors?/gi, ' ');
    if (/managers?\b/i.test(p)) cur.managers = true;
    if (TOP_WORD.test(p)) cur.top = true;
    stated.set(f, cur);
  };
  const join = '(?:\\s*(?:,|/|&|and|or)\\s*[\\w ]{1,30}?)?';
  const lead = '(?:the\\s+|their\\s+)?(?:[\\w ]{1,30}?(?:,|/|&|and|or)\\s*)?';
  const shapes = (fn, tail) => `${fn}${join}\\s+(?:${PERSON})\\b|\\b(?:${PERSON})\\s+(?:of|for|in|from)\\s+${lead}${fn}${tail}|\\b(?:${RUNS})\\s+${lead}${fn}${tail}`;
  const hits = [];
  for (const [f, w] of Object.entries(FN_WORDS)) {
    const all = [...text.matchAll(new RegExp(shapes(`\\b(?:${w.re.source})`, '\\b'), 'gi'))];
    if (w.cs) all.push(...text.replace(/\bit\b/g, '  ').matchAll(new RegExp(shapes(`(?:${w.cs.source})`, ''), 'g')));
    for (const m of all) { note(f, m[0]); hits.push(m[0]); }
  }
  for (const [c, f] of Object.entries(C_TITLES)) {
    const re = new RegExp(`\\b${c}s?\\b`, 'gi');
    if (re.test(text)) { const cur = stated.get(f) || { top: false, managers: false }; cur.top = true; stated.set(f, cur); rest = rest.replace(re, ' '); }
  }
  for (const h of hits.sort((a, b) => b.length - a.length)) rest = rest.split(h).join(' ');
  const owners = OWNERS.test(text);
  const fromProduct = PRODUCT_BUYERS.filter(([, re]) => re.test(text)).map(([f]) => f);
  return { stated: [...stated.entries()].map(([fn, l]) => ({ fn, ...l })), owners, fromProduct: uniq(fromProduct), rest };
}

// How senior: top (C-level, VP, Head / Director) and/or managers.
function readLevels(text) {
  const low = text.toLowerCase().replace(/general managers?|managing directors?|managed|management/g, ' ');
  const top = /\b(decision[- ]?makers?|heads?|directors?|leaders?|leadership|senior|cxos?|c-?level|c-?suite|chiefs?|vps?|vice presidents?|executives|top management|cio|cto|cfo|coo|cmo|chro|ciso)\b/.test(low);
  const managers = /\bmanagers?\b|\bmid-?level\b|\bmiddle management\b/.test(low);
  return { top, managers, stated: top || managers };
}

// Designations the user wrote out themselves ("CIO", "Head of IT", "plant managers").
function readTitles(text) {
  const found = [];
  const patterns = [
    /\bchief [a-z]+(?: [a-z]+)? officers?\b/gi,
    /\b(?:CIO|CTO|CFO|COO|CEO|CMO|CHRO|CISO|CRO|CDO|CPO)s?\b/g,
    /\b(?:head|director|vp|vice president|svp|avp|gm|general manager|dgm|agm)s?(?: of| -|,)? (?:the )?[A-Za-z&]+(?: [A-Z][A-Za-z&]+)?\b/gi,
    /\b[A-Za-z&]+(?: [A-Za-z&]+)? (?:heads?|directors?|managers?|leads?|vps?|vice presidents?|general managers?|controllers?|in-?charges?)\b/gi
  ];
  for (const re of patterns) for (const m of text.matchAll(re)) found.push(m[0]);
  const out = [];
  for (const raw of found) {
    let t = raw.replace(/\s+/g, ' ').trim()
      .replace(/^(?:the|their|our|all|any|and|or|to|reach|target|like|as|with|for|of|by|only|also|then|senior most|such as)\s+/i, '')
      .replace(/\b(heads|directors|managers|leads|officers|controllers|vps|presidents)\b/gi, (w) => w.slice(0, -1))
      .replace(/^(CIO|CTO|CFO|COO|CEO|CMO|CHRO|CISO|CRO|CDO|CPO)s$/, '$1');
    if (t.split(' ').length > 5) continue;
    const r = roles.read(t);
    // must name a real department; a bare "senior manager" or "the manager" is not a designation to search
    if (!r.confident || !r.functions.some((f) => f !== 'general_management') && !OWNERS.test(t) && !/^C[A-Z]{2,3}$/.test(t)) continue;
    if (/\b(compan|business|firm|client|customer|prospect|account|decision|people|team|department)\w*/i.test(t) && !/customer (success|service|support|experience)/i.test(t)) continue;
    t = t.split(' ').map((w) => (/^[A-Z&]{2,}$/.test(w) || /^(of|and|the|for)$/i.test(w) ? (/^(of|and|the|for)$/i.test(w) ? w.toLowerCase() : w) : w.charAt(0).toUpperCase() + w.slice(1))).join(' ').replace(/\bIt\b/g, 'IT').replace(/\bHr\b/g, 'HR').replace(/\bVp\b/g, 'VP').replace(/\bGm\b/g, 'GM');
    out.push({ title: t, level: r.level });
  }
  const seen = new Set();
  return out.filter((x) => { const k = x.title.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 20);
}

function readExclusions(text) {
  const out = [];
  for (const m of text.matchAll(/\b(?:not|no|exclude|excluding|except|without|avoid|skip|don'?t (?:want|need|include))\s+([^.;\n]{2,80})/gi)) {
    for (const part of m[1].split(/\s*(?:,|\/|\band\b|\bor\b)\s*/)) {
      const p = part.replace(/^(?:any|the|those|people who are|people from|from)\s+/i, '').trim();
      if (p && p.split(' ').length <= 3 && !/^(more|less|sure|only|just|yet|need|want|matter)\b/i.test(p)) out.push(p);
    }
  }
  return uniq(out).slice(0, 8);
}

function readCount(text) {
  const m = /\b(\d{1,2})\s*(?:people|persons?|contacts?|prospects?|leads?|decision[- ]?makers?|names)?\s*(?:per|in each|at each|from each|for each|in every|from every|each)\s*(?:company|account|firm|organi[sz]ation)\b/i.exec(text);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  return n >= 1 && n <= 25 ? n : null;
}

// ---- Putting it together --------------------------------------------------
// functions: [{ fn, top, managers }] - each department with its own levels.
function buildGroups({ functions, owners, titles }) {
  const anyTop = owners || functions.some((f) => f.top);
  const p1 = [], p2 = [];
  if (owners) p1.push(...OWNER_TITLES);
  for (const f of functions) {
    if (f.top) p1.push(...(CHIEFS[f.fn] || []), ...headTitles(f.fn));
    if (f.managers) (anyTop ? p2 : p1).push(...managerTitles(f.fn));
  }
  for (const t of titles) (t.level >= 4 || !anyTop ? p1 : p2).push(t.title);
  const groups = [];
  if (p1.length) groups.push({ label: anyTop || titles.some((t) => t.level >= 4) ? 'Decision-makers' : 'Managers', titles: uniq(p1) });
  if (p2.length) groups.push({ label: 'Managers', titles: uniq(p2) });
  return groups.map((g, i) => ({ priority: i + 1, ...g }));
}

const OPT_REGION = [['India', 'People based in India.'], ['US', 'People based in the US.'], ['UK', 'People based in the UK.'], ['UAE', 'People based in the UAE.'], ['Europe', 'People based in Europe.'], ['Anywhere', 'People based anywhere.']];
const OPT_DEPT = ['it', 'finance', 'hr', 'operations', 'procurement', 'marketing', 'sales'].map((f) => [label(f), `The buyer is the ${NAME[f]} department.`]).concat([['Founders / owners', 'The buyers are founders and owners.']]);
const OPT_LEVEL = [['Decision-makers only', 'Decision-makers only.'], ['Decision-makers first, then managers', 'Decision-makers first, then managers.'], ['Managers only', 'Managers only.']];

function fromRules(text) {
  const places = readPlaces(text);
  const anywhere = !places.length && ANYWHERE.test(text);
  const industries = INDUSTRIES.filter(([, re]) => re.test(text)).map(([name]) => name);
  const fn = readFunctions(text);
  const lv = readLevels(fn.rest);
  return {
    places, anywhere, industries, size: readSize(text), count: readCount(text), exclude: readExclusions(text),
    functions: fn.stated, owners: fn.owners, fromProduct: fn.fromProduct, top: lv.top, managers: lv.managers, levelStated: lv.stated, titles: readTitles(text), ai: []
  };
}

function profile(text, f) {
  const questions = [];
  const understood = [];
  let fns = f.functions.map((x) => ({ ...x }));
  let assumedBuyer = false;
  if (!fns.length) for (const t of f.titles) for (const name of roles.read(t.title).functions) if (NAME[name] && !fns.some((x) => x.fn === name)) fns.push({ fn: name, top: false, managers: false, fromTitle: true });
  if (!fns.length && !f.owners && f.fromProduct.length) { fns = f.fromProduct.slice(0, 2).map((fn) => ({ fn, top: false, managers: false })); assumedBuyer = true; }

  // Seniority: what is written next to a department, plus what is said in
  // general; when nothing is said at all, decision-makers first, then managers.
  const anyStated = f.levelStated || fns.some((x) => x.top || x.managers);
  const assumedLevel = !anyStated && !f.owners && !f.titles.length && fns.length > 0;
  for (const x of fns) {
    if (x.fromTitle) continue; // only the designations the user wrote
    if (f.top) x.top = true;
    if (f.managers) x.managers = true;
    if (!x.top && !x.managers) { x.top = true; x.managers = assumedLevel; }
  }
  const groups = buildGroups({ functions: fns, owners: f.owners, titles: f.titles });
  const functions = fns.map((x) => x.fn);
  const top = fns.some((x) => x.top), managers = fns.some((x) => x.managers);

  const who = [...(f.owners ? ['Founders / owners'] : []), ...functions.map(label)];
  if (groups.length) {
    const mixed = fns.length > 1 && fns.some((x) => x.top !== fns[0].top || x.managers !== fns[0].managers);
    const lv = (x) => (x.top && x.managers ? 'decision-makers, then managers' : x.top ? 'decision-makers' : x.managers ? 'managers' : 'as named');
    const levels = mixed ? fns.map((x) => `${label(x.fn)} ${lv(x)}`).join('; ')
      : top && managers ? 'decision-makers first (C-level, VP, Head / Director), then managers' : top ? 'decision-makers (C-level, VP, Head / Director)' : managers ? 'managers' : 'the designations you named';
    const value = mixed ? `${f.owners ? 'Founders / owners; ' : ''}${levels}` : `${who.length ? who.join(', ') : 'The designations you named'}: ${f.owners && !fns.length && !f.titles.length ? 'the people who run the company' : levels}`;
    understood.push({ label: 'Who', value, assumed: assumedBuyer || assumedLevel, note: assumedBuyer ? 'department guessed from what you sell' : assumedLevel ? 'seniority not stated' : '' });
  } else understood.push({ label: 'Who', value: 'Not clear yet', assumed: true, note: 'no department or designation found' });
  understood.push(f.places.length ? { label: 'Where', value: f.places.join('; '), assumed: false } : { label: 'Where', value: 'Anywhere', assumed: !f.anywhere, note: f.anywhere ? '' : 'no country or region found' });
  understood.push(f.industries.length ? { label: 'Industries', value: f.industries.join(', '), assumed: false } : { label: 'Industries', value: 'Any', assumed: false });
  if (f.size) understood.push({ label: 'Company size', value: sizeText(f.size), assumed: !!f.size.assumed, note: 'companies outside this size are skipped; a company whose size cannot be found is kept' });
  if (f.count) understood.push({ label: 'People per company', value: String(f.count), assumed: false });
  if (f.exclude.length) understood.push({ label: 'Not wanted', value: f.exclude.join(', '), assumed: false, note: 'people whose designation, and companies whose industry or name, contains one of these words are left out' });

  if (!groups.length) questions.push({ id: 'buyer', question: 'Which department decides on buying this?', why: 'I could not find a department or a designation in your description.', options: OPT_DEPT.map(([l, a]) => ({ label: l, add: a })) });
  else if (assumedBuyer) questions.push({ id: 'buyer', question: `You did not say who buys. I assumed ${functions.map(label).join(' and ')} from what you sell. Is that right?`, why: 'The department decides every designation that is searched.', options: [{ label: `Yes, ${functions.map(label).join(' and ')}`, add: functions.map((x) => `The buyer is the ${NAME[x]} department.`).join(' ') }, ...OPT_DEPT.filter(([l]) => !functions.map(label).includes(l)).map(([l, a]) => ({ label: l, add: a }))] });
  if (!f.places.length && !f.anywhere) questions.push({ id: 'region', question: 'Where should the people be based?', why: 'Without a region, people from any country are accepted.', options: OPT_REGION.map(([l, a]) => ({ label: l, add: a })) });
  if (groups.length && assumedLevel) questions.push({ id: 'level', question: 'How senior should they be?', why: 'You did not say, so I took decision-makers first and managers after them.', options: OPT_LEVEL.map(([l, a]) => ({ label: l, add: a })) });

  const people = groups.map((g) => g.titles.join(', ')).join(' > ');
  return {
    text,
    by: f.ai.length ? 'rules + AI' : 'rules',
    aiFilled: f.ai,
    industries: f.industries, regions: f.places, companySize: f.size ? { min: f.size.min, max: f.size.max, assumed: !!f.size.assumed } : null,
    functions, owners: f.owners, peoplePerCompany: f.count, exclude: f.exclude,
    groups, understood, questions,
    ready: groups.length > 0,
    // the two fields the run already takes
    icp: people ? (f.industries.length ? `${f.industries.join(', ')}; ${people}` : people) : '',
    geography: f.places.join('; '),
    // company size as the run takes it ("50-1000", "500+", "-50") and the not-wanted words
    size: f.size ? (f.size.min && f.size.max ? `${f.size.min}-${f.size.max}` : f.size.min ? `${f.size.min}+` : `-${f.size.max}`) : '',
    excludeText: f.exclude.join(', ')
  };
}

// ---- Optional AI reading --------------------------------------------------
const AI_SYSTEM = `You read a seller's description of their ideal B2B customer. Reply with JSON only:
{"industries": [], "regions": [], "buyer_functions": [], "seniority": [], "titles": [], "people_per_company": null}
industries: industries of the target companies, as the text states them. regions: countries, states or cities where the people should be. buyer_functions: departments that decide on the purchase, only from: ${Object.keys(NAME).join(', ')}, general_management. seniority: any of "top", "managers". titles: job titles the text names or clearly implies (at most 12). Use only what the text supports; leave a field empty when the text does not say. Never add a person, a company or an explanation.`;

async function askAi(text, cfg, { fetchImpl = fetch, counter = null } = {}) {
  const body = { model: cfg.model, temperature: 0, max_tokens: 500, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: AI_SYSTEM }, { role: 'user', content: text }] };
  if (counter) counter.llmCalls = (counter.llmCalls || 0) + 1;
  const res = await fetchImpl(GROQ_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.apiKey}` }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`AI ${res.status}`);
  const data = await res.json();
  const content = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  try { return JSON.parse(content); } catch { const m = String(content || '').match(/\{[\s\S]*\}/); return m ? JSON.parse(m[0]) : null; }
}

// The AI only fills what the rules left empty; its words pass the same
// readers as the user's own (places list, title reader), so it cannot add a
// region or a designation the app does not understand.
function mergeAi(f, ai) {
  if (!ai || typeof ai !== 'object') return f;
  const strings = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.length <= 60).slice(0, 12) : []);
  const out = { ...f, ai: [] };
  if (!f.places.length && !f.anywhere) { const p = readPlaces(strings(ai.regions).join(' ; ')); if (p.length) { out.places = p; out.ai.push('region'); } }
  if (!f.industries.length) { const t = strings(ai.industries).join(' ; '); const ind = INDUSTRIES.filter(([, re]) => re.test(t)).map(([n]) => n); if (ind.length) { out.industries = ind; out.ai.push('industries'); } }
  if (!f.functions.length && !f.owners) {
    const fns = strings(ai.buyer_functions).map((x) => x.toLowerCase().trim());
    const known = uniq(fns.filter((x) => NAME[x]));
    if (known.length) { out.functions = known.slice(0, 4).map((fn) => ({ fn, top: false, managers: false })); out.fromProduct = []; out.ai.push('department'); }
    else if (fns.includes('general_management')) { out.owners = true; out.ai.push('department'); }
  }
  if (!f.levelStated) { const s = strings(ai.seniority); if (s.includes('top') || s.includes('managers')) { out.top = s.includes('top'); out.managers = s.includes('managers'); out.levelStated = true; out.ai.push('seniority'); } }
  if (!f.titles.length) {
    const titles = strings(ai.titles).map((t) => ({ title: t.trim(), r: roles.read(t) })).filter((x) => x.r.confident && x.r.level >= 2 && !/[{}[\]<>|;:]/.test(x.title)).map((x) => ({ title: x.title, level: x.r.level }));
    if (titles.length) { out.titles = titles; out.ai.push('designations'); }
  }
  if (!f.count && Number.isInteger(ai.people_per_company) && ai.people_per_company >= 1 && ai.people_per_company <= 25) { out.count = ai.people_per_company; out.ai.push('people per company'); }
  return out;
}

// The same reading through the app's main AI model (ai.js), in a fixed schema.
const AI_SCHEMA = {
  type: 'object',
  properties: {
    industries: { type: 'array', items: { type: 'string' } },
    regions: { type: 'array', items: { type: 'string' } },
    buyer_functions: { type: 'array', items: { type: 'string', enum: [...Object.keys(NAME), 'general_management'] } },
    seniority: { type: 'array', items: { type: 'string', enum: ['top', 'managers'] } },
    titles: { type: 'array', items: { type: 'string' } },
    people_per_company: { type: ['integer', 'null'] }
  },
  required: ['industries', 'regions', 'buyer_functions', 'seniority', 'titles', 'people_per_company'],
  additionalProperties: false
};
const CLAUDE_SYSTEM = `You read a seller's description of their ideal B2B customer and fill in a form.
industries: industries of the target companies, as the text states them.
regions: countries, states or cities where the people should be based.
buyer_functions: the departments that would decide on buying what is sold. If the text names the buyer, use that. If it only says what is sold, give the one or two departments that normally own that purchase.
seniority: "top" for decision-makers (heads, directors, VPs, chiefs), "managers" for managers; both if both are wanted; empty if the text does not say.
titles: job titles the text itself names (at most 12); empty if it names none.
people_per_company: the number of people wanted per company, or null.
Use only what the text supports. Leave a field empty rather than guess, except buyer_functions as described.`;

// text -> profile. `ai` is the main AI config (ai.js, preferred); `llm` the
// older optional one. Either only fills what the rules left empty.
async function understand(text, { ai = null, llm = null, fetchImpl, counter } = {}) {
  const t = String(text || '').replace(/\r/g, '').trim().slice(0, MAX_TEXT);
  if (!t) return { text: '', by: 'rules', aiFilled: [], industries: [], regions: [], companySize: null, functions: [], owners: false, peoplePerCompany: null, exclude: [], groups: [], understood: [], questions: [], ready: false, icp: '', geography: '' };
  let facts = fromRules(t);
  if (ai && (ai.configured || ai.client)) {
    try { facts = mergeAi(facts, await aiModel.askJson({ system: CLAUDE_SYSTEM, user: t, schema: AI_SCHEMA, maxTokens: 2000 }, ai, { counter })); } catch (err) { logger.warn(`brief: AI reading skipped (${aiModel.describeError(err)})`); }
  } else if (llm && llm.apiKey) {
    try { facts = mergeAi(facts, await askAi(t, llm, { fetchImpl, counter })); } catch (err) { logger.warn(`brief: AI reading skipped (${err.message})`); }
  }
  return profile(t, facts);
}

module.exports = { understand, fromRules, mergeAi, buildGroups, readPlaces, readSize, readFunctions, readLevels, readTitles, readExclusions, readCount, NAME, CHIEFS, headTitles, managerTitles, OWNER_TITLES };
