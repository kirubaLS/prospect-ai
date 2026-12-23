import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import AccountPanel, { UsageButton } from './Account.jsx';
import { api, account as accountApi } from '../lib/api.js';
import { typedToCsv, icpGroups, isGood } from '../lib/icp.js';
import { useRun } from '../lib/useRun.js';
import { useToast, useConfirm, busy } from '../components/ui.jsx';
import '../product.css';

// The customer-facing screen: a guided search (describe the customer, add the
// companies, review) and a results view built around evidence (who, how well
// they fit, what was confirmed and where). The older team screen is still
// there behind "Team view".

const EXAMPLES = [
  'We sell fleet tracking to logistics companies in South India. Reach the operations and fleet heads, 3 people per company.',
  'HR software for mid-sized IT services companies in the US. HR decision-makers first, then managers. No consultants.',
  'CFOs and finance heads at manufacturing companies in the UAE with more than 500 employees.'
];
const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// A number that counts to its new value instead of jumping.
function useCountUp(value, ms = 600) {
  const [shown, setShown] = useState(value || 0);
  const from = useRef(value || 0);
  useEffect(() => {
    const to = Number(value) || 0;
    if (reduced() || from.current === to) { from.current = to; setShown(to); return; }
    const start = performance.now(), a = from.current;
    let raf;
    const tick = (t) => { const k = Math.min(1, (t - start) / ms); const e = 1 - Math.pow(1 - k, 3); setShown(a + (to - a) * e); if (k < 1) raf = requestAnimationFrame(tick); else from.current = to; };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); from.current = to; };
  }, [value, ms]);
  return shown;
}
function Num({ value, digits = 0, prefix = '' }) { const v = useCountUp(value); return <>{prefix}{digits ? v.toFixed(digits) : Math.round(v)}</>; }
const stagger = (i) => ({ '--i': Math.min(i, 14) });
const initials = (name) => String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
const hue = (s) => { let h = 0; for (const c of String(s || '')) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };

const Icon = ({ d, size = 16 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
const I = {
  search: 'M21 21l-4.3-4.3M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14z', check: 'M20 6L9 17l-5-5', arrow: 'M5 12h14M13 6l6 6-6 6', back: 'M19 12H5M11 18l-6-6 6-6',
  x: 'M18 6L6 18M6 6l12 12', spark: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6', link: 'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1',
  down: 'M12 5v14M6 13l6 6 6-6', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z', clock: 'M12 7v5l3 2M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18z', plus: 'M12 5v14M5 12h14', chev: 'M6 9l6 6 6-6'
};

export default function Product({ info, presets, jobs, currentId, setCurrentId, refresh, busyInfo, theme, setTheme, onTeamView, onHome, account }) {
  const [panel, setPanel] = useState(false);
  // client projects (folders for searches); filter for the Searches menu
  const [clients, setClients] = useState([]);
  const [clientFilter, setClientFilter] = useState('');
  const loadClients = () => { if (account && (account.me.features || {}).clients) accountApi.clients().then((d) => setClients(d.clients)).catch(() => {}); else setClients([]); };
  useEffect(loadClients, [account && account.me.workspace.id, account && (account.me.features || {}).clients]); // eslint-disable-line
  const shownJobs = clientFilter ? jobs.filter((j) => j.client && j.client.id === clientFilter) : jobs;
  // what the plan includes; without accounts everything is on
  const features = account ? account.me.features || {} : { activityCheck: true, export: true, filters: true, savedProfiles: true, aiTitles: true };
  const job = jobs.find((j) => j.id === currentId) || null;
  const [screen, setScreen] = useState(job ? 'run' : 'new');
  const [menu, setMenu] = useState(false);
  // Jobs load after the first paint: open the saved search once it arrives.
  useEffect(() => { setScreen(job ? 'run' : 'new'); }, [!!job]); // eslint-disable-line
  useEffect(() => { if (!menu) return; const h = () => setMenu(false); window.addEventListener('click', h); return () => window.removeEventListener('click', h); }, [menu]);
  const open = (id) => { setCurrentId(id); setScreen('run'); window.scrollTo({ top: 0 }); };

  return (
    <div className="px">
      <header className="px-top">
        <button className="px-brand" onClick={() => setScreen(job ? 'run' : 'new')}><span className="px-logo"><Icon d={I.search} size={15} /></span>Prospect Finder</button>
        <div className="px-top-r">
          {account && <UsageButton me={account.me} onClick={() => setPanel(true)} />}
          {jobs.length > 0 && (
            <div className="px-menu" onClick={(e) => e.stopPropagation()}>
              <button className="px-btn ghost" onClick={() => setMenu((m) => !m)}><Icon d={I.clock} /><span className="px-lbl">Searches</span><span className="px-count">{jobs.length}</span></button>
              {menu && <div className="px-pop">{clients.length > 0 && <select className="px-pop-filter" value={clientFilter} onChange={(e) => setClientFilter(e.target.value)} aria-label="Client project"><option value="">All client projects</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>}
                {shownJobs.length === 0 && <p className="px-pop-empty">No searches for this client yet.</p>}
                {shownJobs.map((j, i) => (
                <button key={j.id} className={'px-pop-i' + (j.id === currentId && screen === 'run' ? ' on' : '')} style={stagger(i)} onClick={() => { setMenu(false); open(j.id); }}>
                  <span><b>{j.label}</b><small>{j.client ? j.client.name + ' · ' : ''}{j.progress.prospects} people · {new Date(j.startedAt || j.queuedAt).toLocaleDateString()}</small></span>
                  <StatusDot job={j} />
                </button>))}</div>}
            </div>)}
          <button className="px-btn primary" onClick={() => { setScreen('new'); window.scrollTo({ top: 0 }); }}><Icon d={I.plus} /><span className="px-lbl">New search</span></button>
          <button className="px-btn icon" title="Light / dark" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}><Icon d={I.moon} /></button>
        </div>
      </header>

      <main className="px-main">
        {screen === 'new' || !job
          ? <NewSearch key="new" info={info} presets={presets} busyInfo={busyInfo} onStarted={(j) => { refresh(); open(j.id); }} signedIn={!!account} features={features} onUpgrade={() => setPanel(true)} clients={clients} reloadClients={loadClients} />
          : <RunView key={job.id} job={job} refresh={refresh} features={features} onUpgrade={() => setPanel(true)} clients={clients} />}
      </main>
      {account && panel && <AccountPanel me={account.me} plans={account.plans} onClose={() => setPanel(false)} onChanged={(all) => account.reloadMe(all)} onSignedOut={account.onSignedOut} />}
      <footer className="px-foot">{onHome && <><button className="px-link" onClick={onHome}>Home and pricing</button> · </>}<button className="px-link" onClick={onTeamView}>Team view</button></footer>
    </div>
  );
}

function StatusDot({ job }) {
  const live = busy(job);
  const kind = job.status === 'done' ? 'ok' : job.status === 'failed' || job.status === 'stopped' ? 'bad' : 'live';
  return <span className={'px-status ' + kind}><i />{live ? (job.status === 'queued' ? 'Queued' : 'Working') : job.status === 'done' ? 'Done' : job.status}</span>;
}

// ------------------------------------------------------------------ new search
const STEPS = ['Your customer', 'Companies', 'Review'];

function NewSearch({ info, presets, busyInfo, onStarted, signedIn, features = {}, onUpgrade, clients = [], reloadClients }) {
  const toast = useToast();
  const [clientId, setClientId] = useState(() => { try { return localStorage.getItem('form.client') || ''; } catch { return ''; } });
  const [newClient, setNewClient] = useState(null); // null = closed, string = the name being typed
  async function addClient(e) {
    e.preventDefault();
    try { const c = await accountApi.addClient(newClient); reloadClients(); setClientId(c.id); setNewClient(null); } catch (err) { toast(err.message, 'err'); }
  }
  useEffect(() => { try { localStorage.setItem('form.client', clientId); } catch {} }, [clientId]);
  const client = clients.find((c) => c.id === clientId) || null;
  const [fresh, setFresh] = useState(() => { try { return localStorage.getItem('form.fresh') !== '0'; } catch { return true; } }); // skip people from earlier searches
  useEffect(() => { try { localStorage.setItem('form.fresh', fresh ? '1' : '0'); } catch {} }, [fresh]);
  // saved customer profiles of this workspace (signed-in only)
  const [saved, setSaved] = useState([]);
  const [saveName, setSaveName] = useState(null); // null = closed, string = the name being typed
  const loadSaved = () => { if (signedIn && features.savedProfiles) accountApi.profiles().then((d) => setSaved(d.profiles)).catch(() => {}); };
  useEffect(loadSaved, [signedIn, features.savedProfiles]); // eslint-disable-line
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [mode, setMode] = useState('describe');
  const [text, setText] = useState(() => { try { return localStorage.getItem('form.brief') || ''; } catch { return ''; } });
  const [profile, setProfile] = useState(null);
  const [reading, setReading] = useState(false);
  const [slug, setSlug] = useState('');
  const [spec, setSpec] = useState({ geography: '', icp: '', size: '', exclude: '', count: 3 });
  const [edit, setEdit] = useState(false);
  const [typed, setTyped] = useState('');
  const [file, setFile] = useState(null);
  const [starting, setStarting] = useState(false);
  const fileRef = useRef();
  const preset = presets.find((p) => p.slug === slug) || null;
  const companies = useMemo(() => typedToCsv(typed), [typed]);
  const groups = useMemo(() => icpGroups(spec.icp || ''), [spec.icp]);
  const go = (n) => { setDir(n > step ? 1 : -1); setStep(n); window.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' }); };

  async function understand(t = text) {
    if (!t.trim()) return;
    setReading(true);
    try {
      const p = await api.brief(t);
      setProfile(p);
      try { localStorage.setItem('form.brief', t); } catch {}
      setSpec((s) => ({ geography: p.geography, icp: p.icp, size: p.size || '', exclude: p.excludeText || '', count: p.peoplePerCompany || s.count || 3 }));
    } catch (e) { toast(e.message, 'err'); } finally { setReading(false); }
  }
  async function useSaved(p) {
    const t = p.brief || p.spec.icp;
    setText(t);
    await understand(t);
    setSpec({ geography: p.spec.geography || '', icp: p.spec.icp, size: p.spec.size || '', exclude: p.spec.exclude || '', count: p.spec.count || 3 }); // the saved settings win over a fresh reading
  }
  async function saveCurrent(e) {
    e.preventDefault();
    try { await accountApi.saveProfile(saveName, text, spec); toast('Customer profile saved', 'ok'); setSaveName(null); loadSaved(); } catch (err) { toast(err.message, 'err'); }
  }
  async function dropSaved(p) { try { await accountApi.deleteProfile(p.id); loadSaved(); } catch (err) { toast(err.message, 'err'); } }
  const answer = (add) => { const t = text.trim().replace(/[.\s]*$/, '.') + ' ' + add; setText(t); understand(t); };
  function pickPreset(p) { setSlug(p.slug); setSpec({ geography: p.geography || '', icp: p.icp || '', size: p.companySize || '', exclude: p.exclude || '', count: p.peoplePerCompany || 3 }); }

  const customerReady = mode === 'describe' ? !!(profile && profile.ready && spec.icp.trim()) : !!preset;
  const companiesReady = companies.count > 0 || !!file;
  const canActivity = !!(info && info.apify);
  const canLinks = !!(info && info.searchProviders && info.searchProviders.length);

  async function start() {
    setStarting(true);
    try {
      const upload = companies.count ? new File([companies.csv], 'pasted-companies.csv', { type: 'text/csv' }) : file;
      const n = companies.count || 'file';
      const who = mode === 'saved' ? preset.name : (profile.understood.find((u) => u.label === 'Who') || {}).value || 'Search';
      const label = `${String(who).split(':')[0].slice(0, 40)} · ${n === 'file' ? upload.name : n + (n === 1 ? ' company' : ' companies')}`;
      const keep = Math.max(1, Math.min(10, parseInt(spec.count, 10) || 3));
      const base = { ...(client ? { client: client.id } : {}), ...(signedIn && !fresh ? { fresh: '0' } : {}), filename: upload.name, label, resolve: canLinks ? 'search' : 'none', auto: canActivity && canLinks ? '1' : '0', pool: String(Math.max(keep + 3, 7)), count: String(keep), ...(spec.size.trim() ? { size: spec.size.trim() } : {}), ...(spec.exclude.trim() ? { exclude: spec.exclude.trim() } : {}) };
      const params = mode === 'saved'
        ? { ...base, preset: preset.slug, geography: spec.geography, icp: spec.icp }
        : { ...base, geography: spec.geography, icp: spec.icp, activity: canActivity && canLinks ? '1' : '0', scheme: 'standard' };
      const r = await api.start(params, upload);
      toast(r.job.ahead ? `Queued, ${r.job.ahead} ahead of you` : 'Search started', 'ok');
      onStarted(r.job);
    } catch (e) { toast(e.message, 'err'); setStarting(false); }
  }

  return (
    <div className="px-flow">
      <ol className="px-steps" aria-label="Steps">
        {STEPS.map((s, i) => (
          <li key={s} className={i === step ? 'on' : i < step ? 'done' : ''}>
            <button disabled={i > step && !(i === 1 ? customerReady : customerReady && companiesReady)} onClick={() => go(i)}>
              <span className="px-step-n">{i < step ? <Icon d={I.check} size={13} /> : i + 1}</span>{s}
            </button>
          </li>))}
        <span className="px-steps-bar"><i style={{ width: `${(step / (STEPS.length - 1)) * 100}%` }} /></span>
      </ol>

      <section key={step} className={'px-panel ' + (dir > 0 ? 'fwd' : 'back')}>
        {step === 0 && <>
          <h1 className="px-h1">Who is your customer?</h1>
          <p className="px-lead">Say it in your own words: what you sell, which companies, which people and where. We turn it into a search and show you what we understood before anything runs.</p>
          {presets.length > 0 && <div className="px-seg" role="tablist">
            <button role="tab" className={mode === 'describe' ? 'on' : ''} onClick={() => setMode('describe')}>Describe</button>
            <button role="tab" className={mode === 'saved' ? 'on' : ''} onClick={() => setMode('saved')}>Saved project</button>
          </div>}

          {mode === 'describe' ? <>
            {saved.length > 0 && <div className="px-saved"><small>Your saved customers</small><div>{saved.map((p) => (
              <span className="px-savedchip" key={p.id}><button className="px-chip px-pick" onClick={() => useSaved(p)} title={p.brief || p.spec.icp}>{p.name}</button><button className="px-x" aria-label={'Delete ' + p.name} onClick={() => dropSaved(p)}>×</button></span>))}</div></div>}
            <div className={'px-brief' + (reading ? ' reading' : '')}>
              <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Example: We sell fleet tracking to logistics companies in South India. Reach the operations and fleet heads, 3 people per company." rows={4} onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') understand(); }} />
              <div className="px-brief-bar">
                <span className="px-hint">{text.trim() ? 'Ctrl + Enter to read it' : 'Or start from an example below'}</span>
                <button className="px-btn primary" disabled={reading || !text.trim()} onClick={() => understand()}>{reading ? <><i className="px-spin" />Reading</> : <><Icon d={I.spark} />{profile ? 'Read again' : 'Understand'}</>}</button>
              </div>
            </div>
            {!profile && !reading && <div className="px-examples">{EXAMPLES.map((ex, i) => <button key={i} className="px-example" style={stagger(i)} onClick={() => { setText(ex); understand(ex); }}>{ex}</button>)}</div>}
            {reading && !profile && <div className="px-understood"><div className="px-skel" style={{ width: '38%' }} /><div className="px-skel" style={{ width: '72%' }} /><div className="px-skel" style={{ width: '55%' }} /></div>}

            {profile && <div className={'px-understood' + (reading ? ' dim' : '')}>
              <div className="px-understood-h"><h2>What we understood</h2>{profile.by !== 'rules' && <span className="px-chip ai"><Icon d={I.spark} size={12} />AI filled {profile.aiFilled.join(', ')}</span>}</div>
              <div className="px-facts">{profile.understood.map((u, i) => (
                <div className={'px-fact' + (u.assumed ? ' assumed' : '')} key={u.label} style={stagger(i)}>
                  <small>{u.label}{u.assumed && <em>assumed</em>}</small>
                  <b>{u.value}</b>
                  {u.note && <span>{u.note}</span>}
                </div>))}</div>
              {profile.groups.map((g, gi) => (
                <div className="px-group" key={g.priority} style={stagger(gi + 3)}>
                  <span className="px-prio">P{g.priority}</span><b>{g.label}</b>
                  <div className="px-titles">{g.titles.slice(0, 12).map((t, i) => <span className="px-chip" key={t} style={stagger(i)}>{t}</span>)}{g.titles.length > 12 && <span className="px-chip more">+{g.titles.length - 12} more</span>}</div>
                </div>))}
              {profile.questions.map((q, qi) => (
                <div className="px-q" key={q.id} style={stagger(qi + 5)}>
                  <b>{q.question}</b><span>{q.why}</span>
                  <div>{q.options.map((o) => <button key={o.label} className="px-chip px-pick" onClick={() => answer(o.add)}>{o.label}</button>)}</div>
                </div>))}
              <button className="px-link" onClick={() => setEdit((e) => !e)}>{edit ? 'Hide details' : 'Edit the details yourself'}</button>
              {signedIn && profile.ready && (features.savedProfiles
                ? (saveName == null
                  ? <button className="px-link px-save" onClick={() => setSaveName(String(((profile.understood.find((u) => u.label === 'Who') || {}).value) || 'My customer').split(':')[0].slice(0, 40))}>Save this customer for next time</button>
                  : <form className="px-saveform" onSubmit={saveCurrent}><input value={saveName} onChange={(e) => setSaveName(e.target.value)} maxLength={80} required autoFocus aria-label="Profile name" /><button className="px-btn primary">Save</button><button type="button" className="px-btn ghost" onClick={() => setSaveName(null)}>Cancel</button></form>)
                : <button className="px-link px-save" onClick={onUpgrade}>Save this customer for next time<span className="px-lock">Upgrade</span></button>)}
              {edit && <SpecEditor spec={spec} setSpec={setSpec} />}
            </div>}
          </> : <>
            <div className="px-presets">{presets.map((p, i) => (
              <button key={p.slug} className={'px-preset' + (slug === p.slug ? ' on' : '')} style={stagger(i)} onClick={() => pickPreset(p)}>
                <b>{p.name}</b><span>{p.geography || 'Anywhere'}</span><small>{p.peoplePerCompany} per company{p.activityCheck ? ' · activity check' : ''}</small>
              </button>))}</div>
            {preset && <div className="px-understood">
              {groups.map((g, gi) => <div className="px-group" key={gi} style={stagger(gi)}><span className="px-prio">{groups.length > 1 ? 'P' + (gi + 1) : 'All'}</span><div className="px-titles">{g.slice(0, 12).map((t) => <span className="px-chip" key={t}>{t}</span>)}{g.length > 12 && <span className="px-chip more">+{g.length - 12} more</span>}</div></div>)}
              <button className="px-link" onClick={() => setEdit((e) => !e)}>{edit ? 'Hide details' : 'Edit the details for this search'}</button>
              {edit && <SpecEditor spec={spec} setSpec={setSpec} />}
            </div>}
          </>}
          <div className="px-nav"><span /><button className="px-btn primary lg" disabled={!customerReady} onClick={() => go(1)}>Continue<Icon d={I.arrow} /></button></div>
        </>}

        {step === 1 && <>
          <h1 className="px-h1">Which companies?</h1>
          <p className="px-lead">Paste one company per line. A website works best; a name or a LinkedIn company page is fine too.</p>
          <div className="px-brief">
            <textarea value={typed} onChange={(e) => setTyped(e.target.value)} rows={9} placeholder={'acme.com\nhttps://www.linkedin.com/company/globex/\nInitech Pvt Ltd'} />
            <div className="px-brief-bar">
              <span className="px-hint">{companies.count ? <b className="px-pop-in" key={companies.count}>{companies.count} {companies.count === 1 ? 'company' : 'companies'}</b> : file ? <b>{file.name}</b> : 'Nothing added yet'}</span>
              <button className="px-btn ghost" onClick={() => fileRef.current.click()}>Upload CSV or Excel</button>
              <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls" hidden onChange={(e) => e.target.files[0] && (setFile(e.target.files[0]), setTyped(''))} />
            </div>
          </div>
          <div className="px-count-row">
            <div><b>People per company</b><span>How many people to keep at each company.</span></div>
            <div className="px-stepper"><button onClick={() => setSpec((s) => ({ ...s, count: Math.max(1, (parseInt(s.count, 10) || 3) - 1) }))} aria-label="Fewer">−</button><b key={spec.count} className="px-pop-in">{spec.count}</b><button onClick={() => setSpec((s) => ({ ...s, count: Math.min(10, (parseInt(s.count, 10) || 3) + 1) }))} aria-label="More">+</button></div>
          </div>
          <div className="px-nav"><button className="px-btn ghost lg" onClick={() => go(0)}><Icon d={I.back} />Back</button><button className="px-btn primary lg" disabled={!companiesReady} onClick={() => go(2)}>Continue<Icon d={I.arrow} /></button></div>
        </>}

        {step === 2 && <>
          <h1 className="px-h1">Ready to search</h1>
          <p className="px-lead">Check the summary. You can go back and change anything.</p>
          <div className="px-review">
            {[
              ['Who', groups.length ? `${groups.reduce((a, g) => a + g.length, 0)} designations in ${groups.length} priority group${groups.length === 1 ? '' : 's'}` : 'Not set', 0],
              ['Where', spec.geography || 'Anywhere', 0],
              ['Company size', spec.size ? spec.size + ' employees' : 'Any size', 0],
              ['Not wanted', spec.exclude || 'Nothing excluded', 0],
              ['Companies', companies.count ? `${companies.count} pasted` : file ? file.name : '', 1],
              ['People per company', String(spec.count), 1]
            ].map(([k, v, s], i) => <button key={k} className="px-review-row" style={stagger(i)} onClick={() => go(s)}><small>{k}</small><b>{v}</b><span>Change</span></button>)}
          </div>
          {signedIn && <label className="px-check"><input type="checkbox" checked={fresh} onChange={(e) => setFresh(e.target.checked)} /><span><b>Only new people</b><small>Skip people your workspace already got in earlier searches. People and companies on your do-not-contact list are always skipped.</small></span></label>}
          {signedIn && features.clients && <div className="px-clientpick">
            <label htmlFor="px-client">Client project <i>(optional)</i></label>
            {newClient == null
              ? <div><select id="px-client" value={client ? client.id : ''} onChange={(e) => (e.target.value === '+' ? setNewClient('') : setClientId(e.target.value))}><option value="">No client project</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}<option value="+">+ New client project…</option></select></div>
              : <form onSubmit={addClient}><input value={newClient} onChange={(e) => setNewClient(e.target.value)} placeholder="Client name" maxLength={80} required autoFocus aria-label="Client name" /><button className="px-btn primary">Add</button><button type="button" className="px-btn ghost" onClick={() => setNewClient(null)}>Cancel</button></form>}
          </div>}
          <div className="px-plan">
            {[['Find the people', 'Match designations and seniority to your customer profile.', true], ['Find their LinkedIn', 'Confirm name, designation and employer on LinkedIn.', canLinks], ['Check activity', 'Keep people who are active on LinkedIn.', canActivity && canLinks]].map(([t, d, on], i) => (
              <div key={t} className={'px-plan-i' + (on ? '' : ' off')} style={stagger(i)}><span>{i + 1}</span><div><b>{t}</b><small>{on ? d : 'Not set up on this server, so this step is skipped.'}</small></div></div>))}
          </div>
          {busyInfo && busyInfo.running && !busyInfo.mine && <p className="px-note">Another search is running. Yours will start when it finishes.</p>}
          <div className="px-nav"><button className="px-btn ghost lg" onClick={() => go(1)}><Icon d={I.back} />Back</button><button className="px-btn primary lg glow" disabled={starting || !customerReady || !companiesReady} onClick={start}>{starting ? <><i className="px-spin" />Starting</> : <><Icon d={I.search} />Find prospects</>}</button></div>
        </>}
      </section>
    </div>
  );
}

function SpecEditor({ spec, setSpec }) {
  const set = (k) => (e) => setSpec((s) => ({ ...s, [k]: e.target.value }));
  return (
    <div className="px-editor">
      <label><span>Region of the person</span><input value={spec.geography} onChange={set('geography')} placeholder="South India; UAE" /></label>
      <label><span>Company size (employees)</span><input value={spec.size} onChange={set('size')} placeholder="50-1000, 500+ or -50" /></label>
      <label className="wide"><span>Designations. Commas between titles, &gt; between priority groups</span><textarea rows={3} value={spec.icp} onChange={set('icp')} placeholder="CIO, Head of IT > IT Manager" /></label>
      <label className="wide"><span>Not wanted (words)</span><input value={spec.exclude} onChange={set('exclude')} placeholder="consultants, agencies" /></label>
    </div>
  );
}

// ------------------------------------------------------------------ run view
const VERIFY = ['Verified', 'Likely', 'Unverified', 'Rejected'];
const ACTIVITY = ['high', 'medium', 'low'];
const SORTS = [['fit', 'Best fit'], ['company', 'Company'], ['activity', 'Most active']];
const actRank = (r) => ({ high: 0, medium: 1, low: 2 }[String(r.activity || '').toLowerCase()] ?? 3);
const vRank = (r) => { const i = VERIFY.indexOf(r.verification); return i < 0 ? 9 : i; };

function RunView({ job, refresh, features = {}, onUpgrade, clients = [] }) {
  const run = useRun(job, refresh);
  const toast = useToast(); const confirm = useConfirm();
  const { rows, loading, people, companies, live } = run;
  const [q, setQ] = useState('');
  const [vf, setVf] = useState(() => new Set());
  const [af, setAf] = useState(() => new Set());
  const [sort, setSort] = useState('company');
  const [open, setOpen] = useState(null); // row index of the person in the panel
  const p = job.progress || {};
  const cost = job.cost || null;
  const states = (cost && cost.states) || { verified: 0, likely: 0, unverified: 0, rejected: 0 };
  const covered = companies.filter((c) => c.people.length).length;
  const empty = companies.filter((c) => !c.people.length);

  const toggle = (set, setter) => (k) => setter((s) => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; });
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return people.filter((r) => (!needle || `${r.name} ${r.title} ${r.company} ${r.location || ''}`.toLowerCase().includes(needle)) && (!vf.size || vf.has(r.verification)) && (!af.size || af.has(String(r.activity || '').toLowerCase())));
  }, [people, q, vf, af]);
  const grouped = useMemo(() => {
    if (sort !== 'company') {
      const list = shown.slice().sort(sort === 'fit' ? (a, b) => (b.icpFit || 0) - (a.icpFit || 0) || vRank(a) - vRank(b) || actRank(a) - actRank(b) : (a, b) => actRank(a) - actRank(b) || (b.icpFit || 0) - (a.icpFit || 0));
      return [{ key: 'all', name: null, people: list }];
    }
    const set = new Set(shown);
    return companies.map((c) => ({ ...c, people: c.people.filter((r) => set.has(r)) })).filter((c) => c.people.length);
  }, [shown, sort, companies]);

  async function copy() {
    try { const text = await api.tsv(job.id); await navigator.clipboard.writeText(text); toast(`${text.split('\n').filter(Boolean).length - 1} rows copied. Paste into a spreadsheet.`, 'ok'); } catch (e) { toast('Copy failed: ' + e.message, 'err'); }
  }
  async function cancel() {
    if (!(await confirm({ title: 'Stop this search?', body: 'Companies already processed stay available.', ok: 'Stop', danger: true }))) return;
    try { await api.stop(job.id); toast('Stopping after the current company', 'ok'); } catch (e) { toast(e.message, 'err'); }
    refresh();
  }
  const person = open != null ? rows[open] : null;

  return (
    <div className="px-run">
      <div className="px-run-h">
        <div><h1 className="px-h1 sm">{job.label}</h1><p className="px-lead sm">{job.params ? `${job.params.peoplePerCompany} per company · ${job.params.locations && job.params.locations.length ? (job.params.locations.length === 1 ? job.params.locations[0] : job.params.locations.length + ' regions') : 'anywhere'}${job.params.companySize ? ' · size filter on' : ''}${job.params.exclude && job.params.exclude.length ? ` · not wanted: ${job.params.exclude.join(', ')}` : ''}` : ''}</p></div>
        <div className="px-actions">
          {live && job.status !== 'done' && <button className="px-btn ghost" onClick={cancel}>Stop</button>}
          <button className="px-btn ghost" onClick={copy}><Icon d={I.copy} />Copy</button>
          {features.export ? <a className="px-btn primary" href={api.downloadUrl(job.id, 'xlsx')}><Icon d={I.down} />Excel</a> : <button className="px-btn" onClick={onUpgrade} title="Excel and CSV download is part of a paid plan. Copy works on every plan."><Icon d={I.down} />Excel<span className="px-lock">Upgrade</span></button>}
        </div>
      </div>

      {features.clients && clients.length > 0 && <div className="px-clientrow"><label htmlFor="px-moveclient">Client project</label><select id="px-moveclient" value={job.client ? job.client.id : ''} disabled={live} onChange={async (e) => { try { await accountApi.setJobClient(job.id, e.target.value || null); refresh(); } catch (err) { toast(err.message, 'err'); } }}><option value="">None</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>}
      {job.progress.alreadyHad > 0 && <p className="px-skipnote">{job.progress.alreadyHad} {job.progress.alreadyHad === 1 ? 'person was' : 'people were'} left out because you already have them or they are on your do-not-contact list.</p>}
      {job.notice && <div className="px-notice" role="status"><span>{job.notice}</span>{onUpgrade && <button className="px-link" onClick={onUpgrade}>See plans</button>}</div>}
      <Progress job={job} />

      <div className="px-stats">
        {[['People found', people.length, ''], ['Verified', states.verified, 'ok'], ['Likely', states.likely, 'warn'], ['Companies covered', covered, '', `of ${p.total || companies.length}`]].map(([l, n, k, sub], i) => (
          <div className={'px-stat ' + k} key={l} style={stagger(i)}><small>{l}</small><b><Num value={n} /></b>{sub && <span>{sub}</span>}</div>))}
        <div className="px-stat" style={stagger(4)}><small>Cost per verified person</small><b>{cost && cost.perVerified != null ? <Num value={cost.perVerified} digits={3} prefix="$" /> : '—'}</b><span>{cost && cost.total ? `$${cost.total.toFixed(2)} total, estimated` : 'estimated'}</span></div>
      </div>

      <div className="px-filters">
        <label className="px-search"><Icon d={I.search} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, designation or company" />{q && <button onClick={() => setQ('')} aria-label="Clear"><Icon d={I.x} size={14} /></button>}</label>
        <div className="px-fchips">
          {VERIFY.filter((v) => people.some((r) => r.verification === v)).map((v) => <button key={v} className={'px-chip px-pick v-' + v.toLowerCase() + (vf.has(v) ? ' on' : '')} onClick={() => toggle(vf, setVf)(v)}>{v}<i>{people.filter((r) => r.verification === v).length}</i></button>)}
          {ACTIVITY.filter((a) => people.some((r) => String(r.activity || '').toLowerCase() === a)).map((a) => <button key={a} className={'px-chip px-pick a-' + a + (af.has(a) ? ' on' : '')} onClick={() => toggle(af, setAf)(a)}>{a[0].toUpperCase() + a.slice(1)} activity<i>{people.filter((r) => String(r.activity || '').toLowerCase() === a).length}</i></button>)}
        </div>
        <div className="px-seg sm">{SORTS.map(([k, l]) => <button key={k} className={sort === k ? 'on' : ''} onClick={() => setSort(k)}>{l}</button>)}</div>
      </div>

      {loading ? <div className="px-list">{[0, 1, 2, 3].map((i) => <div className="px-card skel" key={i}><div className="px-skel" style={{ width: 40, height: 40, borderRadius: 20 }} /><div style={{ flex: 1 }}><div className="px-skel" style={{ width: '30%' }} /><div className="px-skel" style={{ width: '55%', marginTop: 8 }} /></div></div>)}</div>
        : !people.length ? <div className="px-empty"><div className={'px-empty-art' + (live ? ' live' : '')}><Icon d={I.search} size={26} /></div><b>{live ? 'Looking for people' : 'No people found'}</b><span>{live ? 'People appear here as each company is finished.' : 'No one matched this customer profile at these companies. See the reasons below.'}</span></div>
        : !shown.length ? <div className="px-empty"><b>No one matches these filters</b><button className="px-link" onClick={() => { setQ(''); setVf(new Set()); setAf(new Set()); }}>Clear filters</button></div>
        : <div className="px-list" key={sort}>{grouped.map((g, gi) => (
          <section key={g.key} className="px-co" style={stagger(gi)}>
            {g.name && <header><div><b>{g.name}</b>{g.industry && <span>{g.industry}{g.employees ? ` · ${g.employees} employees` : ''}</span>}</div><span className="px-co-n">{g.people.length} {g.people.length === 1 ? 'person' : 'people'}{g.people.some(isGood) ? ` · ${g.people.filter(isGood).length} active` : ''}</span></header>}
            {g.people.map((r, i) => <PersonCard key={rows.indexOf(r)} r={r} i={i} showCompany={!g.name} onOpen={() => setOpen(rows.indexOf(r))} />)}
          </section>))}</div>}

      {empty.length > 0 && <details className="px-skipped"><summary>{empty.length} {empty.length === 1 ? 'company' : 'companies'} without people<Icon d={I.chev} /></summary>
        <div>{empty.map((c) => <div className="px-skip" key={c.key}><b>{c.name}</b><span className="px-chip">{c.status}</span><small>{c.note || c.autoNote || ''}</small></div>)}</div></details>}

      {person && <PersonPanel r={person} run={run} onClose={() => setOpen(null)} />}
    </div>
  );
}

const STAGES = [['Finding people', 'running'], ['Checking LinkedIn activity', 'automating'], ['Done', 'done']];
function Progress({ job }) {
  const p = job.progress || {}, a = job.activity, ap = (a && a.progress) || {};
  const live = busy(job);
  const failed = job.status === 'failed' || job.status === 'stopped';
  if (!live && !failed) return null;
  const stage = job.status === 'queued' ? -1 : job.status === 'running' ? 0 : job.status === 'done' && !live ? 2 : 1;
  const pct = stage === 0 ? (p.total ? (p.done / p.total) * 100 : 3) : stage === 1 ? (ap.total ? (ap.done / ap.total) * 100 : 50) : 0;
  const line = failed ? (job.error ? 'Stopped: ' + job.error : 'Stopped') : job.status === 'queued' ? `Waiting to start, ${job.ahead} ahead of you` : stage === 0 ? (p.current ? `Working on ${p.current}` : 'Starting') : (ap.current || (job.auto && job.auto.stage) || 'Checking who is active');
  return (
    <div className={'px-progress' + (failed ? ' failed' : '')}>
      <div className="px-stages">{STAGES.map(([l], i) => <div key={l} className={i < stage ? 'done' : i === stage && !failed ? 'on' : ''}><span>{i < stage ? <Icon d={I.check} size={12} /> : i + 1}</span>{l}</div>)}</div>
      {!failed && <div className="px-bar"><i style={{ width: Math.max(3, Math.min(100, pct)) + '%' }} /></div>}
      <div className="px-progress-line"><span key={line} className="px-swap">{line}</span>{!failed && stage === 0 && p.total ? <b>{p.done}/{p.total} companies</b> : !failed && stage === 1 && ap.total ? <b>{ap.done}/{ap.total} people</b> : null}</div>
    </div>
  );
}

function Verify({ r }) { if (!r.verification) return null; return <span className={'px-badge v-' + r.verification.toLowerCase()} title={r.verificationNote || ''}>{r.verification === 'Verified' && <Icon d={I.check} size={11} />}{r.verification}</span>; }
function Activity({ r }) { const a = String(r.activity || '').toLowerCase(); if (!a) return r.activityPending ? <span className="px-badge pending"><i className="px-spin sm" />Checking</span> : null; return <span className={'px-badge a-' + a}><i className="px-dot" />{a[0].toUpperCase() + a.slice(1)}</span>; }
function Fit({ r }) { if (r.icpFit === '' || r.icpFit == null) return null; return <span className="px-fit" title={r.fitReason || ''}><i><em style={{ width: r.icpFit + '%' }} /></i>{r.icpFit}</span>; }

function PersonCard({ r, i, showCompany, onOpen }) {
  return (
    <button className={'px-card' + (r.leftCompany || r.icpMismatch ? ' rejected' : '')} style={stagger(i)} onClick={onOpen}>
      <span className="px-avatar" style={{ '--h': hue(r.name) }}>{initials(r.name)}</span>
      <span className="px-card-main">
        <span className="px-card-top"><b>{r.name}</b>{r.replaced && <span className="px-chip">new</span>}{r.leftCompany && <span className="px-badge v-rejected">Left company</span>}</span>
        <span className="px-card-title">{r.title}{showCompany ? <em> · {r.company}</em> : null}</span>
        <span className="px-card-meta">{r.buyingRole && <span className="px-chip role">{r.buyingRole}</span>}{r.location && <span>{r.location}</span>}</span>
      </span>
      <span className="px-card-side"><Fit r={r} /><Verify r={r} /><Activity r={r} /></span>
      <span className="px-card-go"><Icon d={I.arrow} /></span>
    </button>
  );
}

const CHECK_TEXT = {
  identity: { found: ['ok', 'LinkedIn profile and full name found'], none: ['no', 'LinkedIn profile or full name not found'] },
  title: { profile: ['ok', 'Designation read from the LinkedIn profile'], search: ['part', 'Designation seen on a LinkedIn search result'], database: ['no', 'Designation from the database only'] },
  employer: { profile: ['ok', 'Current employer confirmed on the profile'], search: ['part', 'Employer seen on a LinkedIn search result'], none: ['no', 'Current employer not confirmed'] }
};

function PersonPanel({ r, run, onClose }) {
  const [closing, setClosing] = useState(false);
  const close = () => { if (reduced()) return onClose(); setClosing(true); setTimeout(onClose, 200); };
  useEffect(() => { const k = (e) => { if (e.key === 'Escape') close(); }; window.addEventListener('keydown', k); document.body.style.overflow = 'hidden'; return () => { window.removeEventListener('keydown', k); document.body.style.overflow = ''; }; }, []); // eslint-disable-line
  const checks = r.verificationChecks || null;
  // Drawn at the top of the page so it always sits above the header.
  return createPortal(
    <div className={'px-drawer-bg' + (closing ? ' out' : '')} onClick={close}>
      <aside className="px-drawer" role="dialog" aria-modal="true" aria-label={r.name} onClick={(e) => e.stopPropagation()}>
        <button className="px-btn icon px-drawer-x" onClick={close} aria-label="Close"><Icon d={I.x} /></button>
        <div className="px-drawer-h">
          <span className="px-avatar lg" style={{ '--h': hue(r.name) }}>{initials(r.name)}</span>
          <div><h2>{r.name}</h2><p>{r.title}</p><p className="muted">{r.company}{r.location ? ` · ${r.location}` : ''}</p></div>
        </div>
        <div className="px-drawer-badges"><Verify r={r} /><Activity r={r} />{r.buyingRole && <span className="px-chip role">{r.buyingRole}</span>}</div>
        {r.profileUrl && <a className="px-btn primary wide" href={r.profileUrl} target="_blank" rel="noopener"><Icon d={I.link} />Open LinkedIn profile</a>}

        <section style={stagger(0)}>
          <h3>Why this person</h3>
          {r.icpFit !== '' && r.icpFit != null && <div className="px-fitbig"><b>{r.icpFit}</b><div><i><em style={{ width: r.icpFit + '%' }} /></i><small>fit with your customer profile</small></div></div>}
          {r.fitReason && <p>{r.fitReason}</p>}
          {r.pickReason && <p className="muted">Chosen as the {r.pickReason}.</p>}
        </section>

        <section style={stagger(1)}>
          <h3>What was confirmed</h3>
          {checks ? <ul className="px-checks">{['identity', 'title', 'employer'].map((k) => { const [st, label] = (CHECK_TEXT[k][checks[k]] || ['no', checks[k]]); return <li key={k} className={st}><span>{st === 'ok' ? <Icon d={I.check} size={12} /> : st === 'part' ? '~' : <Icon d={I.x} size={12} />}</span>{label}</li>; })}</ul> : null}
          {r.verificationNote && <p className="muted">{r.verificationNote}</p>}
          {r.leftCompany && <p className="px-warn">{r.leftCompany}</p>}
          {r.icpMismatch && <p className="px-warn">{r.icpMismatch}</p>}
        </section>

        {(r.evidence || []).length > 0 && <section style={stagger(2)}>
          <h3>Evidence</h3>
          {r.evidence.map((e, i) => <blockquote key={i}><p>{e.quote}</p><footer>{e.url && <a href={e.url} target="_blank" rel="noopener">Source</a>}<span>{[e.date, e.claims && e.claims.length ? 'shows ' + e.claims.join(', ') : ''].filter(Boolean).join(' · ')}</span></footer></blockquote>)}
        </section>}

        {(r.activity || r.activityReason) && <section style={stagger(3)}>
          <h3>LinkedIn activity</h3>
          {r.activityReason && <p>{r.activityReason}</p>}
          <div className="px-kv">{r.activityDate && <div><small>Last activity</small><b>{r.activityDate}</b></div>}{r.connections != null && r.connections !== '' && <div><small>Connections</small><b>{r.connections}</b></div>}{r.followers != null && r.followers !== '' && <div><small>Followers</small><b>{r.followers}</b></div>}</div>
          {r.activityProof && <a className="px-link" href={r.activityProof} target="_blank" rel="noopener">See the post or activity</a>}
        </section>}

        {r.note && <section style={stagger(4)}><h3>Notes</h3><p className="muted">{r.note}</p></section>}

        {run.canEdit && <div className="px-drawer-acts">
          <button className="px-btn ghost" disabled={run.working} onClick={async () => { await run.removeOne(r, true); onClose(); }}>Replace with next match</button>
          <button className="px-btn danger" disabled={run.working} onClick={async () => { await run.removeOne(r, false); onClose(); }}>Remove</button>
        </div>}
      </aside>
    </div>,
    document.querySelector('.px') || document.body
  );
}
