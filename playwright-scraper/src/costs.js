// What a job spent, per row and in total, so the real cost of one verified
// person is known.
//
// Usage is counted in units (web search queries by provider, people-source
// credits, profile/activity actor runs, LLM calls) on two tallies:
//   the job ledger   everything the job spent, including people who were
//                    examined and then dropped
//   row.usage        what was spent on that one person
// Units are turned into money with a rate table. The defaults below are
// ESTIMATES of list prices, not invoices: set COST_RATES (JSON, USD per
// unit) on the server to your own contract prices, e.g.
//   COST_RATES={"webSearch":{"serper":0.0003},"enrichCredit":0.02,"actorRun":0.004}
const verify = require('./verify');

const DEFAULT_RATES = {
  webSearch: { serper: 0.001, tavily: 0.008, brave: 0.005, google: 0.005, default: 0.005 }, // per query
  enrichCredit: 0.02, // per people-source credit (enrichment, company lookup)
  actorRun: 0.005, // per profile / posts / comments / reactions actor run
  llmCall: 0.0005, // per designation-expansion call
  aiInputPerMTok: 4, // AI model, USD per million input tokens (claude-opus-5-5 list price)
  aiOutputPerMTok: 20 // AI model, USD per million output tokens
};

function ratesFromEnv(env = process.env) {
  let custom = {};
  if (env.COST_RATES) {
    try { custom = JSON.parse(env.COST_RATES); } catch (err) { throw new Error(`COST_RATES is not valid JSON: ${err.message}`); }
  }
  return { ...DEFAULT_RATES, ...custom, webSearch: { ...DEFAULT_RATES.webSearch, ...(custom.webSearch || {}) } };
}

const num = (v) => (Number.isFinite(v) ? v : 0);

// Adds `n` units of `kind` to each tally. kind: 'actorRuns' | 'enrichCredits' | 'llmCalls'
function add(tallies, kind, n = 1) {
  for (const t of [].concat(tallies || [])) if (t) t[kind] = num(t[kind]) + n;
}

// A tally in units -> { webSearch, credits, actorRuns, llm, total } in USD.
// A job ledger counts credits as estimatedCredits; a row as enrichCredits.
function costOf(tally, rates = DEFAULT_RATES) {
  const t = tally || {};
  const by = t.webSearchesBy || {};
  const counted = Object.values(by).reduce((a, n) => a + num(n), 0);
  let webSearch = 0;
  for (const [provider, n] of Object.entries(by)) webSearch += num(n) * (rates.webSearch[provider] ?? rates.webSearch.default);
  webSearch += Math.max(0, num(t.webSearches) - counted) * rates.webSearch.default; // queries with no provider recorded
  const credits = num(t.estimatedCredits != null ? t.estimatedCredits : t.enrichCredits) * rates.enrichCredit;
  const actorRuns = num(t.actorRuns) * rates.actorRun;
  const llm = num(t.llmCalls) * rates.llmCall + (num(t.aiInputTokens) * rates.aiInputPerMTok + num(t.aiOutputTokens) * rates.aiOutputPerMTok) / 1e6;
  const round = (x) => Math.round(x * 10000) / 10000;
  return { webSearch: round(webSearch), credits: round(credits), actorRuns: round(actorRuns), llm: round(llm), total: round(webSearch + credits + actorRuns + llm) };
}

// Job-level summary: total spend, how the rows ended up, and the spend per
// verified person (all spend, including on people who were dropped, divided
// by the people who came out Verified).
function summarize(ledger, rows, rates = DEFAULT_RATES, opts) {
  const cost = costOf(ledger, rates);
  const states = verify.countStates(rows, opts);
  const per = (n) => (n ? Math.round((cost.total / n) * 10000) / 10000 : null);
  return { ...cost, currency: 'USD', estimate: true, states, perVerified: per(states.verified), perVerifiedOrLikely: per(states.verified + states.likely) };
}

module.exports = { DEFAULT_RATES, ratesFromEnv, add, costOf, summarize };
