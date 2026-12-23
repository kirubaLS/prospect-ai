// "Continue with Google": the standard OAuth code flow, over plain HTTPS.
// Needs GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, and this redirect address
// registered at Google: <site>/auth/google/callback
//
// NOT TESTED AGAINST GOOGLE: only the request shapes and the account handling
// are covered by tests. Try a real sign-in before launch.
const crypto = require('crypto');

const cfg = (env = process.env) => ({ id: env.GOOGLE_CLIENT_ID || '', secret: env.GOOGLE_CLIENT_SECRET || '' });
const configured = (env = process.env) => { const c = cfg(env); return !!(c.id && c.secret); };
const fail = (status, message) => Object.assign(new Error(message), { status });

const newState = () => crypto.randomBytes(24).toString('base64url');
function authUrl(redirectUri, state, env = process.env) {
  return 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: cfg(env).id, redirect_uri: redirectUri, response_type: 'code', scope: 'openid email profile', state, prompt: 'select_account' });
}

// Code from the redirect -> the person's verified email and name, asked from Google server to server.
async function profileFromCode(code, redirectUri, { fetchImpl = fetch, env = process.env } = {}) {
  const c = cfg(env);
  const tokenRes = await fetchImpl('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ code, client_id: c.id, client_secret: c.secret, redirect_uri: redirectUri, grant_type: 'authorization_code' }).toString() });
  const token = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !token.access_token) throw fail(400, 'Google sign-in did not complete - try again');
  const infoRes = await fetchImpl('https://openidconnect.googleapis.com/v1/userinfo', { headers: { Authorization: `Bearer ${token.access_token}` } });
  const info = await infoRes.json().catch(() => ({}));
  if (!infoRes.ok || !info.email) throw fail(400, 'Google did not return an email address');
  if (info.email_verified !== true && info.email_verified !== 'true') throw fail(403, 'this Google address is not verified');
  return { email: String(info.email).toLowerCase(), name: String(info.name || '').slice(0, 100) };
}

module.exports = { configured, newState, authUrl, profileFromCode };
