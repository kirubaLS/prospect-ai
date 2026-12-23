import { useEffect, useState } from 'react';
import { account } from '../lib/api.js';
import '../account.css';

// Sign in, sign up, or join a team from an invitation link (?invite=...).
// Modes: signup, signin, forgot (ask for a reset link), reset (opened from the link, ?reset=...).
export default function Auth({ inviteToken, resetToken, onDone, onHome, google = false, failed = false }) {
  const [mode, setMode] = useState(resetToken ? 'reset' : 'signup');
  const [note, setNote] = useState('');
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
      if (mode === 'forgot') {
        const r = await account.forgot(f.email);
        setNote(r.emailConfigured ? 'If this address has an account, a link to choose a new password is on its way. It works for 1 hour.' : 'This server cannot send email yet, so no link was sent. Ask the person who runs it.');
        return;
      }
      if (mode === 'reset') {
        await account.reset(resetToken, f.password);
        history.replaceState(null, '', location.pathname);
        setNote('Your password is changed. Sign in with the new one.'); setF((x) => ({ ...x, password: '' })); setMode('signin');
        return;
      }
      if (mode === 'signup') await account.signUp({ name: f.name, email: f.email, password: f.password, workspace: f.workspace, invite: invite ? inviteToken : undefined });
      else {
        await account.signIn({ email: f.email, password: f.password });
        if (invite) await account.acceptInvite(inviteToken).catch((err) => setError(err.message));
      }
      onDone();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  const signup = mode === 'signup';
  if (mode === 'forgot' || mode === 'reset') {
    const reset = mode === 'reset';
    return (
      <div className="px ac-page">
        <form className="ac-card" onSubmit={submit}>
          <button type="button" className="px-brand ac-brand" onClick={onHome}><span className="px-logo">⌕</span>Prospect Finder</button>
          <h1>{reset ? 'Choose a new password' : 'Forgot your password?'}</h1>
          <p className="ac-sub">{reset ? 'After this, every device is signed out.' : 'Enter your email. We send a link to choose a new one.'}</p>
          {reset
            ? <label>New password<input type="password" value={f.password} onChange={set('password')} autoComplete="new-password" minLength={10} required autoFocus /><small>At least 10 characters.</small></label>
            : <label>Work email<input type="email" value={f.email} onChange={set('email')} autoComplete="email" required autoFocus /></label>}
          {error && <div className="ac-note bad" role="alert">{error}</div>}
          {note && <div className="ac-note ok" role="status">{note}</div>}
          <button className="px-btn primary lg wide" disabled={busy || (!reset && !!note)}>{busy ? 'One moment…' : reset ? 'Save new password' : 'Send the link'}</button>
          <p className="ac-switch"><button type="button" className="px-link" onClick={() => { history.replaceState(null, '', location.pathname); setMode('signin'); setError(''); setNote(''); }}>Back to sign in</button></p>
        </form>
      </div>
    );
  }
  return (
    <div className="px ac-page">
      <form className="ac-card" onSubmit={submit}>
        <button type="button" className="px-brand ac-brand" onClick={onHome}><span className="px-logo">⌕</span>Prospect Finder</button>
        <h1>{invite ? `Join ${invite.workspaceName}` : signup ? 'Create your account' : 'Welcome back'}</h1>
        <p className="ac-sub">{invite ? `You were invited as ${invite.role}. ${signup ? 'Create an account to join.' : 'Sign in to join.'}` : signup ? 'Free to start. No card needed.' : 'Sign in to see your searches.'}</p>
        {inviteError && <div className="ac-note bad">{inviteError}</div>}
        {failed && !error && <div className="ac-note bad" role="alert">Google sign-in did not complete. Try again, or use your email and password.</div>}
        {google && <><a className="px-btn lg wide ac-google" href={'/auth/google' + (inviteToken ? '?invite=' + encodeURIComponent(inviteToken) : '')}><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z" /><path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18z" /><path fill="#FBBC05" d="M3.97 10.72a5.4 5.4 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33z" /><path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z" /></svg>Continue with Google</a><div className="ac-or"><span>or</span></div></>}
        {signup && <label>Your name<input value={f.name} onChange={set('name')} autoComplete="name" maxLength={100} required autoFocus /></label>}
        <label>Work email<input type="email" value={f.email} onChange={set('email')} autoComplete="email" required readOnly={!!invite && signup} autoFocus={!signup} /></label>
        <label>Password<input type="password" value={f.password} onChange={set('password')} autoComplete={signup ? 'new-password' : 'current-password'} minLength={signup ? 10 : 1} required />{signup && <small>At least 10 characters.</small>}</label>
        {signup && !invite && <label>Company or team name <i>(optional)</i><input value={f.workspace} onChange={set('workspace')} maxLength={100} autoComplete="organization" /></label>}
        {!signup && <button type="button" className="px-link ac-forgot" onClick={() => { setMode('forgot'); setError(''); setNote(''); }}>Forgot password?</button>}
        {note && <div className="ac-note ok" role="status">{note}</div>}
        {error && <div className="ac-note bad" role="alert">{error}</div>}
        <button className="px-btn primary lg wide" disabled={busy}>{busy ? 'One moment…' : signup ? (invite ? 'Create account and join' : 'Create account') : 'Sign in'}</button>
        <p className="ac-switch">{signup ? 'Already have an account?' : 'New here?'} <button type="button" className="px-link" onClick={() => { setMode(signup ? 'signin' : 'signup'); setError(''); setNote(''); }}>{signup ? 'Sign in' : 'Create an account'}</button></p>
      </form>
    </div>
  );
}
