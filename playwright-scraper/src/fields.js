// Per-field "valid result" tests and the waterfall that uses them.
//
// A waterfall fills the fields a person is missing by trying steps in order
// (cheapest or most exact first). A step's answer for a field is kept only if
// it passes that field's test; a person leaves the waterfall as soon as every
// wanted field is valid, so later (costlier) steps only see who is still
// short. Each kept field records which step supplied it.

function text(v) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); }
const ok = { ok: true, reason: '' };
const bad = (reason) => ({ ok: false, reason });

// field -> (value, person) -> { ok, reason }
const validators = {
  // A personal LinkedIn profile, not a company page, a search page or a post.
  profileUrl(v) {
    const s = text(v);
    if (!s) return bad('empty');
    if (!/^https?:\/\/([a-z0-9-]+\.)?linkedin\.com\/in\/[^/?#\s]+/i.test(s)) return bad('not a linkedin.com/in/ profile URL');
    return ok;
  },
  // A complete name: not the masked preview ("Priya Na***n").
  name(v, p = {}) {
    const s = text(v);
    if (!s) return bad('empty');
    if (p.nameMasked || s.includes('*')) return bad('surname is masked');
    if (!/\p{L}/u.test(s)) return bad('no letters');
    if (s.length > 120) return bad('too long to be a name');
    return ok;
  },
  title(v) {
    const s = text(v);
    if (!s) return bad('empty');
    if (!/\p{L}/u.test(s)) return bad('no letters');
    if (s.length > 200) return bad('too long to be a job title');
    return ok;
  },
  location(v) {
    const s = text(v);
    if (!s) return bad('empty');
    if (!/\p{L}/u.test(s)) return bad('no letters');
    if (s.length > 120) return bad('too long to be a location');
    if (/experience|education|connections|followers/i.test(s)) return bad('profile text, not a location');
    return ok;
  },
  company(v) {
    const s = text(v);
    if (!s) return bad('empty');
    if (!/[\p{L}\p{N}]/u.test(s)) return bad('no letters or digits');
    return ok;
  }
};

function check(field, value, person) {
  const fn = validators[field];
  if (!fn) throw new Error(`no validator for field "${field}"`);
  return fn(value, person);
}

// Wanted fields this person does not validly have yet.
function missing(person, wanted) {
  return wanted.filter((f) => !check(f, person[f], person).ok);
}

// people  array of person objects
// steps   [{ name, run(people, ctx) -> people | void, sourceOf?(person) }]
//         run gets the whole list (it should skip people who are complete)
//         and may mutate it or return a replacement of the same length and
//         order. Throwing stops the waterfall with that error.
// opts    { fields: wanted field names, ctx, onStep(name, { filled, stillShort }) }
// Returns the final list. Each person gets
//   fieldSources  { field: step name }   for fields a step supplied
//   fieldIssues   { field: reason }      for answers that failed their test
async function waterfall(people, steps, { fields: wanted, ctx = {}, initialSource = null, onStep = null } = {}) {
  if (!Array.isArray(wanted) || !wanted.length) throw new Error('waterfall needs the list of wanted fields');
  let list = people;
  const note = (p, key, field, value) => { p[key] = { ...(p[key] || {}), [field]: value }; };
  if (initialSource) for (const p of list) for (const f of wanted) if (check(f, p[f], p).ok && !(p.fieldSources && p.fieldSources[f])) note(p, 'fieldSources', f, initialSource);

  for (const step of steps) {
    const before = list.map((p) => missing(p, wanted));
    if (!before.some((m) => m.length)) break;
    const next = await step.run(list, ctx);
    if (Array.isArray(next)) {
      if (next.length !== list.length) throw new Error(`waterfall step "${step.name}" changed the number of people`);
      list = next;
    }
    let filled = 0;
    list.forEach((p, i) => {
      for (const f of before[i]) {
        const res = check(f, p[f], p);
        if (res.ok) {
          filled++;
          note(p, 'fieldSources', f, (step.sourceOf && step.sourceOf(p)) || step.name);
          if (p.fieldIssues && p.fieldIssues[f]) { const { [f]: _gone, ...rest } = p.fieldIssues; p.fieldIssues = rest; }
        } else if (text(p[f]) && res.reason !== 'surname is masked') {
          // The step answered, but the answer is not usable: drop it so a
          // later step can try, and remember why.
          note(p, 'fieldIssues', f, `${step.name}: ${res.reason}`);
          p[f] = '';
        }
      }
    });
    if (onStep) onStep(step.name, { filled, stillShort: list.filter((p) => missing(p, wanted).length).length });
  }
  return list;
}

module.exports = { validators, check, missing, waterfall };
