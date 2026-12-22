// Row verification state: how much of "this person holds this role at this
// company today" has been confirmed, and by what.
//
//   Verified    the LinkedIn profile itself was read recently and shows a
//               current position at this company with an in-ICP designation
//   Likely      a LinkedIn search result showed the designation and the
//               employer, but the profile was not read (or the read is old)
//   Unverified  the designation or employer comes only from the database, or
//               the person has no usable LinkedIn profile URL / full name
//   Rejected    the checks found the person has left, or is outside the ICP
//
// The state is derived from facts already on the row, so it can be recomputed
// at any time and never drifts from them.
const fields = require('./fields');

const FRESH_DAYS = 90; // a profile read older than this no longer counts as "today"
const STATES = ['Verified', 'Likely', 'Unverified', 'Rejected'];

function ageDays(isoDate, now) {
  const t = Date.parse(isoDate);
  return Number.isFinite(t) ? Math.floor((now - t) / 86400000) : null;
}

function isPerson(r) {
  return !!r && (!r.companyStatus || r.companyStatus === 'Found') && !!r.name;
}

// -> { state, note, checks: { identity, title, employer } } or null for a
// row that is not a person (a "Company not found" line).
function verification(r, { now = Date.now(), freshDays = FRESH_DAYS } = {}) {
  if (!isPerson(r)) return null;
  const short = fields.missing(r, ['profileUrl', 'name']);
  const identity = short.length ? 'none' : 'found';
  const title = r.titleSource === 'LinkedIn profile' ? 'profile' : /^LinkedIn/i.test(r.titleSource || '') ? 'search' : 'database';
  const employer = /^Current employer confirmed/i.test(r.employerCheck || '') ? 'profile' : /search result/i.test(r.employerCheck || '') ? 'search' : 'none';
  const checks = { identity, title, employer };
  const age = r.checkedAt ? ageDays(r.checkedAt, now) : null;
  const when = r.checkedAt ? `checked ${r.checkedAt}` : 'never checked on LinkedIn';

  if (r.leftCompany) return { state: 'Rejected', note: `left the company: ${r.leftCompany}`, checks };
  if (r.icpMismatch) return { state: 'Rejected', note: `outside the ICP: ${r.icpMismatch}`, checks };
  if (identity === 'none') return { state: 'Unverified', note: short.includes('profileUrl') ? 'no LinkedIn profile URL found' : 'full name not confirmed (surname masked)', checks };

  const src = { profile: 'LinkedIn profile', search: 'LinkedIn search result', database: 'database only', none: 'not confirmed' };
  const what = `designation: ${src[title]}; employer: ${src[employer]}; ${when}`;
  if (title === 'profile' && employer === 'profile') {
    if (age != null && age > freshDays) return { state: 'Likely', note: `${what} - that is ${age} days ago, re-check to verify`, checks };
    return { state: 'Verified', note: what, checks };
  }
  if (title !== 'database' && employer !== 'none') {
    const missing = [title !== 'profile' && 'designation', employer !== 'profile' && 'current employer'].filter(Boolean).join(' and ');
    return { state: 'Likely', note: `${what} - read the profile to confirm the ${missing}`, checks };
  }
  return { state: 'Unverified', note: what, checks };
}

// Writes verification / verificationNote onto the row (blank for non-person rows).
function stamp(r, opts) {
  const v = verification(r, opts);
  r.verification = v ? v.state : '';
  r.verificationNote = v ? v.note : '';
  r.verificationChecks = v ? v.checks : null;
  return r;
}

function countStates(rows, opts) {
  const out = { verified: 0, likely: 0, unverified: 0, rejected: 0 };
  for (const r of rows || []) { const v = verification(r, opts); if (v) out[v.state.toLowerCase()]++; }
  return out;
}

module.exports = { verification, stamp, countStates, isPerson, STATES, FRESH_DAYS };
