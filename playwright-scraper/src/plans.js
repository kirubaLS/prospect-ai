// What each plan allows. PLACEHOLDER LIMITS, mirroring web/src/lib/plans.js:
// replace them with the real ones before launch (or override with PLAN_LIMITS,
// a JSON object like {"starter":{"verifiedPerMonth":500}}).
// Features follow the comparison table on the pricing page:
//   activityCheck  LinkedIn activity check (and the automatic rounds that use it)
//   export         Excel and CSV download (copying to a spreadsheet is always allowed)
//   filters        company size and "not wanted" filters
//   savedProfiles  saved customer profiles
//   aiTitles       AI reading of unusual designations
//   clients        client projects (folders for searches)
//   api            API keys and the "search finished" webhook
const BASIC = { activityCheck: false, export: false, filters: false, savedProfiles: false, aiTitles: false, clients: false, api: false };
const MID = { ...BASIC, activityCheck: true, export: true };
const FULL = { ...BASIC, activityCheck: true, export: true, filters: true, savedProfiles: true, aiTitles: true };
const ALL = { ...FULL, clients: true, api: true };
const DEFAULTS = {
  free: { name: 'Free', verifiedPerMonth: 25, concurrentSearches: 1, maxCompaniesPerSearch: 25, features: BASIC },
  starter: { name: 'Starter', verifiedPerMonth: 300, concurrentSearches: 2, maxCompaniesPerSearch: 200, features: MID },
  growth: { name: 'Growth', verifiedPerMonth: 1200, concurrentSearches: 5, maxCompaniesPerSearch: 500, features: FULL },
  scale: { name: 'Scale', verifiedPerMonth: null, concurrentSearches: 10, maxCompaniesPerSearch: 2000, features: ALL } // null = no monthly limit
};
// The lowest plan that has a feature, for "part of the X plan" messages.
function planWith(feature) {
  const hit = Object.values(PLANS).find((p) => p.features && p.features[feature]);
  return hit ? hit.name : 'a higher';
}

function load(env = process.env) {
  const plans = JSON.parse(JSON.stringify(DEFAULTS));
  if (env.PLAN_LIMITS) {
    try { for (const [k, v] of Object.entries(JSON.parse(env.PLAN_LIMITS))) plans[k] = { ...(plans[k] || { name: k }), ...v, features: { ...BASIC, ...((plans[k] || {}).features || {}), ...(v.features || {}) } }; } catch { /* keep defaults */ }
  }
  return plans;
}
const PLANS = load();
const planOf = (id) => PLANS[id] || PLANS.free;
const concurrencyCaps = () => Object.fromEntries(Object.entries(PLANS).map(([k, v]) => [k, v.concurrentSearches]));

module.exports = { PLANS, planOf, planWith, concurrencyCaps, load, FULL, ALL };
