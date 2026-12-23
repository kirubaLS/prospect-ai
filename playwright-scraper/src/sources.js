// People-data sources behind one interface, so the rest of the pipeline never
// calls a vendor directly and a source can be added or swapped without
// touching the job engine.
//
// A source is an object with:
//   name                         internal id, e.g. 'apollo' (not customer-facing)
//   capabilities                 { organizationLookup, enrich } - what it can do
//   newLedger()                  per-job call/credit counter
//   searchPeople(org, filters, opts)   -> { people, total }
//       org      { id?, domain?, name }
//       filters  { titles, seniorities, locations, perPage, page, includeSimilar }
//   findOrganization(company, opts)    -> { organization, matchedBy, reason }
//   enrichPeople(people, opts)         -> { people, requested, enriched }
//       same length and order as the input; completes name / profile URL
//   isFatal(err)                 true when retrying other companies is pointless
//
// A person returned by a source has at least:
//   apolloId (the source's own id), name, firstName, lastMasked, nameMasked,
//   title, seniority, departments, profileUrl, location, company
// Emails and phone numbers are never part of it.
const apollo = require('./apollo');
const { hideSupplier } = require('./brand');

const REQUIRED = ['name', 'searchPeople', 'newLedger'];

function defineSource(spec) {
  for (const k of REQUIRED) if (!spec[k]) throw new Error(`people source is missing "${k}"`);
  const unsupported = (what) => async () => { throw new Error(`the ${spec.name} people source does not support ${what}`); };
  return {
    capabilities: { organizationLookup: !!spec.findOrganization, enrich: !!spec.enrichPeople, ...(spec.capabilities || {}) },
    findOrganization: unsupported('organization lookup'),
    enrichPeople: unsupported('enrichment'),
    isFatal: () => false,
    ...spec
  };
}

function apolloSource(apiKey) {
  // errors leave this source without the supplier's name (see brand.js)
  return hideSupplier(defineSource({
    name: 'apollo',
    newLedger: apollo.newLedger,
    searchPeople: (org, filters, opts) => apollo.searchPeople(apiKey, org, filters, opts),
    findOrganization: (company, opts) => apollo.findOrganization(apiKey, company, opts),
    enrichPeople: (people, opts) => apollo.enrichPeople(apiKey, people, opts),
    isFatal: (err) => /rejected the API key|plan/i.test(String(err && err.message))
  }));
}

// name -> factory(env) returning a source, or null when it is not configured
const registry = new Map();
function registerSource(name, factory) { registry.set(name, factory); }
registerSource('apollo', (env) => (env.APOLLO_API_KEY ? apolloSource(env.APOLLO_API_KEY) : null));

// The configured source: PEOPLE_SOURCE names it (default 'apollo').
function sourceFromEnv(env = process.env) {
  const name = String(env.PEOPLE_SOURCE || 'apollo').toLowerCase();
  if (name === 'fake') require('./fakesource'); // test-only source, loaded on request
  const factory = registry.get(name);
  if (!factory) throw new Error(`unknown PEOPLE_SOURCE "${name}" (available: ${[...registry.keys()].join(', ')})`);
  return factory(env);
}

// Engine functions accept either a source or, as before, a bare Apollo API key.
function asSource(x) {
  if (x && typeof x === 'object' && typeof x.searchPeople === 'function') return x;
  if (typeof x === 'string' && x) return apolloSource(x);
  throw new Error('the people data source is not configured on the server');
}

module.exports = { defineSource, apolloSource, registerSource, sourceFromEnv, asSource };
