import { useEffect, useState } from 'react';
import { account } from '../lib/api.js';
import '../account.css';

// Sign in, sign up, or join a team from an invitation link (?invite=...).
export default function Auth({ inviteToken, onDone, onHome }) {
  const [mode, setMode] = useState(inviteToken ? 'signup' : 'signup');
  const [invite, setInvite] = useState(null);
  const [inviteError, setInviteError] = useState('');
  const [f, setF] = useState({ name: '', email: '', password: '', workspace: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  useEffect(() => {
    if (!inviteToken) return;
    account.invitePreview(inviteToken).then((inv) => { setInvite(inv); setF((x) => ({ ...x, email: inv.email })); }).catch((e) => setInviteError(e.message));
  }, [inviteToken]);

  async function submit(e) {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      if (mode === 'signup') await account.signUp({ name: f.name, email: f.email, password: f.password, workspace: f.workspace, invite: invite ? inviteToken : undefined });
      else {
        await account.signIn({ email: f.email, password: f.password });
        if (invite) await account.acceptInvite(inviteToken).catch((err) => setError(err.message));
      }
      onDone();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  const signup = mode === 'signup';
  return (
    <div className="px ac-page">
      <form className="ac-card" onSubmit={submit}>
        <button type="button" className="px-brand ac-brand" onClick={onHome}><span className="px-logo">⌕</span>Prospect Finder</button>
        <h1>{invite ? `Join ${invite.workspaceName}` : signup ? 'Create your account' : 'Welcome back'}</h1>
        <p className="ac-sub">{invite ? `You were invited as ${invite.role}. ${signup ? 'Create an account to join.' : 'Sign in to join.'}` : signup ? 'Free to start. No card needed.' : 'Sign in to see your searches.'}</p>
        {inviteError && <div className="ac-note bad">{inviteError}</div>}
        {signup && <label>Your name<input value={f.name} onChange={set('name')} autoComplete="name" maxLength={100} required autoFocus /></label>}
        <label>Work email<input type="email" value={f.email} onChange={set('email')} autoComplete="email" required readOnly={!!invite && signup} autoFocus={!signup} /></label>
        <label>Password<input type="password" value={f.password} onChange={set('password')} autoComplete={signup ? 'new-password' : 'current-password'} minLength={signup ? 10 : 1} required />{signup && <small>At least 10 characters.</small>}</label>
        {signup && !invite && <label>Company or team name <i>(optional)</i><input value={f.workspace} onChange={set('workspace')} maxLength={100} autoComplete="organization" /></label>}
        {error && <div className="ac-note bad" role="alert">{error}</div>}
        <button className="px-btn primary lg wide" disabled={busy}>{busy ? 'One moment…' : signup ? (invite ? 'Create account and join' : 'Create account') : 'Sign in'}</button>
        <p className="ac-switch">{signup ? 'Already have an account?' : 'New here?'} <button type="button" className="px-link" onClick={() => { setMode(signup ? 'signin' : 'signup'); setError(''); }}>{signup ? 'Sign in' : 'Create an account'}</button></p>
      </form>
    </div>
  );
}
