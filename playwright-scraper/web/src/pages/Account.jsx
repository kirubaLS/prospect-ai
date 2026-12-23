import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { account } from '../lib/api.js';
import { PLANS } from '../lib/plans.js';
import '../account.css';

const fmt = (n) => (n == null ? 'No limit' : Number(n).toLocaleString('en-US'));

// Usage meter shown in the header; opens the account panel.
export function UsageButton({ me, onClick }) {
  const { verifiedThisMonth: used, limit } = me.usage;
  const pct = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  return (
    <button className={'px-btn ghost ac-usage' + (limit && used >= limit ? ' full' : '')} onClick={onClick} title="Account, plan and team">
      <span className="ac-avatar">{(me.user.name || me.user.email).slice(0, 1).toUpperCase()}</span>
      <span className="px-lbl">{limit ? `${fmt(used)} / ${fmt(limit)}` : fmt(used)} verified</span>
      {limit ? <span className="ac-meter"><i style={{ width: pct + '%' }} /></span> : null}
    </button>
  );
}

export default function AccountPanel({ me, plans, onClose, onChanged, onSignedOut }) {
  const [team, setTeam] = useState(null);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('member');
  const [link, setLink] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState('');
  const manage = me.workspace.role === 'owner' || me.workspace.role === 'admin';
  const loadTeam = () => account.members().then(setTeam).catch(() => {});
  useEffect(() => { loadTeam(); }, []);
  useEffect(() => { const h = (e) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [onClose]);
  const run = async (key, fn, ok) => { setBusy(key); setMsg(null); try { const r = await fn(); if (ok) setMsg({ ok: true, text: ok }); return r; } catch (e) { setMsg({ text: e.message }); return null; } finally { setBusy(''); } };

  async function sendInvite(e) {
    e.preventDefault();
    const r = await run('invite', () => account.invite(email, role));
    if (r) { setLink(r); setEmail(''); loadTeam(); }
  }
  async function upgrade(plan) {
    const r = await run('plan-' + plan, () => account.checkout(plan, 'monthly'));
    if (r && r.url) location.href = r.url;
  }
  async function manageBilling() { const r = await run('portal', () => account.portal()); if (r && r.url) location.href = r.url; }
  async function signOut() { await account.signOut().catch(() => {}); onSignedOut(); }

  const { verifiedThisMonth: used, limit } = me.usage;
  const pct = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const prices = Object.fromEntries(PLANS.map((p) => [p.id, p.monthly]));
  const order = ['free', 'starter', 'growth', 'scale'];
  const higher = (plans || []).filter((p) => order.indexOf(p.id) > order.indexOf(me.workspace.plan));

  return createPortal(
    <div className="px-drawer-bg" onClick={onClose}>
      <aside className="px-drawer ac-panel" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Account">
        <button className="px-btn ghost icon ac-close" onClick={onClose} aria-label="Close">✕</button>
        <div className="ac-who"><span className="ac-avatar lg">{(me.user.name || me.user.email).slice(0, 1).toUpperCase()}</span><div><b>{me.user.name || me.user.email}</b><span>{me.user.email}</span></div></div>

        {me.workspaces.length > 1 && <label className="ac-field">Workspace
          <select value={me.workspace.id} onChange={(e) => run('switch', () => account.switchWorkspace(e.target.value)).then(() => onChanged(true))}>{me.workspaces.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></label>}

        <section className="ac-sec">
          <h3>Plan and usage</h3>
          <div className="ac-plan"><div><b>{me.workspace.planName}</b><span>{me.workspace.name}</span></div><span className="px-chip">{me.workspace.role}</span></div>
          <div className="ac-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><i style={{ width: (limit ? pct : 0) + '%' }} className={pct >= 100 ? 'full' : pct >= 80 ? 'warn' : ''} /></div>
          <p className="ac-small">{limit ? <><b>{fmt(used)}</b> of {fmt(limit)} verified people used this month.</> : <><b>{fmt(used)}</b> verified people this month. No monthly limit.</>} Up to {me.usage.maxCompaniesPerSearch} companies per search, {me.usage.concurrentSearches} search{me.usage.concurrentSearches === 1 ? '' : 'es'} at once.</p>
          {limit != null && used >= limit && <div className="ac-note bad">This month's allowance is used up. New searches start again next month, or upgrade now.</div>}
          {manage && higher.length > 0 && <div className="ac-plans">{higher.map((p) => (
            <div key={p.id} className="ac-planrow"><div><b>{p.name}</b><span>{p.verifiedPerMonth ? `${fmt(p.verifiedPerMonth)} verified people a month` : 'Custom volume'}{prices[p.id] ? ` · $${prices[p.id]}/month` : ''}</span></div>
              {me.billing && p.buyOnline ? <button className="px-btn primary" disabled={!!busy} onClick={() => upgrade(p.id)}>{busy === 'plan-' + p.id ? 'Opening…' : 'Upgrade'}</button> : <span className="ac-soon">{p.id === 'scale' ? 'Contact us' : 'Not open yet'}</span>}</div>))}</div>}
          {manage && me.billing && me.workspace.plan !== 'free' && <button className="px-link" onClick={manageBilling}>Change card, plan or cancel</button>}
        </section>

        <section className="ac-sec">
          <h3>Team</h3>
          {team ? <ul className="ac-team">
            {team.members.map((m) => <li key={m.id}><span className="ac-avatar">{(m.name || m.email).slice(0, 1).toUpperCase()}</span><div><b>{m.name || m.email}{m.id === me.user.id ? ' (you)' : ''}</b><span>{m.email}</span></div>
              {me.workspace.role === 'owner' && m.id !== me.user.id ? <select value={m.role} onChange={(e) => run('role', () => account.setRole(m.id, e.target.value)).then(loadTeam)}><option value="owner">owner</option><option value="admin">admin</option><option value="member">member</option></select> : <span className="px-chip">{m.role}</span>}
              {manage && m.id !== me.user.id && m.role !== 'owner' && <button className="px-link bad" onClick={() => run('rm', () => account.removeMember(m.id)).then(loadTeam)}>Remove</button>}</li>)}
            {team.invites.map((i) => <li key={i.email} className="pending"><span className="ac-avatar">…</span><div><b>{i.email}</b><span>Invited as {i.role}, not joined yet</span></div>{manage && <button className="px-link" onClick={() => run('ci', () => account.cancelInvite(i.email)).then(loadTeam)}>Cancel</button>}</li>)}
          </ul> : <p className="ac-small">Loading…</p>}
          {manage && <form className="ac-invite" onSubmit={sendInvite}>
            <input type="email" placeholder="colleague@company.com" value={email} onChange={(e) => setEmail(e.target.value)} required aria-label="Email to invite" />
            <select value={role} onChange={(e) => setRole(e.target.value)} aria-label="Role"><option value="member">member</option><option value="admin">admin</option></select>
            <button className="px-btn" disabled={busy === 'invite'}>Invite</button>
          </form>}
          {link && <div className="ac-note">{link.emailed ? <><b>Invitation sent to {link.email}.</b> You can also pass on this link.</> : <b>Send this link to {link.email}.</b>} It works once, for {link.expiresInDays} days.<div className="ac-link"><input readOnly value={link.link} onFocus={(e) => e.target.select()} /><button className="px-btn" onClick={() => navigator.clipboard.writeText(link.link).then(() => setMsg({ ok: true, text: 'Link copied.' }))}>Copy</button></div></div>}
        </section>

        <DoNotContact run={run} busy={busy} manage={manage} />
        {manage && <ApiAccess run={run} busy={busy} />}

        {msg && <div className={'ac-note ' + (msg.ok ? 'ok' : 'bad')} role="status">{msg.text}</div>}
        <div className="ac-foot"><button className="px-btn" onClick={signOut}>Sign out</button></div>
      </aside>
    </div>,
    document.querySelector('.px') || document.body
  );
}

// API keys and the "search finished" webhook, for owners and admins.
function ApiAccess({ run, busy }) {
  const [d, setD] = useState(null);
  const [name, setName] = useState('');
  const [fresh, setFresh] = useState(null); // the key just created: shown once
  const [url, setUrl] = useState('');
  const load = () => account.apiAccess().then((x) => { setD(x); setUrl(x.webhook.url || ''); }).catch(() => {});
  useEffect(() => { load(); }, []);
  if (!d) return null;
  if (!d.available) return <section className="ac-sec"><h3>API access</h3><p className="ac-small">Connect your own software with API keys and get a message when a search finishes. Part of the {d.plan} plan.</p></section>;
  return (
    <section className="ac-sec">
      <h3>API access</h3>
      <p className="ac-small">Other software sends the key in the <code>Authorization: Bearer</code> header. A key can start searches and read results of this workspace.</p>
      {d.keys.length > 0 && <ul className="ac-team">{d.keys.map((k) => <li key={k.id}><div><b>{k.name}</b><span><code>{k.hint}</code> · {k.last_used_at ? 'last used ' + new Date(k.last_used_at).toLocaleDateString() : 'never used'}</span></div><button className="px-link bad" onClick={() => run('rk', () => account.revokeKey(k.id)).then(load)}>Revoke</button></li>)}</ul>}
      <form className="ac-invite" onSubmit={async (e) => { e.preventDefault(); const k = await run('ck', () => account.createKey(name)); if (k) { setFresh(k); setName(''); load(); } }}>
        <input placeholder="Key name, e.g. CRM sync" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} aria-label="Key name" /><button className="px-btn" disabled={busy === 'ck'}>Create key</button>
      </form>
      {fresh && <div className="ac-note"><b>Copy this key now.</b> It is not shown again.<div className="ac-link"><input readOnly value={fresh.key} onFocus={(e) => e.target.select()} aria-label="New API key" /><button className="px-btn" onClick={() => navigator.clipboard.writeText(fresh.key)}>Copy</button></div></div>}
      <form className="ac-webhook" onSubmit={async (e) => { e.preventDefault(); const w = await run('wh', () => account.setWebhook(url), url.trim() ? 'Webhook saved.' : 'Webhook removed.'); if (w) load(); }}>
        <label>Tell my software when a search finishes<input type="url" placeholder="https://example.com/prospect-finder-hook" value={url} onChange={(e) => setUrl(e.target.value)} /></label>
        <button className="px-btn" disabled={busy === 'wh'}>Save</button>
      </form>
      {d.webhook.url && <p className="ac-small">Each message is signed. Check the <code>X-PF-Signature</code> header with this secret: <code className="ac-secret">{d.webhook.secret}</code></p>}
    </section>
  );
}

// The workspace's do-not-contact list: people and companies no search may return.
function DoNotContact({ run, busy, manage }) {
  const [d, setD] = useState(null);
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const load = () => account.exclusions().then(setD).catch(() => {});
  useEffect(() => { load(); }, []);
  if (!d || !d.available) return null;
  const total = d.people + d.companies;
  return (
    <section className="ac-sec">
      <h3>Do-not-contact list</h3>
      <p className="ac-small">{total ? `${d.people.toLocaleString('en-US')} ${d.people === 1 ? 'person' : 'people'} and ${d.companies.toLocaleString('en-US')} ${d.companies === 1 ? 'company' : 'companies'} are never returned by a search.` : 'Add your customers, competitors and people who opted out. No search will return them.'}</p>
      {!open ? <div className="ac-row"><button className="px-btn" onClick={() => setOpen(true)}>Add to the list</button>{manage && total > 0 && <button className="px-link bad" disabled={busy === 'xc'} onClick={() => { if (window.confirm('Remove every entry from the do-not-contact list?')) run('xc', () => account.clearExclusions(), 'The list is now empty.').then(load); }}>Clear the list</button>}</div>
        : <form className="ac-dnc" onSubmit={async (e) => { e.preventDefault(); const r = await run('xa', () => account.addExclusions(text)); if (r) { setD({ ...r, available: true }); setText(''); setOpen(false); } }}>
          <textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder={'One per line:\nhttps://www.linkedin.com/in/a-person\ncompany-website.com'} required aria-label="People and companies to add" />
          <div className="ac-row"><button className="px-btn primary" disabled={busy === 'xa'}>Add</button><button type="button" className="px-btn ghost" onClick={() => setOpen(false)}>Cancel</button></div>
        </form>}
    </section>
  );
}
