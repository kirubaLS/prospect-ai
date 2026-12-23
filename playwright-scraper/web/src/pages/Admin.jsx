import { useEffect, useState } from 'react';
import { operator } from '../lib/api.js';
import '../product.css';
import '../account.css';

const n = (v) => (v == null ? '—' : Number(v).toLocaleString('en-US'));
const day = (d) => (d ? new Date(d).toLocaleDateString() : '—');

// For the people who run the service. Opened at /?admin; every call needs the server's ADMIN_TOKEN.
// The token is kept for this browser tab only.
export default function Admin() {
  const [token, setToken] = useState(() => { try { return sessionStorage.getItem('adminToken') || ''; } catch { return ''; } });
  const [typed, setTyped] = useState('');
  const [ov, setOv] = useState(null);
  const [list, setList] = useState(null);
  const [plans, setPlans] = useState([]);
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState(null);
  const [erase, setErase] = useState({ url: '', reason: '' });
  const op = operator(token);

  async function load(query = q) {
    try {
      const [o, w] = await Promise.all([op.overview(), op.workspaces(query)]);
      setOv(o); setList(w.workspaces); setPlans(w.plans);
    } catch (e) {
      if (e.status === 403) { setToken(''); try { sessionStorage.removeItem('adminToken'); } catch {} setMsg({ text: 'That token was not accepted.' }); } else setMsg({ text: e.message });
    }
  }
  useEffect(() => { if (token) load(); }, [token]); // eslint-disable-line

  if (!token) return (
    <div className="px ac-page">
      <form className="ac-card" onSubmit={(e) => { e.preventDefault(); try { sessionStorage.setItem('adminToken', typed); } catch {} setMsg(null); setToken(typed); }}>
        <h1>Operator screen</h1>
        <p className="ac-sub">For the people who run the service. Enter the admin token set on the server.</p>
        <label>Admin token<input type="password" value={typed} onChange={(e) => setTyped(e.target.value)} required autoFocus autoComplete="off" /></label>
        {msg && <div className="ac-note bad" role="alert">{msg.text}</div>}
        <button className="px-btn primary lg wide">Open</button>
        <p className="ac-switch"><a className="px-link" href="/">Back to the site</a></p>
      </form>
    </div>
  );

  async function changePlan(w, plan) {
    setMsg(null);
    try { await op.setPlan(w.id, plan); setMsg({ ok: true, text: `${w.name} is now on ${plan}.` }); load(); } catch (e) { setMsg({ text: e.message }); }
  }
  async function doErase(e) {
    e.preventDefault(); setMsg(null);
    try { const r = await op.erase(erase.url, erase.reason); setMsg({ ok: true, text: `Removed. ${r.peopleRemoved} stored record${r.peopleRemoved === 1 ? '' : 's'} deleted in ${r.searchesChanged} search${r.searchesChanged === 1 ? '' : 'es'}. This person will not be stored again.` }); setErase({ url: '', reason: '' }); } catch (err) { setMsg({ text: err.message }); }
  }

  return (
    <div className="px op-page">
      <div className="op-head"><h1>Operator screen</h1><div className="op-row"><button className="px-btn" onClick={() => load()}>Refresh</button><button className="px-btn ghost" onClick={() => { try { sessionStorage.removeItem('adminToken'); } catch {} setToken(''); setOv(null); setList(null); }}>Lock</button></div></div>
      {msg && <div className={'ac-note ' + (msg.ok ? 'ok' : 'bad')} role="status">{msg.text}</div>}

      {ov && <div className="op-tiles">
        {[['Workspaces', ov.workspaces, Object.entries(ov.byPlan).map(([k, v]) => `${v} ${k}`).join(', ')], ['People with accounts', ov.users, `${n(ov.new_users_7d)} new in 7 days`], ['Searches', ov.searches, `${n(ov.searches_24h)} in the last 24 hours`], ['Verified people this month', ov.verified_month, 'across all workspaces'], ['Waiting / running now', `${n(ov.queued)} / ${n(ov.running)}`, 'searches in the queue']].map(([l, v, sub], i) => (
          <div className="op-tile" key={l} style={{ animationDelay: i * 50 + 'ms' }}><small>{l}</small><b>{typeof v === 'number' ? n(v) : v}</b><span>{sub}</span></div>))}
        <div className={'op-tile' + (ov.failed_24h ? ' bad' : '')} style={{ animationDelay: '250ms' }}><small>Failed searches</small><b>{n(ov.failed_24h)}</b><span>in the last 24 hours</span></div>
      </div>}

      <section className="op-sec">
        <h2>Workspaces</h2>
        <form className="op-row" onSubmit={(e) => { e.preventDefault(); load(q); }}><input placeholder="Search by workspace name or a member's email" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search workspaces" /><button className="px-btn">Search</button></form>
        <div className="op-table-wrap"><table className="op-table">
          <thead><tr><th>Workspace</th><th>Plan</th><th className="num">Verified this month</th><th className="num">Members</th><th className="num">Searches</th><th>Last search</th><th>Created</th></tr></thead>
          <tbody>{(list || []).map((w) => (
            <tr key={w.id}>
              <td><b>{w.name}</b><small>{w.owner || 'no owner'}</small></td>
              <td><select value={w.plan} onChange={(e) => changePlan(w, e.target.value)} aria-label={'Plan of ' + w.name}>{plans.map((p) => <option key={p} value={p}>{p}</option>)}</select>{w.paying && <small>paying online</small>}</td>
              <td className={'num' + (w.limit != null && w.verified_month >= w.limit ? ' over' : '')}>{n(w.verified_month)}{w.limit != null ? ' / ' + n(w.limit) : ''}</td>
              <td className="num">{n(w.members)}</td><td className="num">{n(w.searches)}</td><td>{day(w.last_search)}</td><td>{day(w.created_at)}</td>
            </tr>))}
            {list && !list.length && <tr><td colSpan={7}>No workspace matches.</td></tr>}
          </tbody></table></div>
        <p className="ac-small">Changing a plan here takes effect at once. For a workspace that pays online, the payment provider sets the plan again at its next billing event.</p>
      </section>

      <section className="op-sec">
        <h2>Remove a person on request</h2>
        <p className="ac-small">Deletes the person from every search of every workspace and never stores them again. This cannot be undone.</p>
        <form className="op-row" onSubmit={doErase}>
          <input placeholder="https://www.linkedin.com/in/the-person" value={erase.url} onChange={(e) => setErase((x) => ({ ...x, url: e.target.value }))} required aria-label="LinkedIn profile address" />
          <input placeholder="Reason (for your records)" value={erase.reason} onChange={(e) => setErase((x) => ({ ...x, reason: e.target.value }))} aria-label="Reason" />
          <button className="px-btn danger">Remove person</button>
        </form>
      </section>
    </div>
  );
}
