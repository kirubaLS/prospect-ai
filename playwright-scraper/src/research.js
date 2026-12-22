// Capped web research: finds people the people source does not list, for a
// company that is still short of candidates. It runs only for the shortfall,
// spends at most `maxSearches` queries per company, and keeps a person only
// when the search result itself proves every claim:
//   identity   the result is a personal LinkedIn profile (linkedin.com/in/...)
//   employer   the company is named in the result's own title line
//              ("Name - Title - Company | LinkedIn"), not just in the snippet,
//              where a past employer could be mentioned
//   title      the title in that line is one of the designations searched
//   geography  the location shown, when one is shown, is in the wanted area
// Each person carries the evidence: the URL, the quoted result title, the
// query, the provider and the date. Nothing is inferred or generated.
const logger = require('./logger');
const websearch = require('./websearch');
const fields = require('./fields');

const TITLES_PER_QUERY = 4;
const today = (now) => new Date(now || Date.now()).toISOString().slice(0, 10);
const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const STOP = ['the', 'and', 'ltd', 'limited', 'pvt', 'private', 'inc', 'llc', 'llp', 'group', 'company', 'co', 'of', 'com', 'www'];
const companyWords = (name) => norm(name).split(' ').filter((w) => w.length >= 3 && !STOP.includes(w));

// "Tamil Nadu, India" is satisfied by "Chennai, Tamil Nadu, India"; the most
// specific part of each wanted location must appear.
function inGeography(location, wanted) {
  if (!wanted || !wanted.length) return true;
  const loc = norm(location);
  return wanted.some((w) => { const first = norm(String(w).split(',')[0]); return first && loc.includes(first); });
}

// One query per chunk of titles, most important titles first.
function buildQueries(company, titles) {
  const name = String(company || '').replace(/"/g, '').trim();
  const clean = [...new Set((titles || []).map((t) => String(t).replace(/["()]/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean))];
  const qs = [];
  for (let i = 0; i < clean.length; i += TITLES_PER_QUERY) {
    const chunk = clean.slice(i, i + TITLES_PER_QUERY).map((t) => `"${t}"`);
    qs.push(`"${name}" ${chunk.length > 1 ? `(${chunk.join(' OR ')})` : chunk[0]} site:linkedin.com/in`);
  }
  return qs;
}

// A search result -> a proven person, or { skip: reason }.
function personFromResult(r, { company, titles, locations, matches }) {
  if (!fields.check('profileUrl', r.url).ok) return { skip: 'not a personal LinkedIn profile' };
  const parsed = websearch.parseTitle(r.title);
  if (!parsed.name || !fields.check('name', parsed.name).ok) return { skip: 'no name in the result title' };
  if (!parsed.title || !parsed.company) return { skip: 'result title does not show both a designation and an employer' };
  const words = companyWords(company);
  if (!words.length || !words.some((w) => norm(parsed.company).includes(w))) return { skip: `employer shown is "${parsed.company}"` };
  if (!matches(parsed.title, titles)) return { skip: `designation shown is "${parsed.title}"` };
  const location = websearch.parseLocation(r.snippet);
  if (location && !inGeography(location, locations)) return { skip: `location shown is "${location}"` };
  return { name: parsed.name.trim(), title: parsed.title, companySeen: parsed.company, location, profileUrl: r.url.split('?')[0].replace(/\/+$/, '') };
}

// org      { name }
// groups   [{ label, titles }] in priority order
// opts     { providers, limit, maxSearches, locations, matches(title, titles),
//            isKnown(person) -> true when already a candidate, counter,
//            fetchImpl, now }
// Returns { people, searches, skipped: { reason: n }, exhausted }.
async function findPeople(org, groups, opts = {}) {
  const { providers = [], limit = 1, maxSearches = 3, locations = [], matches, isKnown = () => false } = opts;
  if (typeof matches !== 'function') throw new Error('research needs a title matcher');
  const out = [];
  const skipped = {};
  const seenUrls = new Set();
  let searches = 0;
  let exhausted = false;
  const date = today(opts.now);
  const gl = websearch.countryCode(locations);

  search:
  for (const group of groups) {
    for (const q of buildQueries(org.name, group.titles)) {
      if (out.length >= limit || searches >= maxSearches) break search;
      let results = null;
      let used = null;
      for (const provider of providers) {
        if (provider.exhausted) continue;
        try {
          results = await websearch.webSearch(provider, q, { fetchImpl: opts.fetchImpl, gl, counter: opts.counter });
          used = provider.name;
          break;
        } catch (err) {
          if (!err.quota) throw err;
          provider.exhausted = true;
          logger.warn(`${provider.name}: ${err.message} - trying the next provider`);
        }
      }
      if (!results) { exhausted = true; break search; }
      searches++;
      for (const r of results) {
        if (out.length >= limit) break;
        const p = personFromResult(r, { company: org.name, titles: group.titles, locations, matches });
        if (p.skip) { const k = p.skip.replace(/"[^"]*"/, '...'); skipped[k] = (skipped[k] || 0) + 1; continue; }
        if (seenUrls.has(p.profileUrl.toLowerCase()) || isKnown(p)) continue;
        seenUrls.add(p.profileUrl.toLowerCase());
        out.push({
          ...p,
          firstName: p.name.split(/\s+/)[0],
          group: group.label,
          searchTitles: group.titles,
          provider: used,
          evidence: [{ claims: ['identity', 'designation', 'employer', ...(p.location ? ['location'] : [])], url: p.profileUrl, quote: String(r.title || '').trim(), snippet: String(r.snippet || '').slice(0, 240), query: q, provider: used, date }]
        });
      }
    }
  }
  return { people: out, searches, skipped, exhausted };
}

module.exports = { findPeople, personFromResult, buildQueries, inGeography };
