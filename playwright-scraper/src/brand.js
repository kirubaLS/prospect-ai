// Keeps the people-data supplier out of everything a customer can see.
//
// The supplier's name lives only in server-side code and settings. This file
// is the boundary: publicView() renames supplier-named keys and values in
// every JSON reply, publicMessage() rewrites an error message that came from
// the supplier, and resolveMode() maps the public names of the link-lookup
// modes to the internal ones. Data the user gave or that describes a person
// (a company called "Apollo Hospitals") is never touched: only keys, a few
// known mode values and supplier error text are changed.
const SUPPLIER = /apollo(?:\.io)?/gi;

// internal resolve mode <-> public name
const MODE_OUT = { apollo: 'enrich', 'apollo+search': 'enrich+search' };
const MODE_IN = { enrich: 'apollo', 'enrich+search': 'apollo+search' };
const resolveMode = (v) => MODE_IN[v] || v;

const publicKey = (k) => (k === 'apollo' ? 'usage' : /^apollo[A-Z]/.test(k) ? 'source' + k.slice(6) : k);
// keys whose value is a provider/mode name rather than data
const NAME_KEYS = new Set(['resolvedBy', 'resolve', 'initialSource', 'source']);

function publicView(v, key = '', inSources = false) {
  if (Array.isArray(v)) return v.map((x) => publicView(x, key, inSources));
  if (v && typeof v === 'object' && !(v instanceof Date) && !Buffer.isBuffer(v)) {
    const out = {};
    for (const [k, val] of Object.entries(v)) out[publicKey(k)] = publicView(val, k, inSources || k === 'fieldSources');
    return out;
  }
  if (typeof v === 'string' && key === 'resolve' && !inSources) return MODE_OUT[v] || v;
  if (typeof v === 'string' && (NAME_KEYS.has(key) || inSources)) return /^apollo$/i.test(v) ? 'database' : v;
  return v;
}

// An error message written by the supplier client -> wording without the
// supplier's name or its request paths.
function publicMessage(msg) {
  return String(msg == null ? '' : msg)
    .replace(/APOLLO_API_KEY/g, 'the data source key')
    .replace(/\/?(?:api\/v1\/)?(?:mixed_people|mixed_companies|people|organizations)\/[a-z_/]+/gi, 'the request')
    .replace(/"Apollo enrichment"/g, '"paid enrichment"')
    .replace(/Apollo (search|enrichment|credits?)/g, (m, w) => (w === 'enrichment' ? 'paid enrichment' : w === 'search' ? 'database search' : w))
    .replace(/^Apollo\b|(?<=[.:] )Apollo\b/g, 'The data source')
    .replace(SUPPLIER, 'the data source');
}

// Wraps a source so every error it throws carries a public message. The
// original text stays on err.internalMessage for the server log.
function hideSupplier(source) {
  const wrap = (fn) => async (...args) => {
    try { return await fn(...args); } catch (err) {
      if (err && typeof err.message === 'string' && !err.internalMessage) { err.internalMessage = err.message; err.message = publicMessage(err.message); }
      throw err;
    }
  };
  return { ...source, searchPeople: wrap(source.searchPeople), findOrganization: wrap(source.findOrganization), enrichPeople: wrap(source.enrichPeople), isFatal: (err) => source.isFatal(err && err.internalMessage ? { message: err.internalMessage } : err) };
}

module.exports = { publicView, publicKey, publicMessage, hideSupplier, resolveMode };
