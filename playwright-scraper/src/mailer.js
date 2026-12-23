// Outgoing email (password reset, invitations). One adapter: an HTTP email
// service with a Resend-style API (POST <EMAIL_API_URL> with a bearer key and
// { from, to, subject, text, html }). Without EMAIL_API_KEY and EMAIL_FROM no
// mail is sent and callers are told so.
//
// NOT TESTED AGAINST A LIVE EMAIL SERVICE: send one real message before launch.
const logger = require('./logger');

const cfg = (env = process.env) => ({ key: env.EMAIL_API_KEY || '', from: env.EMAIL_FROM || '', url: env.EMAIL_API_URL || 'https://api.resend.com/emails' });
const configured = (env = process.env) => { const c = cfg(env); return !!(c.key && c.from); };
const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

// -> true when the service accepted the message; false when mail is not set up or the service refused.
async function send({ to, subject, text, button = null }, { fetchImpl = fetch, env = process.env } = {}) {
  const c = cfg(env);
  if (!c.key || !c.from) return false;
  const html = `<div style="font:15px/1.5 system-ui,sans-serif;color:#1c2333;max-width:520px">${text.split('\n\n').map((p) => `<p>${esc(p)}</p>`).join('')}${button ? `<p><a href="${esc(button.url)}" style="display:inline-block;background:#2f5bea;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px">${esc(button.label)}</a></p><p style="color:#667;font-size:13px">Or open this address: ${esc(button.url)}</p>` : ''}</div>`;
  try {
    const res = await fetchImpl(c.url, { method: 'POST', headers: { Authorization: `Bearer ${c.key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: c.from, to: [to], subject, text: button ? `${text}\n\n${button.label}: ${button.url}` : text, html }) });
    if (!res.ok) { logger.warn(`email to ${to.replace(/^(.).*(@.*)$/, '$1***$2')} was refused (${res.status})`); return false; }
    return true;
  } catch (err) { logger.warn(`email could not be sent: ${err.message}`); return false; }
}

const passwordReset = (to, url, opts) => send({ to, subject: 'Choose a new password for Prospect Finder', text: 'Someone asked to set a new password for this address.\n\nThe link works once and for 1 hour. If it was not you, ignore this message; your password stays the same.', button: { label: 'Choose a new password', url } }, opts);
const invitation = (to, { workspaceName, inviterName, role, url }, opts) => send({ to, subject: `${inviterName || 'A colleague'} invited you to ${workspaceName} on Prospect Finder`, text: `${inviterName || 'A colleague'} invited you to join the workspace "${workspaceName}" as ${role}.\n\nThe link works once and for 7 days.`, button: { label: 'Join the workspace', url } }, opts);

module.exports = { configured, send, passwordReset, invitation };
