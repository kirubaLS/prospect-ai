// LOG_FORMAT=json writes one JSON object per line (for log collectors); the default is plain text.
const JSON_LOGS = process.env.LOG_FORMAT === 'json';
function ts() {
  return new Date().toISOString();
}
const line = (level, args) => JSON.stringify({ time: ts(), level, pid: process.pid, message: args.map((a) => (typeof a === 'string' ? a : a instanceof Error ? a.message : JSON.stringify(a))).join(' ') });

module.exports = JSON_LOGS ? {
  info: (...args) => console.log(line('info', args)),
  warn: (...args) => console.warn(line('warn', args)),
  error: (...args) => console.error(line('error', args))
} : {
  info: (...args) => console.log(`[${ts()}]`, ...args),
  warn: (...args) => console.warn(`[${ts()}] WARN`, ...args),
  error: (...args) => console.error(`[${ts()}] ERROR`, ...args)
};
