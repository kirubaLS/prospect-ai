// Role-based picker: buying roles, scores and pick order.
const assert = require('assert');
const picker = require('../src/picker');
const { pickOrder } = require('../src/jobs');

const P = (name, title, extra = {}) => ({ name, title, icpFit: 100, priority: 1, ...extra });
const names = (list) => list.map((p) => p.name);

// buying role = function + tier
assert.strictEqual(picker.buyingRole('Chief Information Officer').label, 'IT decision-maker');
assert.strictEqual(picker.buyingRole('IT Manager').label, 'IT manager');
assert.strictEqual(picker.buyingRole('Head of Finance').key, 'finance|decision-maker');
assert.strictEqual(picker.buyingRole('Wizard of Light').label, 'Other');
// a title that reads as two functions is placed under the one the ICP asked for
const both = picker.buyingRole('Head of Finance and IT', { functions: ['it'] });
assert.strictEqual(both.key, 'it|decision-maker');

// score: fit, less 10 per priority step, plus verification and activity
assert.strictEqual(picker.score({ icpFit: 100, priority: 1 }), 100);
assert.strictEqual(picker.score({ icpFit: 100, priority: 3 }), 80);
assert.strictEqual(picker.score({ icpFit: 85, priority: 1, verification: 'Verified', activity: 'HIGH' }), 101);
assert.strictEqual(picker.score({}), 0);

// one of each role before a second of any
const people = [
  P('it1', 'CIO'), P('it2', 'Head of IT'), P('it3', 'VP IT'),
  P('fin1', 'CFO', { priority: 2 }), P('itm', 'IT Manager', { priority: 3 }),
];
assert.deepStrictEqual(names(picker.order(people)), ['it1', 'fin1', 'itm', 'it2', 'it3']);
assert.deepStrictEqual(names(picker.pick(people, 2)), ['it1', 'fin1']);
assert.deepStrictEqual(picker.pick(people, 0), []);

// within one role: best score first, found-order for ties
const same = [P('a', 'Head of IT', { icpFit: 85 }), P('b', 'IT Director'), P('c', 'CIO'), P('d', 'VP IT', { verification: 'Verified' })];
assert.deepStrictEqual(names(picker.order(same)), ['d', 'b', 'c', 'a']);

// annotate explains the choice; nothing is lost or duplicated
const ann = picker.order(people.map((p) => ({ ...p })), { annotate: true });
assert.strictEqual(ann.length, people.length);
assert.match(ann[0].pickReason, /^best IT decision-maker/);
assert.match(ann[3].pickReason, /^2nd IT decision-maker/);

// pickOrder (jobs) stamps rows first: priority is read from the match label
const rows = [
  { name: 'x1', title: 'Head of IT', match: 'Priority 2: Head of IT', linkedinUrl: '' },
  { name: 'x2', title: 'IT Director', match: 'Priority 1: IT Director', linkedinUrl: '' },
  { name: 'x3', title: 'Finance Director', match: 'Priority 3: Finance Director', linkedinUrl: '' },
];
const o = pickOrder(rows);
assert.strictEqual(o[0].name, 'x2');
assert.strictEqual(o[1].name, 'x3');
assert.strictEqual(o[0].buyingRole, 'IT decision-maker');
console.log('picker tests passed');
