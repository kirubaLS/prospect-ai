// What each plan allows. PLACEHOLDER LIMITS, mirroring web/src/lib/plans.js:
// replace them with the real ones before launch (or override with PLAN_LIMITS,
// a JSON object like {"starter":{"verifiedPerMonth":500}}).
const DEFAULTS = {
  free: { name: 'Free', verifiedPerMonth: 25, concurrentSearches: 1, maxCompaniesPerSearch: 25 },
  starter: { name: 'Starter', verifiedPerMonth: 300, concurrentSearches: 2, maxCompaniesPerSearch: 200 },
  growth: { name: 'Growth', verifiedPerMonth: 1200, concurrentSearches: 5, maxCompaniesPerSearch: 500 },
  scale: { name: 'Scale', verifiedPerMonth: null, concurrentSearches: 10, maxCompaniesPerSearch: 2000 } // null = no monthly limit
};

function load(env = process.env) {
  const plans = JSON.parse(JSON.stringify(DEFAULTS));
  if (env.PLAN_LIMITS) {
    try { for (const [k, v] of Object.entries(JSON.parse(env.PLAN_LIMITS))) plans[k] = { ...(plans[k] || { name: k }), ...v }; } catch { /* keep defaults */ }
  }
  return plans;
}
const PLANS = load();
const planOf = (id) => PLANS[id] || PLANS.free;
const concurrencyCaps = () => Object.fromEntries(Object.entries(PLANS).map(([k, v]) => [k, v.concurrentSearches]));

module.exports = { PLANS, planOf, concurrencyCaps, load };
