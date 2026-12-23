// A search ("job") as it is kept between processes. Keys and model settings
// are never stored: they are put back from the environment when a job is opened.
const SECRET_PARAMS = ['llm', 'ai', 'searchProviders'];
const TRANSIENT = new Set(['rows', 'fileBuffer', 'task', 'taskStatus', 'attempts', 'lockedBy', 'replacing']);

function toState(job, summary) {
  const state = {};
  for (const [k, v] of Object.entries(job)) if (!TRANSIENT.has(k) && !k.startsWith('_')) state[k] = v;
  state.params = { ...job.params };
  for (const k of SECRET_PARAMS) delete state.params[k];
  if (summary) state.summary = summary;
  return state;
}

function fromState(state, rows, secrets = {}) {
  return { ...state, params: { ...(state.params || {}), ...secrets }, rows: rows || [] };
}

module.exports = { toState, fromState, SECRET_PARAMS };
