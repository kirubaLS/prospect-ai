import { useCallback, useEffect, useState } from 'react';
import { api, account } from './lib/api.js';
import Auth from './pages/Auth.jsx';
import Admin from './pages/Admin.jsx';
import Composer from './pages/Composer.jsx';
import Run from './pages/Run.jsx';
import Wizard from './pages/Wizard.jsx';
import Product from './pages/Product.jsx';
import Landing from './pages/Landing.jsx';
import { Pill, useToast, useConfirm, useInterval, useStored, statusKind, statusText, busy } from './components/ui.jsx';

const STEPS = [['Choose the client project', 'Its designations, region and rules are saved.'], ['Paste the companies', 'One per line: website, LinkedIn page or name.'], ['Find prospects', 'We find people, check LinkedIn activity, keep the active ones.'], ['Copy to your sheet', 'Copy for spreadsheet or download Excel.']];

export default function App() {
  const toast = useToast(); const confirm = useConfirm();
  const [info, setInfo] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [busyInfo, setBusyInfo] = useState(null);
  const [currentId, setCurrentId] = useStored('currentJob', null);
  const [composer, setComposer] = useState(true);
  const [theme, setTheme] = useStored('theme', document.documentElement.dataset.theme || '');
  useEffect(() => { if (theme) document.documentElement.dataset.theme = theme; else delete document.documentElement.dataset.theme; }, [theme]);
  // Three looks share one app: "workspace" (dark sidebar), "clean" (all light), "focus" (top nav, one column).
  const [skin, setSkin] = useStored('skin', (new URLSearchParams(location.search).get('skin')) || 'clean');
  useEffect(() => { document.documentElement.dataset.skin = skin; }, [skin]);
  const SkinPick = ({ cls }) => <div className={'skinpick ' + (cls || '')}>{['workspace', 'clean', 'focus', 'sheet', 'bold', 'warm'].map((k) => <button key={k} className={skin === k ? 'on' : ''} onClick={() => setSkin(k)} title={'Look: ' + k}>{k}</button>)}</div>;

  // Accounts: the server says whether sign-in is on (/config). `me` is the signed-in
  // person with plan and usage; undefined while loading, null when signed out.
  const [config, setConfig] = useState(null);
  const [me, setMe] = useState(undefined);
  const inviteToken = new URLSearchParams(location.search).get('invite');
  const resetToken = new URLSearchParams(location.search).get('reset');
  // back from Google: ?signin=ok opens the app, ?signin=failed shows the sign-in screen with a message
  const [signinResult] = useState(() => new URLSearchParams(location.search).get('signin'));
  const loadMe = useCallback(() => account.me().then(setMe).catch(() => setMe(null)), []);
  useEffect(() => { account.config().then((c) => { setConfig(c); if (c.accounts) loadMe(); else setMe(null); }).catch(() => { setConfig({ accounts: false, plans: [] }); setMe(null); }); }, []); // eslint-disable-line
  useEffect(() => { const h = () => { setMe(null); setJobs([]); }; window.addEventListener('signed-out', h); return () => window.removeEventListener('signed-out', h); }, []);
  // a signed-in person who opens an invitation link joins that workspace
  const [joined, setJoined] = useState(false);
  useEffect(() => {
    if (!inviteToken || !me || joined) return;
    setJoined(true);
    account.acceptInvite(inviteToken).catch((e) => toast(e.message, 'err')).finally(() => { history.replaceState(null, '', location.pathname); try { localStorage.setItem('ui', JSON.stringify('product')); } catch {} location.reload(); });
  }, [inviteToken, !!me]); // eslint-disable-line
  const needLogin = !!(config && config.accounts && !me);
  useEffect(() => { if (!signinResult) return; history.replaceState(null, '', location.pathname); setUi('product'); }, []); // eslint-disable-line
  const canLoad = !!config && !needLogin && me !== undefined;

  const refresh = useCallback(async () => { try { const j = await api.jobs(); setJobs(j.jobs); setBusyInfo(j.busy); } catch {} }, []);
  useEffect(() => { if (!canLoad) return; api.presets().then(setInfo).catch((e) => toast('Could not load projects: ' + e.message, 'err')); refresh(); }, [canLoad, me && me.workspace.id]); // eslint-disable-line
  // usage in the header follows finished searches
  const doneCount = jobs.filter((j) => j.status === 'done').length;
  useEffect(() => { if (config && config.accounts && me) loadMe(); }, [doneCount]); // eslint-disable-line
  const job = jobs.find((j) => j.id === currentId) || null;
  useInterval(() => { if (canLoad) refresh(); }, busy(job) || jobs.some(busy) ? 2500 : 15000);
  useEffect(() => { if (job) setComposer(false); }, [!!job]); // eslint-disable-line

  async function startJob(params, file) { const r = await api.start(params, file); return r; }
  function onStarted(j) { setCurrentId(j.id); setComposer(false); refresh(); }
  async function cancel(j) {
    const ok = await confirm({ title: j.status === 'queued' ? 'Remove from the queue?' : 'Cancel the running job?', body: j.status === 'queued' ? 'The run has not started yet.' : 'Companies already processed stay available.', ok: 'Yes, cancel', danger: true });
    if (!ok) return;
    try { const d = await api.stop(j.id); toast(d.status === 'stopping' ? 'Cancelling after the current company…' : 'Removed from the queue.', 'ok'); } catch (e) { toast(e.message, 'err'); }
    refresh();
  }
  async function copy(j) {
    try { const text = await api.tsv(j.id); await navigator.clipboard.writeText(text); const n = text.split('\n').filter(Boolean).length - 1; toast(`${n} rows copied - paste into a spreadsheet (Ctrl+V)`, 'ok'); }
    catch (e) { toast('Copy failed: ' + e.message, 'err'); }
  }
  async function nextAll(j) {
    const ok = await confirm({ title: `Run the next round for ${j.auto.short} short compan${j.auto.short === 1 ? 'y' : 'ies'}?`, body: 'Searches the further priority groups, checks LinkedIn activity, keeps the active people.', ok: 'Run round' });
    if (!ok) return;
    try { const d = await api.nextRound(j.id); toast(d.message || `Round ${d.round} started`, 'ok'); } catch (e) { toast(e.message, 'err'); }
    refresh();
  }

  const presets = (info && info.presets) || [];
  // Layout: "app" (sidebar + grid/cards/split) or "wizard" (one step at a time).
  const [ui, setUi] = useStored('ui', (new URLSearchParams(location.search).get('ui')) || 'landing');
  const [layout, setLayout] = useStored('layout', (new URLSearchParams(location.search).get('layout')) || 'app');
  // The customer screen is the default; the older team screens stay behind "Team view".
  const signedOut = () => { setMe(null); setJobs([]); setCurrentId(null); setUi('landing'); };
  const accountProps = config && config.accounts && me ? { me, plans: config.plans, reloadMe: (all) => loadMe().then(() => { if (all) { setCurrentId(null); refresh(); } }), onSignedOut: signedOut } : null;
  if (inviteToken && config && config.accounts && (!me || ui === 'landing')) {
    if (me) return null; // joining (see the effect above)
    return <Auth google={config.google} inviteToken={inviteToken} onHome={() => { history.replaceState(null, '', location.pathname); setUi('landing'); }} onDone={() => { history.replaceState(null, '', location.pathname); setUi('product'); loadMe(); }} />;
  }
  if (new URLSearchParams(location.search).has('admin')) return <Admin />;
  if (resetToken && config && config.accounts && !me) return <Auth resetToken={resetToken} onHome={() => { history.replaceState(null, '', location.pathname); setUi('landing'); }} onDone={() => { setUi('product'); loadMe(); }} />;
  if (ui === 'landing') return <Landing plans={config && config.plans} signedIn={!!me} theme={theme} setTheme={setTheme} onStart={() => { history.replaceState(null, '', location.pathname); setUi('product'); window.scrollTo({ top: 0 }); }} />;
  if (!config || me === undefined) return null;
  if (needLogin) return <Auth google={config.google} failed={signinResult === 'failed'} onHome={() => setUi('landing')} onDone={() => { setUi('product'); loadMe(); }} />;
  if (ui === 'product') return <Product account={accountProps} onHome={() => { setUi('landing'); window.scrollTo({ top: 0 }); }} info={info} presets={presets} jobs={jobs} currentId={currentId} setCurrentId={setCurrentId} refresh={refresh} busyInfo={busyInfo} theme={theme} setTheme={setTheme} onTeamView={() => setUi('team')} />;
  if (layout === 'wizard') return <div style={{ minHeight: '100vh' }}><Wizard presets={presets} info={info} jobs={jobs} currentId={currentId} setCurrentId={setCurrentId} refresh={refresh} onSwitchLayout={() => setLayout('app')} theme={theme} setTheme={setTheme} /></div>;
  const summary = job && job.params ? `${job.params.peoplePerCompany}/company · ${job.params.locations?.length ? job.params.locations.length === 1 ? job.params.locations[0] : job.params.locations.length + ' regions' : 'anywhere'} · ${job.params.priorities ? job.params.priorities.length + ' priority groups' : (job.params.icpKeywords || []).length + ' designations'}${job.params.auto ? ` · automatic ${job.params.candidatePool} → ${job.params.finalTarget}` : ''}` : '';

  return (
    <div className="app">
      <aside className="side">
        <div className="brand"><i>⌕</i> Prospect Finder</div>
        <button className="btn full" onClick={() => { setComposer(true); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>+ New run</button>
        <div className="side-h">Projects</div>
        <nav className="nav">{presets.length ? presets.map((p) => <button key={p.slug} className="navitem" onClick={() => { try { localStorage.setItem('form.presetSlug', p.slug); } catch {} setComposer(true); window.dispatchEvent(new CustomEvent('pick-project', { detail: p.slug })); }}><span>{p.name}</span><small>{p.peoplePerCompany}/co{p.activityCheck ? ' · activity' : ''}</small></button>) : <div className="hint">{info ? 'No projects on the server.' : 'Loading…'}</div>}</nav>
        <div className="side-h">Runs <small>this browser</small></div>
        <div className="runlist">{jobs.length ? jobs.map((j) => <button key={j.id} className={'runitem' + (j.id === currentId ? ' active' : '')} onClick={() => { setCurrentId(j.id); setComposer(false); }}><div><div className="t">{j.label}</div><div className="s">{j.project ? j.project.name + ' · ' : ''}{j.progress.prospects} people · {new Date(j.startedAt || j.queuedAt).toLocaleDateString()}</div></div><Pill kind={statusKind(j.status)} live={busy(j)}>{j.status === 'queued' ? `queued ${j.ahead}` : j.status === 'running' ? 'finding' : j.status === 'automating' ? 'checking' : j.status}</Pill></button>) : <div className="hint" style={{ padding: '6px 9px' }}>No runs yet.</div>}</div>
        <div className="side-foot">
          {info && !info.sourceReady && <Pill kind="bad">Data source not set up on server</Pill>}
          {busyInfo && busyInfo.running && !busyInfo.mine && <span>Another user's run is in progress{busyInfo.queued ? ` · ${busyInfo.queued} waiting` : ''}. Yours will queue.</span>}
          <button className="ghost" onClick={() => setTheme(theme === 'dark' ? 'light' : theme === 'light' ? '' : 'dark')}>◐ Theme: {theme === 'dark' ? 'dark' : theme === 'light' ? 'light' : 'system'}</button>
          <SkinPick />
          <button className="ghost" onClick={() => setLayout('wizard')}>Switch to step-by-step layout</button>
          <button className="ghost" onClick={() => setUi('product')}>Switch to customer view</button>
        </div>
      </aside>

      <div className="main">
        <div className="topnav">
          <div className="brand"><i>⌕</i> Prospect Finder</div>
          <div className="ptabs">{presets.map((p) => <button key={p.slug} className={'ptab' + (job && job.project && job.project.slug === p.slug ? ' active' : '')} onClick={() => { try { localStorage.setItem('form.presetSlug', p.slug); } catch {} setComposer(true); window.dispatchEvent(new CustomEvent('pick-project', { detail: p.slug })); }}>{p.name}</button>)}</div>
          <div className="spacer" />
          <button className="btn sm" onClick={() => { setComposer(true); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>+ New run</button>
          {jobs.length > 0 && <select className="input" value={currentId || ''} onChange={(e) => { setCurrentId(e.target.value || null); setComposer(!e.target.value); }}><option value="">Runs…</option>{jobs.map((j) => <option key={j.id} value={j.id}>{j.label} · {j.status}</option>)}</select>}
          <button className="btn ghost sm" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>◐</button>
          <SkinPick />
        </div>
        <div className="topbar">
          <div className="title">
            <Pill kind={job ? statusKind(job.status) : ''} live={busy(job)}>{statusText(job)}</Pill>
            {job && <div><h1>{job.project && !String(job.label).startsWith(job.project.name) ? job.project.name + ' · ' : ''}{job.label}{job.project && job.project.edited ? ' · edited' : ''}</h1><div className="sub">{summary}</div></div>}
            {!job && <h1>New run</h1>}
          </div>
          <div className="actions">
            {job && <button className="btn secondary sm" onClick={() => setComposer((c) => !c)}>{composer ? '▲ Hide setup' : '⚙ Setup'}</button>}
            {job && job.auto && job.status === 'done' && job.auto.short > 0 && <button className="btn sm" onClick={() => nextAll(job)}>▶ Next round for {job.auto.short} short compan{job.auto.short === 1 ? 'y' : 'ies'}</button>}
            {job && busy(job) && job.status !== 'done' && <button className="btn danger sm" onClick={() => cancel(job)}>✕ Cancel</button>}
            {job && <button className="btn sm" onClick={() => copy(job)}>⎘ Copy for spreadsheet</button>}
            {job && <a className="btn secondary sm" href={api.downloadUrl(job.id, 'xlsx')}>⬇ Excel</a>}
            {job && <a className="btn secondary sm" href={api.downloadUrl(job.id, 'csv')}>⬇ CSV</a>}
          </div>
        </div>
        <div className="content">
          {(composer || !job) && <>
            <div className="steps">{STEPS.map(([t, d], i) => <div className="step" key={i}><b>{i + 1}</b><span>{t}</span><small>{d}</small></div>)}</div>
            <ComposerBridge presets={presets} info={info} onStarted={onStarted} startJob={startJob} running={!!(busyInfo && busyInfo.mine)} />
          </>}
          {job && <Run job={job} refresh={refresh} />}
        </div>
      </div>
    </div>
  );
}

// Lets the sidebar project list drive the Composer's project select.
function ComposerBridge(props) {
  const [k, setK] = useState(0);
  useEffect(() => { const h = () => setK((x) => x + 1); window.addEventListener('pick-project', h); return () => window.removeEventListener('pick-project', h); }, []);
  return <Composer key={k} {...props} serverInfo={props.info} />;
}
