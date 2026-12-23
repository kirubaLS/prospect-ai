// What a search must not return: the workspace's do-not-contact list and, when
// asked, people the workspace already has from earlier searches.
const db = require('./db');

const MAX_ENTRIES = 20000;
const fail = (status, message) => Object.assign(new Error(message), { status });

// "https://www.linkedin.com/in/Jane-Doe/?x=1" -> "jane-doe"; null when it is not a person profile.
function profileKey(url) {
  const m = String(url || '').trim().toLowerCase().match(/linkedin\.com\/in\/([^/?#\s]+)/);
  if (!m) return null;
  try { return decodeURIComponent(m[1]); } catch { return m[1]; }
}
// "https://www.Acme.com/about" or "acme.com" -> "acme.com"; null when it does not read as a domain.
function domainKey(text) {
  const t = String(text || '').trim().toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/^www\./, '').split(/[/?#\s]/)[0];
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(t) && !/linkedin\.com$/.test(t) ? t : null;
}

// One entry per line (or comma): a LinkedIn profile address or a company website.
function parse(text) {
  const out = { profile: new Set(), domain: new Set(), unread: 0 };
  for (const line of String(text || '').split(/[\n,;]+/)) {
    const t = line.trim();
    if (!t) continue;
    const p = profileKey(t); const d = p ? null : domainKey(t);
    if (p) out.profile.add(p); else if (d) out.domain.add(d); else out.unread++;
  }
  return out;
}

async function summary(ctx) {
  const r = await db.one("select count(*) filter (where kind = 'profile')::int as people, count(*) filter (where kind = 'domain')::int as companies from workspace_exclusions where workspace_id = $1", [ctx.workspaceId]);
  const latest = (await db.query('select kind, value from workspace_exclusions where workspace_id = $1 order by id desc limit 8', [ctx.workspaceId])).rows;
  return { people: r.people, companies: r.companies, latest };
}
async function add(ctx, text) {
  const got = parse(text);
  const n = got.profile.size + got.domain.size;
  if (!n) throw fail(400, 'nothing to add - paste LinkedIn profile addresses or company websites, one per line');
  const have = await summary(ctx);
  if (have.people + have.companies + n > MAX_ENTRIES) throw fail(400, `the list can hold ${MAX_ENTRIES} entries`);
  let added = 0;
  for (const [kind, set] of [['profile', got.profile], ['domain', got.domain]]) {
    if (!set.size) continue;
    const r = await db.query('insert into workspace_exclusions (workspace_id, kind, value) select $1, $2, unnest($3::text[]) on conflict do nothing', [ctx.workspaceId, kind, [...set]]);
    added += r.rowCount;
  }
  return { added, already: n - added, unread: got.unread, ...(await summary(ctx)) };
}
async function clear(ctx) { const r = await db.query('delete from workspace_exclusions where workspace_id = $1', [ctx.workspaceId]); return r.rowCount; }

// Everything a running search needs, loaded once at its start (by the worker, as the system).
async function loadFor(job) {
  const skip = { profiles: new Set(), domains: new Set(), known: new Set() };
  if (!db.enabled()) return skip;
  for (const r of (await db.query('select kind, value from workspace_exclusions where workspace_id = $1', [job.workspaceId])).rows) (r.kind === 'profile' ? skip.profiles : skip.domains).add(r.value);
  if (job.params && job.params.skipKnown) {
    for (const r of (await db.query('select distinct profile_url from people where workspace_id = $1 and search_id <> $2 and profile_url is not null', [job.workspaceId, job.id])).rows) { const k = profileKey(r.profile_url); if (k) skip.known.add(k); }
  }
  return skip;
}

// -> the people to keep, and how many were dropped.
function filterPeople(skip, people) {
  if (!skip || (!skip.profiles.size && !skip.known.size)) return { keep: people, dropped: 0 };
  const keep = people.filter((p) => { const k = profileKey(p.profileUrl); return !k || (!skip.profiles.has(k) && !skip.known.has(k)); });
  return { keep, dropped: people.length - keep.length };
}
const companyBlocked = (skip, domain) => { const d = domainKey(domain); return !!(skip && d && skip.domains.has(d)); };

module.exports = { profileKey, domainKey, parse, summary, add, clear, loadFor, filterPeople, companyBlocked, MAX_ENTRIES };
