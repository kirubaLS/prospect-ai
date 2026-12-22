// AI reading for job titles the rule reader cannot read.
//
// roles.read() handles titles with a seniority word and a department word.
// Titles like "HRBP", "HRIS Manager", "Site Leader" or "Workplace Lead" have
// neither in a form the rules know. Those are sent to the AI model in
// batches; for each it returns the department and the seniority band, or says
// it is not a job title / not clear. A reading is used only if it names a
// department and a band the app knows, and it is stored with the reader
// (roles.learn), so the same title is never asked twice and everything
// downstream (fit, buying role, picker) treats it like any other title -
// marked "read by AI" wherever the reading is shown.
const roles = require('./roles');
const ai = require('./ai');
const logger = require('./logger');

const BATCH = 40;
const MAX_CALLS = 3; // per learn() call: at most 120 titles
const FUNCTIONS = ['it', 'finance', 'hr', 'operations', 'procurement', 'supply_chain', 'admin', 'marketing', 'sales', 'fleet', 'maintenance', 'safety', 'engineering', 'legal', 'product', 'data', 'quality', 'customer', 'general_management'];
const asked = new Map(); // title -> true (learned) | false (asked, no usable reading)
const ASKED_MAX = 20000;

const SYSTEM = `You classify B2B job titles for a prospecting tool. For each title give the department the person works in and their seniority band.

Departments (use exactly one of these ids):
it (IT, information systems, security, HR/finance systems such as HRIS or ERP count as it only when the role is about the system itself), finance, hr (people, talent, HR business partners), operations (running a plant, site, terminal, branch or business unit day to day), procurement, supply_chain (logistics, warehousing, transport, distribution), admin (administration, facilities, workplace, office), marketing, sales, fleet, maintenance, safety, engineering, legal (legal, compliance), product, data, quality, customer (customer success, service, support), general_management (runs the whole company or a whole business).
Use "none" when the title names no department you can tell.

Seniority bands (0-7):
0 Junior (intern, trainee) | 1 Staff (individual contributor, executive, officer, analyst, specialist, business partner without a senior word) | 2 Manager (manager, lead, supervisor) | 3 Senior manager (senior manager, DGM, AGM, AVP, controller, senior business partner) | 4 Head / Director (head, director, general manager) | 5 VP | 6 C-level (chief officers, managing director, president) | 7 Owner (founder, owner, promoter).

Titles come from many countries, India included. Judge the title as written; do not guess from what a person with that title might also do. Set is_job_title to false for text that is not a job title (a company name, a sentence, a skill list). Return every title exactly as given, in the same order.`;

const SCHEMA = {
  type: 'object',
  properties: {
    readings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          is_job_title: { type: 'boolean' },
          department: { type: 'string', enum: [...FUNCTIONS, 'none'] },
          level: { type: 'integer', enum: [0, 1, 2, 3, 4, 5, 6, 7] }
        },
        required: ['title', 'is_job_title', 'department', 'level'],
        additionalProperties: false
      }
    }
  },
  required: ['readings'],
  additionalProperties: false
};

const clean = (t) => String(t || '').replace(/\s+/g, ' ').trim();
// Titles worth asking about: real text, not read by the rules, not asked before.
function unread(titles) {
  const out = [];
  const seen = new Set();
  for (const raw of titles || []) {
    const t = clean(raw);
    if (!t || t.length > 80 || seen.has(t) || asked.has(t)) continue;
    seen.add(t);
    if (!roles.read(t).confident) out.push(t);
  }
  return out;
}

// Reads the unread titles among `titles` with the AI and teaches the reader.
// Never throws: a failed call leaves the titles unread, as before.
// Returns { asked, learned }.
async function learn(titles, cfg, { counter = null } = {}) {
  const todo = unread(titles);
  if (!todo.length || !cfg || !(cfg.configured || cfg.client)) return { asked: 0, learned: 0 };
  let learned = 0, sent = 0;
  for (let i = 0, calls = 0; i < todo.length && calls < MAX_CALLS; i += BATCH, calls++) {
    const batch = todo.slice(i, i + BATCH);
    let reply;
    try {
      reply = await ai.askJson({ system: SYSTEM, user: batch.map((t, n) => `${n + 1}. ${t}`).join('\n'), schema: SCHEMA, maxTokens: 6000 }, cfg, { counter });
    } catch (err) {
      logger.warn(`    AI title reading skipped (${ai.describeError(err)})`);
      break;
    }
    sent += batch.length;
    const wanted = new Set(batch);
    for (const t of batch) remember(t, false); // asked, unless a usable reading follows
    for (const r of Array.isArray(reply && reply.readings) ? reply.readings : []) {
      const t = clean(r && r.title).replace(/^\d+\.\s*/, '');
      if (!wanted.has(t) || !r.is_job_title || !FUNCTIONS.includes(r.department) || !Number.isInteger(r.level) || r.level < 0 || r.level > 7) continue;
      roles.learn(t, { functions: [r.department], level: r.level });
      remember(t, true);
      learned++;
    }
  }
  if (sent) logger.info(`    AI read ${learned} of ${sent} designation${sent === 1 ? '' : 's'} the rules could not read`);
  return { asked: sent, learned };
}

function remember(t, ok) {
  if (asked.size >= ASKED_MAX) asked.delete(asked.keys().next().value);
  asked.set(t, ok);
}

module.exports = { learn, unread, FUNCTIONS, _asked: asked };
