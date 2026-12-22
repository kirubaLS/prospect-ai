// The app's AI model: Claude, through the official Anthropic SDK.
//
// Used where rules run out and a judgement about language is needed:
//   - reading a job title the title reader could not read (titleai.js)
//   - reading a customer description the rules left gaps in (brief.js)
// Every call asks for JSON in a fixed schema (structured outputs), so the
// reply is always parseable and has exactly the fields asked for. Callers
// still check each value against their own rules before using it.
//
// Settings (server environment):
//   ANTHROPIC_API_KEY   turns the AI on
//   AI_MODEL            default claude-opus-5-5; claude-haiku-5-5 costs far
//                       less and is worth trying for these short, simple calls
//   AI_EFFORT           default low: these are short classification tasks
const Anthropic = require('@anthropic-ai/sdk');
const logger = require('./logger');

const DEFAULT_MODEL = 'claude-opus-5-5';
// Models that accept a server-side fallback when a safety check declines a request.
const FALLBACK_MODELS = /^claude-(opus-5|sonnet-5-5|fable-5)/;

function configFromEnv(env = process.env) {
  const apiKey = env.ANTHROPIC_API_KEY || null;
  return { apiKey, configured: !!apiKey, model: env.AI_MODEL || DEFAULT_MODEL, effort: env.AI_EFFORT || 'low' };
}

let shared = null;
function clientFor(cfg) {
  if (cfg.client) return cfg.client; // tests pass a stand-in
  if (!shared || shared.key !== cfg.apiKey) shared = { key: cfg.apiKey, client: new Anthropic({ apiKey: cfg.apiKey }) };
  return shared.client;
}

// One request, one JSON object back.
//   system, user   the instructions and the text to read
//   schema         JSON schema of the reply (objects need additionalProperties: false)
// Returns the parsed object. Throws when the AI is not configured, the model
// declined, the reply was cut off, or the reply is not the JSON asked for.
async function askJson({ system, user, schema, maxTokens = 4000 }, cfg, { counter = null } = {}) {
  if (!cfg || !(cfg.configured || cfg.client)) throw new Error('AI is not configured (ANTHROPIC_API_KEY)');
  const client = clientFor(cfg);
  const request = {
    model: cfg.model || DEFAULT_MODEL,
    max_tokens: maxTokens,
    system,
    messages: [{ role: 'user', content: user }],
    output_config: { effort: cfg.effort || 'low', format: { type: 'json_schema', schema } }
  };
  if (counter) counter.aiCalls = (counter.aiCalls || 0) + 1;
  let response;
  if (FALLBACK_MODELS.test(request.model)) {
    // If a safety check declines, the API re-runs the request on its default fallback model.
    response = await client.beta.messages.create({ ...request, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' });
  } else {
    response = await client.messages.create(request);
  }
  if (counter && response.usage) {
    counter.aiInputTokens = (counter.aiInputTokens || 0) + (response.usage.input_tokens || 0);
    counter.aiOutputTokens = (counter.aiOutputTokens || 0) + (response.usage.output_tokens || 0);
  }
  if (response.stop_reason === 'refusal') throw new Error('the AI model declined this request');
  if (response.stop_reason === 'max_tokens') throw new Error('the AI reply was cut off (max_tokens)');
  const text = (response.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
  try { return JSON.parse(text); } catch { throw new Error('the AI reply was not valid JSON'); }
}

// Errors worth showing in a log line without a stack: which kind of failure.
function describeError(err) {
  if (err instanceof Anthropic.RateLimitError) return 'AI rate limit reached';
  if (err instanceof Anthropic.AuthenticationError) return 'AI key rejected';
  if (err instanceof Anthropic.APIConnectionError) return 'AI service not reachable';
  if (err instanceof Anthropic.APIError) return `AI request failed (${err.status || 'no status'})`;
  return err && err.message ? err.message : String(err);
}

module.exports = { configFromEnv, askJson, describeError, DEFAULT_MODEL, _logger: logger };
