// Thin client for the server API. Every call carries the browser's owner
// token so this browser only sees and controls its own runs.
function ownerToken() {
  let o = null;
  try { o = localStorage.getItem('owner'); } catch {}
  if (!o || !/^[\w-]{8,64}$/.test(o)) {
    o = (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)).replace(/[^\w-]/g, '');
    try { localStorage.setItem('owner', o); } catch {}
  }
  return o;
}
export const OWNER = ownerToken();

async function call(url, opts = {}) {
  const r = await fetch(url, { ...opts, headers: { ...(opts.headers || {}), 'X-Owner': OWNER } });
  const text = await r.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text }; }
  // the session ended (or was never there): the app shows the sign-in screen
  if (r.status === 401 && data && data.signedOut && url !== '/auth/me') window.dispatchEvent(new Event('signed-out'));
  if (!r.ok) { const e = new Error((data && data.error) || `${r.status} ${r.statusText}`); e.status = r.status; e.data = data; throw e; }
  return data;
}

const json = (method, body) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });

// Accounts, team and plan. Used only when the server has accounts turned on (see /config).
export const account = {
  config: () => call('/config'),
  me: () => call('/auth/me'),
  signUp: (b) => call('/auth/signup', json('POST', b)),
  signIn: (b) => call('/auth/login', json('POST', b)),
  signOut: () => call('/auth/logout', json('POST')),
  forgot: (email) => call('/auth/forgot', json('POST', { email })),
  reset: (token, password) => call('/auth/reset', json('POST', { token, password })),
  invitePreview: (token) => call('/auth/invite?token=' + encodeURIComponent(token)),
  acceptInvite: (token) => call('/auth/invite/accept', json('POST', { token })),
  switchWorkspace: (workspace) => call('/auth/switch', json('POST', { workspace })),
  changePassword: (current, next) => call('/auth/password', json('POST', { current, next })),
  members: () => call('/workspace/members'),
  invite: (email, role) => call('/workspace/invites', json('POST', { email, role })),
  cancelInvite: (email) => call('/workspace/invites?email=' + encodeURIComponent(email), { method: 'DELETE' }),
  setRole: (id, role) => call('/workspace/members/' + id, json('POST', { role })),
  removeMember: (id) => call('/workspace/members/' + id, { method: 'DELETE' }),
  deleteWorkspace: (confirm) => call('/workspace', json('DELETE', { confirm })),
  profiles: () => call('/profiles'),
  saveProfile: (name, brief, spec) => call('/profiles', json('POST', { name, brief, spec })),
  deleteProfile: (id) => call('/profiles/' + id, { method: 'DELETE' }),
  clients: () => call('/clients'),
  addClient: (name) => call('/clients', json('POST', { name })),
  deleteClient: (id) => call('/clients/' + id, { method: 'DELETE' }),
  setJobClient: (jobId, client) => call(`/jobs/${jobId}/client`, json('POST', { client })),
  exclusions: () => call('/exclusions'),
  addExclusions: (text) => call('/exclusions', json('POST', { text })),
  clearExclusions: () => call('/exclusions', { method: 'DELETE' }),
  requestRemoval: (body) => call('/privacy/removal', json('POST', body)),
  apiAccess: () => call('/workspace/api-keys'),
  createKey: (name) => call('/workspace/api-keys', json('POST', { name })),
  revokeKey: (id) => call('/workspace/api-keys/' + id, { method: 'DELETE' }),
  setWebhook: (url) => call('/workspace/webhook', json('POST', { url })),
  checkout: (plan, period) => call('/billing/checkout', json('POST', { plan, period })),
  portal: () => call('/billing/portal', json('POST'))
};

export const api = {
  presets: () => call('/presets'),
  brief: (text) => call('/brief', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) }),
  jobs: () => call('/jobs'),
  job: (id) => call(`/jobs/${id}`),
  rows: async (id) => { const all = []; let from = 0; for (;;) { const d = await call(`/jobs/${id}/rows?from=${from}`); all.push(...d.rows); from = d.from + d.rows.length; if (!d.rows.length || from >= d.total) break; } return all; },
  start: (params, file) => call('/jobs?' + new URLSearchParams(params), { method: 'POST', body: file }),
  stop: (id) => call(`/jobs/${id}/stop`, { method: 'POST' }),
  activity: (id) => call(`/jobs/${id}/activity`),
  startActivity: (id, all) => call(`/jobs/${id}/activity${all ? '?all=1' : ''}`, { method: 'POST' }),
  stopActivity: (id) => call(`/jobs/${id}/activity`, { method: 'DELETE' }),
  removeRow: (id, idx, name, replace) => call(`/jobs/${id}/rows/${idx}?name=${encodeURIComponent(name)}${replace ? '' : '&replace=0'}`, { method: 'DELETE' }),
  nextRound: (id, companyKey) => call(`/jobs/${id}/auto${companyKey ? '?company=' + encodeURIComponent(companyKey) : ''}`, { method: 'POST' }),
  tsv: async (id) => { const r = await fetch(`/jobs/${id}/download?format=tsv&inline=1`, { headers: { 'X-Owner': OWNER } }); return r.text(); },
  downloadUrl: (id, format) => `/jobs/${id}/download?format=${format}&owner=${OWNER}`
};

export const companyKey = (r) => `${r.company}|${r.companyWebsite || ''}|${r.companyUrl || ''}`;

// For the people who run the service: every call carries the admin token typed on the operator screen.
const adminCall = (token) => async (url, method = 'GET', body) => {
  const r = await fetch(url, { method, headers: { 'X-Admin-Token': token, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(data.error || `${r.status}`); e.status = r.status; throw e; }
  return data;
};
export const operator = (token) => { const c = adminCall(token); return {
  overview: () => c('/admin/overview'),
  stats: () => c('/admin/stats'),
  workspaces: (q) => c('/admin/workspaces?q=' + encodeURIComponent(q || '')),
  setPlan: (id, plan) => c(`/admin/workspaces/${id}/plan`, 'POST', { plan }),
  removals: () => c('/admin/removals'),
  handleRemoval: (id, action) => c('/admin/removals/' + id, 'POST', { action }),
  erase: (profileUrl, reason) => c('/admin/erase', 'POST', { profileUrl, reason })
}; };
