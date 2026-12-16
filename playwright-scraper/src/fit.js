// ICP fit: decides whether a person's title fits what the user asked for, how
// well, and says why in plain words.
//
// The user's ICP arrives as priority groups of example titles. Each group is
// turned into a ROLE: the job functions those titles cover and the seniority
// range they span. A candidate then fits a group in one of two ways:
//   exact  their title contains one of the listed titles          fit 100
//   role   their title is not listed, but reads as the same        fit 70-85
//          function at a seniority inside the group's range
// Role matching is what lets "GM - Information Technology" fit a group that
// listed "IT Head, Head of IT". It only applies to titles the reader is
// confident about, never to excluded titles, and never below the group's
// lowest level.
const roles = require('./roles');

// A priority group of titles -> { label, functions, ranges, minLevel,
// maxLevel }, or null when no listed title shows a readable function and
// level. A group often mixes functions ("CIO, IT Head, Finance Manager"), so
// each function keeps its OWN seniority range in `ranges` ({ it: [4, 6],
// finance: [2, 2] }): listing a Finance Manager does not make an IT Manager fit.
function roleOf(titles, label = '') {
  const reads = (titles || []).map(roles.read).filter((r) => r.confident);
  if (!reads.length) return null;
  const ranges = {};
  for (const r of reads) for (const f of r.functions) ranges[f] = ranges[f] ? [Math.min(ranges[f][0], r.level), Math.max(ranges[f][1], r.level)] : [r.level, r.level];
  const levels = reads.map((r) => r.level);
  return { label, functions: Object.keys(ranges), ranges, minLevel: Math.min(...levels), maxLevel: Math.max(...levels) };
}

const span = ([lo, hi]) => (lo === hi ? roles.BANDS[lo] : `${roles.BANDS[lo]} to ${roles.BANDS[hi]}`);
// The whole role, or just one of its functions: "IT, Manager to Head / Director"
function describeRole(role, fn = null) {
  if (fn) return `${roles.functionLabel(fn)}, ${span(role.ranges[fn])}`;
  return role.functions.length === 1 ? describeRole(role, role.functions[0]) : role.functions.map((f) => describeRole(role, f)).join('; ');
}

// title     the candidate's title
// group     { titles, role?, label? }  (role from roleOf; omit for exact-only)
// ctx       { exact(title, titles) -> bool, excluded(title, titles) -> bool,
//             employees?: company headcount when known }
// Returns { fit, kind: 'exact' | 'role' | 'none', reason }.
function score(title, group, ctx = {}) {
  const t = String(title || '').trim();
  const label = group.label || (group.role && group.role.label) || 'the ICP';
  if (!t) return { fit: 0, kind: 'none', reason: 'no title' };
  if (ctx.excluded && ctx.excluded(t, group.titles || [])) return { fit: 0, kind: 'none', reason: `"${t}" is an excluded kind of title` };
  if (ctx.exact && ctx.exact(t, group.titles || [])) return { fit: 100, kind: 'exact', reason: `"${t}" is one of the designations listed for ${label}` };
  const role = group.role;
  if (!role) return { fit: 0, kind: 'none', reason: `"${t}" is not one of the designations listed for ${label}` };
  const r = roles.read(t);
  const read = `"${t}" reads as ${roles.describe(r)}`;
  if (!r.confident) return { fit: 0, kind: 'none', reason: `${read}; too unclear to match by role` };

  const shared = r.functions.filter((f) => role.functions.includes(f));
  if (!shared.length) {
    // At a very small company the person at the top makes every functional decision.
    const small = ctx.employees != null && ctx.employees > 0 && ctx.employees < 50;
    if (small && r.functions.includes('general_management') && r.level >= 6) {
      return { fit: 70, kind: 'role', reason: `${read}; at a company of ${ctx.employees} people the top person decides this, though ${label} asks for ${describeRole(role)}` };
    }
    return { fit: 0, kind: 'none', reason: `${read}; ${label} asks for ${describeRole(role)} - different function` };
  }
  // Judge against the range listed for each shared function and keep the best.
  let best = null;
  for (const f of shared) {
    const [lo, hi] = role.ranges[f];
    const ceiling = hi >= 6 ? 7 : hi + 1; // one level above the listed range still decides
    const asked = `${label} lists ${describeRole(role, f)}`;
    const v = r.level < lo ? { fit: 0, kind: 'none', reason: `${read}; ${asked} - too junior` }
      : r.level > ceiling ? { fit: 0, kind: 'none', reason: `${read}; ${asked} - more than one level above what was asked` }
      : r.level > hi ? { fit: 75, kind: 'role', reason: `${read}; same function, one level above what ${asked}` }
      : { fit: 85, kind: 'role', reason: `${read}; same function and level as ${asked}` };
    if (!best || v.fit > best.fit) best = v;
  }
  return best;
}

module.exports = { roleOf, describeRole, score };
