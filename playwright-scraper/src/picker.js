// Role-based picker: chooses which people to keep (or to examine first) for a
// company so that the result covers the buying group, instead of taking
// people in the order they were found.
//
// Every person has
//   a buying role   the job function they hold and the tier they hold it at:
//                   "IT decision-maker" (Head / Director and above),
//                   "IT manager" (Manager, Senior manager), "IT staff"
//   a score         ICP fit, less 10 per priority step, plus what has been
//                   confirmed about them (verification) and, last, activity
// order() walks the roles in rounds: round 1 takes the best person of each
// role (best role first), round 2 the second best of each, and so on. So
// four slots at a company with IT and Finance people give an IT
// decision-maker, a Finance decision-maker, an IT manager, ... rather than
// four IT heads; with only one role present it is plain best-score order.
const roles = require('./roles');

const TIERS = [[4, 'decision-maker'], [2, 'manager'], [0, 'staff']];

// title + the ICP role the person was matched under -> { key, label }
function buyingRole(title, icpRole = null) {
  const r = roles.read(title);
  const wanted = icpRole && icpRole.functions ? r.functions.filter((f) => icpRole.functions.includes(f)) : [];
  const fn = wanted[0] || r.functions[0] || null;
  if (!fn) return { key: 'other', label: 'Other' };
  const tier = TIERS.find(([min]) => r.level >= min)[1];
  return { key: `${fn}|${tier}`, label: `${roles.functionLabel(fn)} ${tier}` };
}

const VERIFICATION_POINTS = { Verified: 10, Likely: 5 };
const ACTIVITY_POINTS = { high: 6, medium: 3 };

// p: { icpFit, priority, verification, activity }
function score(p) {
  const fit = Number.isFinite(p.icpFit) ? p.icpFit : 0;
  const priority = Number.isFinite(p.priority) && p.priority > 0 ? p.priority : 1;
  return fit - 10 * (priority - 1) + (VERIFICATION_POINTS[p.verification] || 0) + (ACTIVITY_POINTS[String(p.activity || '').toLowerCase()] || 0);
}

// people  [{ title, icpRole?, icpFit, priority, verification, activity }]
// Returns the same objects in pick order (stable for equal scores). With
// `annotate` each gets pickScore and pickReason.
function order(people, { annotate = false } = {}) {
  const items = people.map((p, i) => ({ p, i, s: score(p), role: buyingRole(p.title, p.icpRole) }));
  const byRole = new Map();
  for (const it of items) { if (!byRole.has(it.role.key)) byRole.set(it.role.key, []); byRole.get(it.role.key).push(it); }
  for (const list of byRole.values()) list.sort((a, b) => b.s - a.s || a.i - b.i);
  const out = [];
  for (let round = 0; out.length < items.length; round++) {
    const row = [...byRole.values()].map((list) => list[round]).filter(Boolean).sort((a, b) => b.s - a.s || a.i - b.i);
    for (const it of row) {
      if (annotate) {
        it.p.pickScore = it.s;
        it.p.pickReason = round === 0 ? `best ${it.role.label} at this company (score ${it.s})` : `${ordinal(round + 1)} ${it.role.label} (score ${it.s}), after one of each role`;
      }
      out.push(it.p);
    }
  }
  return out;
}

function ordinal(n) { return n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`; }

// The `target` people to keep.
function pick(people, target, opts) {
  return order(people, opts).slice(0, Math.max(0, target));
}

module.exports = { buyingRole, score, order, pick };
