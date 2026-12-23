// Accounts, sessions, workspaces and invites.
//
// Built in: email + password (scrypt), a session cookie that scripts cannot
// read, and sign-in attempts counted per address and per IP. Everything goes
// through this module, so a managed login provider can replace the password
// part later without touching the rest.
const crypto = require('crypto');
const { promisify } = require('util');
const db = require('./db');

const scrypt = promisify(crypto.scrypt);
const SESSION_DAYS = parseInt(process.env.SESSION_DAYS || '30', 10);
const INVITE_DAYS = 7;
const SIGNUPS_PER_HOUR = parseInt(process.env.SIGNUPS_PER_HOUR || '10', 10); // new accounts per IP address
const COOKIE = 'pf_session';
const ROLES = ['owner', 'admin', 'member'];

const newId = (prefix) => `${prefix}_${crypto.randomBytes(9).toString('base64url')}`;
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const normEmail = (e) => String(e || '').trim().toLowerCase();
const fail = (status, message) => Object.assign(new Error(message), { status });

async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$16384$${salt.toString('base64')}$${key.toString('base64')}`;
}
async function checkPassword(password, stored) {
  const [alg, n, salt, key] = String(stored || '').split('$');
  if (alg !== 'scrypt' || !salt || !key) return false;
  const want = Buffer.from(key, 'base64');
  const got = await scrypt(password, Buffer.from(salt, 'base64'), want.length, { N: parseInt(n, 10), r: 8, p: 1 });
  return crypto.timingSafeEqual(want, got);
}
function validate(email, password) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 200) throw fail(400, 'enter a valid email address');
  if (typeof password !== 'string' || password.length < 10) throw fail(400, 'the password needs at least 10 characters');
  if (password.length > 200) throw fail(400, 'the password is too long');
}

// Counts an event in a fixed time window; true while under the limit. Shared by all API copies.
async function allow(key, limit, windowSeconds) {
  const r = await db.one(`insert into rate_limits (key, window_start, count) values ($1, to_timestamp(floor(extract(epoch from now()) / $2) * $2), 1)
    on conflict (key, window_start) do update set count = rate_limits.count + 1 returning count`, [key, windowSeconds]);
  return r.count <= limit;
}

async function createSession(c, userId, workspaceId, meta = {}) {
  const token = crypto.randomBytes(32).toString('base64url');
  await c.query("insert into sessions (token_hash, user_id, workspace_id, expires_at, ip, user_agent) values ($1, $2, $3, now() + ($4 || ' days')::interval, $5, $6)", [sha(token), userId, workspaceId, String(SESSION_DAYS), meta.ip || null, String(meta.userAgent || '').slice(0, 300)]);
  return token;
}

async function findInvite(c, token) {
  if (!token) return null;
  const r = await c.query('select i.*, w.name as workspace_name from invites i join workspaces w on w.id = i.workspace_id where i.token_hash = $1 and i.accepted_at is null and i.expires_at > now()', [sha(String(token))]);
  return r.rows[0] || null;
}

// New account. With an invite the person joins that workspace; without, they get their own.
async function signUp({ email, password, name = '', workspaceName = '', invite = null }, meta = {}) {
  email = normEmail(email);
  validate(email, password);
  if (!(await allow(`signup:${meta.ip || '?'}`, SIGNUPS_PER_HOUR, 3600))) throw fail(429, 'too many new accounts from this network - try again later');
  const hash = await hashPassword(password);
  return db.tx(async (c) => {
    if ((await c.query('select 1 from users where email = $1', [email])).rowCount) throw fail(409, 'an account with this email already exists - sign in');
    const inv = await findInvite(c, invite);
    if (invite && !inv) throw fail(400, 'this invitation is no longer valid - ask for a new one');
    if (inv && inv.email !== email) throw fail(400, `this invitation was sent to ${inv.email} - sign up with that address`);
    const userId = newId('usr');
    await c.query('insert into users (id, email, name, password_hash, last_login_at) values ($1, $2, $3, $4, now())', [userId, email, String(name).trim().slice(0, 100), hash]);
    let workspaceId;
    if (inv) {
      workspaceId = inv.workspace_id;
      await c.query('insert into memberships (user_id, workspace_id, role) values ($1, $2, $3)', [userId, workspaceId, inv.role]);
      await c.query('update invites set accepted_at = now() where token_hash = $1', [inv.token_hash]);
    } else {
      workspaceId = newId('ws');
      await c.query('insert into workspaces (id, name) values ($1, $2)', [workspaceId, String(workspaceName).trim().slice(0, 100) || `${String(name).trim() || email.split('@')[0]}'s workspace`]);
      await c.query("insert into memberships (user_id, workspace_id, role) values ($1, $2, 'owner')", [userId, workspaceId]);
    }
    return { token: await createSession(c, userId, workspaceId, meta), userId, workspaceId };
  });
}

async function signIn({ email, password }, meta = {}) {
  email = normEmail(email);
  const okRate = (await allow(`login:${email}`, 8, 900)) && (await allow(`login-ip:${meta.ip || '?'}`, 40, 900));
  if (!okRate) throw fail(429, 'too many sign-in attempts - wait 15 minutes and try again');
  const user = await db.one('select id, password_hash from users where email = $1', [email]);
  // same work and same message whether or not the address exists
  const ok = await checkPassword(String(password || ''), user ? user.password_hash : 'scrypt$16384$AAAAAAAAAAAAAAAAAAAAAA==$' + 'A'.repeat(86) + '==');
  if (!user || !ok) throw fail(401, 'wrong email or password');
  const m = await db.one('select workspace_id from memberships where user_id = $1 order by created_at limit 1', [user.id]);
  if (!m) throw fail(403, 'this account is not in any workspace - ask your team for an invitation');
  await db.query('update users set last_login_at = now() where id = $1', [user.id]);
  return { token: await db.tx((c) => createSession(c, user.id, m.workspace_id, meta)), userId: user.id, workspaceId: m.workspace_id };
}

// The signed-in person and workspace for a session token, or null. The role is
// read fresh each time, so removing a member takes effect at once.
async function sessionOf(token) {
  if (!token) return null;
  const r = await db.one(`select s.user_id, s.workspace_id, u.email, u.name, m.role, w.name as workspace_name, w.plan
    from sessions s join users u on u.id = s.user_id join memberships m on m.user_id = s.user_id and m.workspace_id = s.workspace_id join workspaces w on w.id = s.workspace_id
    where s.token_hash = $1 and s.expires_at > now()`, [sha(token)]);
  return r ? { userId: r.user_id, workspaceId: r.workspace_id, email: r.email, name: r.name, role: r.role, workspaceName: r.workspace_name, plan: r.plan } : null;
}
async function signOut(token) { if (token) await db.query('delete from sessions where token_hash = $1', [sha(token)]); }

async function workspacesOf(userId) {
  return (await db.query('select w.id, w.name, w.plan, m.role from memberships m join workspaces w on w.id = m.workspace_id where m.user_id = $1 order by m.created_at', [userId])).rows;
}
async function switchWorkspace(token, userId, workspaceId) {
  const res = await db.query('update sessions set workspace_id = $3 where token_hash = $1 and user_id = $2 and exists (select 1 from memberships where user_id = $2 and workspace_id = $3)', [sha(token), userId, workspaceId]);
  if (!res.rowCount) throw fail(403, 'you are not a member of that workspace');
}

const canManage = (role) => role === 'owner' || role === 'admin';

async function members(workspaceId) {
  const people = (await db.query('select u.id, u.email, u.name, m.role, m.created_at from memberships m join users u on u.id = m.user_id where m.workspace_id = $1 order by m.created_at', [workspaceId])).rows;
  const pending = (await db.query('select email, role, created_at, expires_at from invites where workspace_id = $1 and accepted_at is null and expires_at > now() order by created_at', [workspaceId])).rows;
  return { members: people, invites: pending };
}

// Returns the one-time token for the invitation link. Only its hash is stored.
async function invite(ctx, { email, role = 'member' }) {
  if (!canManage(ctx.role)) throw fail(403, 'only an owner or admin can invite people');
  email = normEmail(email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw fail(400, 'enter a valid email address');
  if (!['admin', 'member'].includes(role)) throw fail(400, 'the role must be admin or member');
  if (await db.one('select 1 from memberships m join users u on u.id = m.user_id where m.workspace_id = $1 and u.email = $2', [ctx.workspaceId, email])) throw fail(409, 'this person is already in the workspace');
  await db.query('delete from invites where workspace_id = $1 and email = $2 and accepted_at is null', [ctx.workspaceId, email]);
  const token = crypto.randomBytes(24).toString('base64url');
  await db.query("insert into invites (token_hash, workspace_id, email, role, invited_by, expires_at) values ($1, $2, $3, $4, $5, now() + interval '" + INVITE_DAYS + " days')", [sha(token), ctx.workspaceId, email, role, ctx.userId]);
  return { token, email, role, expiresInDays: INVITE_DAYS };
}
async function invitePreview(token) {
  const inv = await db.tx((c) => findInvite(c, token));
  return inv ? { email: inv.email, role: inv.role, workspaceName: inv.workspace_name } : null;
}
// A person who already has an account joins the inviting workspace.
async function acceptInvite(ctx, token) {
  return db.tx(async (c) => {
    const inv = await findInvite(c, token);
    if (!inv) throw fail(400, 'this invitation is no longer valid - ask for a new one');
    if (inv.email !== ctx.email) throw fail(403, `this invitation was sent to ${inv.email}`);
    await c.query('insert into memberships (user_id, workspace_id, role) values ($1, $2, $3) on conflict do nothing', [ctx.userId, inv.workspace_id, inv.role]);
    await c.query('update invites set accepted_at = now() where token_hash = $1', [inv.token_hash]);
    return inv.workspace_id;
  });
}
async function cancelInvite(ctx, email) {
  if (!canManage(ctx.role)) throw fail(403, 'only an owner or admin can do this');
  await db.query('delete from invites where workspace_id = $1 and email = $2 and accepted_at is null', [ctx.workspaceId, normEmail(email)]);
}
async function setRole(ctx, userId, role) {
  if (ctx.role !== 'owner') throw fail(403, 'only the owner can change roles');
  if (!ROLES.includes(role)) throw fail(400, 'unknown role');
  await db.tx(async (c) => {
    await c.query('update memberships set role = $3 where workspace_id = $1 and user_id = $2', [ctx.workspaceId, userId, role]);
    if (!(await c.query("select 1 from memberships where workspace_id = $1 and role = 'owner'", [ctx.workspaceId])).rowCount) throw fail(400, 'a workspace needs at least one owner');
  });
}
async function removeMember(ctx, userId) {
  if (!canManage(ctx.role) && ctx.userId !== userId) throw fail(403, 'only an owner or admin can remove people');
  await db.tx(async (c) => {
    const m = (await c.query('select role from memberships where workspace_id = $1 and user_id = $2', [ctx.workspaceId, userId])).rows[0];
    if (!m) throw fail(404, 'no such member');
    if (m.role === 'owner' && ctx.role !== 'owner') throw fail(403, 'only an owner can remove an owner');
    await c.query('delete from memberships where workspace_id = $1 and user_id = $2', [ctx.workspaceId, userId]);
    if (!(await c.query("select 1 from memberships where workspace_id = $1 and role = 'owner'", [ctx.workspaceId])).rowCount) throw fail(400, 'a workspace needs at least one owner');
    await c.query('delete from sessions where workspace_id = $1 and user_id = $2', [ctx.workspaceId, userId]);
  });
}
async function changePassword(ctx, current, next, keepToken) {
  const u = await db.one('select password_hash from users where id = $1', [ctx.userId]);
  if (!u || !(await checkPassword(String(current || ''), u.password_hash))) throw fail(401, 'the current password is wrong');
  validate(ctx.email, next);
  await db.query('update users set password_hash = $2 where id = $1', [ctx.userId, await hashPassword(next)]);
  await db.query('delete from sessions where user_id = $1 and token_hash <> $2', [ctx.userId, sha(keepToken || '')]); // other devices are signed out
}

// Sign-in through an outside provider that has verified the email (Google).
// An existing account with that address is used; otherwise one is created
// (in the inviting workspace when an invitation is given). Such an account
// has no password until the person sets one with "Forgot password?".
async function signInVerified({ email, name = '', invite = null }, meta = {}) {
  email = normEmail(email);
  return db.tx(async (c) => {
    const inv = await findInvite(c, invite);
    let user = (await c.query('select id from users where email = $1', [email])).rows[0];
    let workspaceId = null;
    if (!user) {
      if (!(await allow(`signup:${meta.ip || '?'}`, SIGNUPS_PER_HOUR, 3600))) throw fail(429, 'too many new accounts from this network - try again later');
      user = { id: newId('usr') };
      await c.query("insert into users (id, email, name, password_hash) values ($1, $2, $3, 'none')", [user.id, email, String(name).trim().slice(0, 100)]);
      if (!inv || inv.email !== email) {
        workspaceId = newId('ws');
        await c.query('insert into workspaces (id, name) values ($1, $2)', [workspaceId, `${String(name).trim() || email.split('@')[0]}'s workspace`]);
        await c.query("insert into memberships (user_id, workspace_id, role) values ($1, $2, 'owner')", [user.id, workspaceId]);
      }
    }
    if (inv && inv.email === email) {
      workspaceId = inv.workspace_id;
      await c.query('insert into memberships (user_id, workspace_id, role) values ($1, $2, $3) on conflict do nothing', [user.id, workspaceId, inv.role]);
      await c.query('update invites set accepted_at = now() where token_hash = $1', [inv.token_hash]);
    }
    if (!workspaceId) {
      const m = (await c.query('select workspace_id from memberships where user_id = $1 order by created_at limit 1', [user.id])).rows[0];
      if (!m) throw fail(403, 'this account is not in any workspace - ask your team for an invitation');
      workspaceId = m.workspace_id;
    }
    await c.query('update users set last_login_at = now() where id = $1', [user.id]);
    return { token: await createSession(c, user.id, workspaceId, meta), userId: user.id, workspaceId };
  });
}

// ---- forgotten password ----
// Returns { email, token } for the reset link, or null when the address has no
// account or asks too often. The caller answers the same in both cases, so
// nobody can learn which addresses have accounts.
async function startReset(email, meta = {}) {
  email = normEmail(email);
  if (!(await allow(`reset:${email}`, 3, 3600)) || !(await allow(`reset-ip:${meta.ip || '?'}`, 20, 3600))) return null;
  const user = await db.one('select id from users where email = $1', [email]);
  if (!user) return null;
  const token = crypto.randomBytes(32).toString('base64url');
  await db.query('delete from password_resets where user_id = $1', [user.id]); // only the newest link works
  await db.query("insert into password_resets (token_hash, user_id, expires_at) values ($1, $2, now() + interval '1 hour')", [sha(token), user.id]);
  return { email, token };
}
// Sets the new password from a reset link. The link works once; every device is signed out.
async function finishReset(token, password) {
  const hash0 = sha(String(token || ''));
  const row = await db.one('select r.user_id, u.email from password_resets r join users u on u.id = r.user_id where r.token_hash = $1 and r.used_at is null and r.expires_at > now()', [hash0]);
  if (!row) throw fail(400, 'this link is no longer valid - ask for a new one');
  validate(row.email, password);
  const hash = await hashPassword(password);
  return db.tx(async (c) => {
    const used = await c.query('update password_resets set used_at = now() where token_hash = $1 and used_at is null', [hash0]);
    if (!used.rowCount) throw fail(400, 'this link is no longer valid - ask for a new one');
    await c.query('update users set password_hash = $2 where id = $1', [row.user_id, hash]);
    await c.query('delete from sessions where user_id = $1', [row.user_id]);
    return { userId: row.user_id, email: row.email };
  });
}

// ---- cookie helpers ----
function readCookie(req) {
  const m = String(req.headers.cookie || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  return m ? decodeURIComponent(m[1]) : null;
}
function cookieHeader(token, req) {
  const secure = process.env.COOKIE_SECURE === '1' || (process.env.COOKIE_SECURE !== '0' && String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https');
  return `${COOKIE}=${token ? encodeURIComponent(token) : ''}; Path=/; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}; Max-Age=${token ? SESSION_DAYS * 86400 : 0}`;
}

module.exports = { signUp, signIn, signInVerified, signOut, sessionOf, workspacesOf, switchWorkspace, members, invite, invitePreview, acceptInvite, cancelInvite, setRole, removeMember, changePassword, startReset, finishReset, canManage, allow, readCookie, cookieHeader, hashPassword, checkPassword, COOKIE };
