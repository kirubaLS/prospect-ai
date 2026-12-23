import { account as accountApi } from '../lib/api.js';
import '../account.css';
import { useEffect, useRef, useState, createContext, useContext } from 'react';
import { PLANS, COMPARE, FAQ, YEARLY_DISCOUNT, CONTACT_EMAIL } from '../lib/plans.js';
import '../product.css';
import '../landing.css';

// Public pages: home and pricing. No account system yet, so every call to
// action opens the product directly.

const Icon = ({ d, size = 18 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
const I = {
  search: 'M21 21l-4.3-4.3M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14z', check: 'M20 6L9 17l-5-5', arrow: 'M5 12h14M13 6l6 6-6 6', x: 'M18 6L6 18M6 6l12 12', moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
  chat: 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z', shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3zM9 12l2 2 4-4', target: 'M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8z',
  pulse: 'M3 12h4l3-8 4 16 3-8h4', coin: 'M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18zM12 7v10M15 9.5c-.6-.9-1.7-1.5-3-1.5-1.7 0-3 .9-3 2s1.3 2 3 2 3 .9 3 2-1.3 2-3 2c-1.3 0-2.4-.6-3-1.5', filter: 'M3 5h18l-7 8v6l-4-2v-4L3 5z', chev: 'M6 9l6 6 6-6'
};

// Adds .in to elements with [data-reveal] when they scroll into view.
function useReveal(dep) {
  useEffect(() => {
    const els = [...document.querySelectorAll('.lp [data-reveal]:not(.in)')];
    if (typeof IntersectionObserver === 'undefined' || matchMedia('(prefers-reduced-motion: reduce)').matches) { els.forEach((e) => e.classList.add('in')); return; }
    const io = new IntersectionObserver((list) => list.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [dep]);
}

// Plan limits as the server enforces them (from /config); the numbers in lib/plans.js are the fallback.
const Limits = createContext(null);
const perMonth = (limits, id, fallback) => { const l = limits && limits.find((x) => x.id === id); return l && l.verifiedPerMonth ? `${l.verifiedPerMonth.toLocaleString('en-US')} verified people per month` : fallback; };

const pageOf = () => (location.hash === '#pricing' ? 'pricing' : location.hash === '#remove' ? 'remove' : 'home');

export default function Landing({ onStart, theme, setTheme, plans = null, signedIn = false }) {
  const [page, setPage] = useState(() => pageOf());
  const [scrolled, setScrolled] = useState(false);
  useReveal(page);
  useEffect(() => { const h = () => setScrolled(window.scrollY > 8); h(); window.addEventListener('scroll', h, { passive: true }); return () => window.removeEventListener('scroll', h); }, []);
  useEffect(() => { const h = () => setPage(pageOf()); window.addEventListener('hashchange', h); return () => window.removeEventListener('hashchange', h); }, []);
  const go = (p) => { history.pushState(null, '', p === 'home' ? location.pathname + location.search : '#' + p); setPage(p); window.scrollTo({ top: 0 }); };

  return (
    <div className="px lp">
      <header className={'lp-nav' + (scrolled ? ' scrolled' : '')}>
        <button className="px-brand" onClick={() => go('home')}><span className="px-logo"><Icon d={I.search} size={15} /></span>Prospect Finder</button>
        <nav>
          <button className={page === 'home' ? 'on' : ''} onClick={() => go('home')}>Product</button>
          <button className={page === 'pricing' ? 'on' : ''} onClick={() => go('pricing')}>Pricing</button>
        </nav>
        <div className="lp-nav-r">
          <button className="px-btn icon" title="Light / dark" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}><Icon d={I.moon} size={16} /></button>
          <button className="px-btn primary" onClick={onStart}>{signedIn ? 'Open the app' : 'Start free'}</button>
        </div>
      </header>
      <Limits.Provider value={plans}><main key={page} className="lp-page">{page === 'pricing' ? <Pricing onStart={onStart} /> : page === 'remove' ? <RemoveMe /> : <Home onStart={onStart} go={go} />}</main></Limits.Provider>
      <footer className="lp-foot">
        <div><span className="px-brand"><span className="px-logo"><Icon d={I.search} size={15} /></span>Prospect Finder</span><p>The right people at the right companies, checked before you pay.</p></div>
        <nav><button onClick={() => go('home')}>Product</button><button onClick={() => go('pricing')}>Pricing</button><button onClick={onStart}>Open the app</button><button onClick={() => go('remove')}>Remove my data</button></nav>
      </footer>
    </div>
  );
}

// ------------------------------------------------------------------ home
const STEPS = [
  ['Describe your customer', 'Write what you sell and who you want to reach. No job-title lists, no filters to learn.', I.chat],
  ['Add your companies', 'Paste websites or names, or upload a sheet. We work through each company for you.', I.filter],
  ['Get checked people', 'Each person comes with a fit score, what was confirmed, and a link to the proof.', I.shield]
];
const FEATURES = [
  ['Checked at search time', 'Designation and current employer are read from LinkedIn during your search, so people who moved on are dropped.', I.shield],
  ['A reason for every pick', 'A fit score from 0 to 100 and one line that says why this person matches your customer profile.', I.target],
  ['Proof you can open', 'Every person carries the source link and the date it was checked. Nothing to take on trust.', I.search],
  ['Active people first', 'See who posts and comments on LinkedIn, so your message goes to people who will see it.', I.pulse],
  ['The right mix of roles', 'One decision-maker, one manager, one user, instead of three people with the same job.', I.filter],
  ['Pay for verified people', 'Unverified and rejected people do not use your allowance. You see the cost per verified person.', I.coin]
];
const DEMO = [
  ['AR', 'Asha Raman', 'Head of Operations', 100, 'Verified', 'High', 265],
  ['VN', 'Vikram Nair', 'Fleet Manager', 85, 'Likely', 'Medium', 45],
  ['RM', 'Rahul Menon', 'Director of Logistics', 100, 'Verified', 'High', 150]
];
const BRIEF = 'We sell fleet tracking to logistics companies in South India. Reach the operations and fleet heads.';

function Typed({ text }) {
  const [n, setN] = useState(() => (matchMedia('(prefers-reduced-motion: reduce)').matches ? text.length : 0));
  useEffect(() => { if (n >= text.length) return; const t = setTimeout(() => setN((x) => x + 1), n === 0 ? 500 : 24); return () => clearTimeout(t); }, [n, text]);
  return <p className="lp-typed">{text.slice(0, n)}{n < text.length && <i />}</p>;
}

function Home({ onStart, go }) {
  return <>
    <section className="lp-hero">
      <div className="lp-glow" aria-hidden="true" />
      <div className="lp-hero-text">
        <span className="lp-eyebrow">B2B prospecting, checked</span>
        <h1>Find the right people.<br /><em>See the proof.</em></h1>
        <p>Describe your customer in plain words. Prospect Finder picks the people who fit at each company, checks them on LinkedIn, and shows you why each one was chosen.</p>
        <div className="lp-cta"><button className="px-btn primary lg glow" onClick={onStart}>Start a search<Icon d={I.arrow} /></button><button className="px-btn ghost lg" onClick={() => go('pricing')}>See pricing</button></div>
        <small>Free to try. No card needed.</small>
      </div>
      <div className="lp-demo" aria-label="Example of a search and its results (sample data)">
        <div className="lp-demo-brief"><small>Your customer</small><Typed text={BRIEF} /></div>
        <div className="lp-demo-list">
          {DEMO.map(([ini, name, title, fit, v, a, h], i) => (
            <div className="lp-demo-row" key={name} style={{ '--d': `${3.1 + i * 0.35}s` }}>
              <span className="px-avatar" style={{ '--h': h }}>{ini}</span>
              <span className="lp-demo-who"><b>{name}</b><span>{title}</span></span>
              <span className="px-fit"><i><em style={{ width: fit + '%', animationDelay: `${3.4 + i * 0.35}s` }} /></i>{fit}</span>
              <span className={'px-badge v-' + v.toLowerCase()}>{v === 'Verified' && <Icon d={I.check} size={11} />}{v}</span>
              <span className={'px-badge a-' + a.toLowerCase()}><i className="px-dot" />{a}</span>
            </div>))}
        </div>
        <div className="lp-demo-why" style={{ '--d': '4.4s' }}><b>Why Asha Raman</b><span>Exact match with "Head of Operations". Designation and employer confirmed on her LinkedIn profile.</span></div>
        <em className="lp-sample">Sample data</em>
      </div>
    </section>

    <section className="lp-sec">
      <h2 data-reveal>How it works</h2>
      <p className="lp-sub" data-reveal>Three steps, a few minutes, no training.</p>
      <div className="lp-steps">{STEPS.map(([t, d, ic], i) => (
        <div className="lp-step" key={t} data-reveal style={{ '--i': i }}><span className="lp-step-n">{i + 1}</span><span className="lp-ic"><Icon d={ic} /></span><h3>{t}</h3><p>{d}</p></div>))}</div>
    </section>

    <section className="lp-sec">
      <h2 data-reveal>A list you can trust</h2>
      <p className="lp-sub" data-reveal>Most tools hand you a long list and leave the checking to you. Here the checking is the product.</p>
      <div className="lp-vs">
        <div className="lp-vs-col old" data-reveal><h3>A bought list</h3><ul>{['People who left the company months ago', 'Titles matched by keyword only', 'No way to see where the data came from', 'You pay for every row, right or wrong'].map((t) => <li key={t}><span><Icon d={I.x} size={12} /></span>{t}</li>)}</ul></div>
        <div className="lp-vs-col new" data-reveal style={{ '--i': 1 }}><h3>Prospect Finder</h3><ul>{['Current employer checked during your search', 'Role and seniority understood, not just keywords', 'Source link and check date on every person', 'Only verified people use your allowance'].map((t) => <li key={t}><span><Icon d={I.check} size={12} /></span>{t}</li>)}</ul></div>
      </div>
    </section>

    <section className="lp-sec">
      <h2 data-reveal>What you get</h2>
      <div className="lp-grid">{FEATURES.map(([t, d, ic], i) => (
        <div className="lp-card" key={t} data-reveal style={{ '--i': i % 3 }}><span className="lp-ic"><Icon d={ic} /></span><h3>{t}</h3><p>{d}</p></div>))}</div>
    </section>

    <section className="lp-sec">
      <h2 data-reveal>Simple pricing</h2>
      <p className="lp-sub" data-reveal>Start free. Pay only when you need more verified people.</p>
      <PlanCards onStart={onStart} yearly={false} compact />
      <p className="lp-more" data-reveal><button className="px-link" onClick={() => go('pricing')}>Compare all plans</button></p>
    </section>

    <FinalCta onStart={onStart} />
  </>;
}

function FinalCta({ onStart }) {
  return <section className="lp-final" data-reveal><h2>Run your first search now</h2><p>Describe your customer, paste a few companies, and see checked people in minutes.</p><button className="px-btn lg" onClick={onStart}>Start a search<Icon d={I.arrow} /></button></section>;
}

// ------------------------------------------------------------------ pricing
const money = (n) => '$' + (Number.isInteger(n) ? n : n.toFixed(0));
function PlanCards({ onStart, yearly, compact }) {
  const limits = useContext(Limits);
  return (
    <div className={'lp-plans' + (compact ? ' compact' : '')}>
      {PLANS.map((p, i) => {
        const price = p.monthly == null ? null : yearly ? Math.round(p.monthly * (1 - YEARLY_DISCOUNT)) : p.monthly;
        const talk = p.monthly == null;
        return (
          <div className={'lp-plan' + (p.featured ? ' featured' : '')} key={p.id} data-reveal style={{ '--i': i }}>
            {p.featured && <span className="lp-tag">Recommended</span>}
            <h3>{p.name}</h3><p className="lp-plan-blurb">{p.blurb}</p>
            <div className="lp-price">{talk ? <b>Custom</b> : <><b key={price}>{money(price)}</b><span>{price ? (yearly ? 'per month, billed yearly' : 'per month') : 'forever'}</span></>}</div>
            {talk && CONTACT_EMAIL ? <a className="px-btn wide" href={'mailto:' + CONTACT_EMAIL}>{p.cta}</a> : <button className={'px-btn wide' + (p.featured ? ' primary' : '')} onClick={onStart}>{talk ? 'Start free' : p.cta}</button>}
            <ul>{(compact ? p.points.slice(0, 3) : p.points).map((t, k) => (k === 0 ? perMonth(limits, p.id, t) : t)).map((t) => <li key={t}><Icon d={I.check} size={14} />{t}</li>)}</ul>
          </div>);
      })}
    </div>
  );
}

function Pricing({ onStart }) {
  const limits = useContext(Limits);
  const [yearly, setYearly] = useState(true);
  const [open, setOpen] = useState(0);
  return <>
    <section className="lp-hero small">
      <div className="lp-glow" aria-hidden="true" />
      <div className="lp-hero-text center">
        <span className="lp-eyebrow">Pricing</span>
        <h1>Pay for people you can <em>use</em></h1>
        <p>Your allowance counts verified people only. People we could not confirm, or who left the company, cost you nothing.</p>
        <div className="lp-toggle" role="tablist"><button role="tab" className={!yearly ? 'on' : ''} onClick={() => setYearly(false)}>Monthly</button><button role="tab" className={yearly ? 'on' : ''} onClick={() => setYearly(true)}>Yearly<i>Save {Math.round(YEARLY_DISCOUNT * 100)}%</i></button></div>
      </div>
    </section>
    <section className="lp-sec tight"><PlanCards onStart={onStart} yearly={yearly} /></section>

    <section className="lp-sec">
      <h2 data-reveal>Compare plans</h2>
      <div className="lp-table-wrap" data-reveal><table className="lp-table"><thead><tr><th />{PLANS.map((p) => <th key={p.id} className={p.featured ? 'f' : ''}>{p.name}</th>)}</tr></thead>
        <tbody>{COMPARE.map(([f, ...vals]) => <tr key={f}><td>{f}</td>{vals.map((v, i) => { if (f === 'Verified people per month') { const l = limits && limits.find((x) => x.id === PLANS[i].id); if (l && l.verifiedPerMonth) v = l.verifiedPerMonth.toLocaleString('en-US'); } return v; }).map((v, i) => <td key={i} className={PLANS[i].featured ? 'f' : ''}>{v === true ? <span className="yes"><Icon d={I.check} size={14} /></span> : v === false ? <span className="no">–</span> : v}</td>)}</tr>)}</tbody></table></div>
    </section>

    <section className="lp-sec narrow">
      <h2 data-reveal>Questions</h2>
      <div className="lp-faq">{FAQ.map(([q, a], i) => (
        <div className={'lp-faq-i' + (open === i ? ' open' : '')} key={q} data-reveal style={{ '--i': Math.min(i, 4) }}>
          <button onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i}>{q}<Icon d={I.chev} /></button>
          <div className="lp-faq-a"><p>{a}</p></div>
        </div>))}</div>
    </section>
    <FinalCta onStart={onStart} />
  </>;
}

// Anyone can ask for their own data to be removed. The request goes to the operator.
function RemoveMe() {
  const [f, setF] = useState({ profileUrl: '', email: '', note: '' });
  const [state, setState] = useState(null); // null | 'busy' | 'done' | { error }
  async function submit(e) {
    e.preventDefault(); setState('busy');
    try { await accountApi.requestRemoval(f); setState('done'); } catch (err) { setState({ error: err.message }); }
  }
  return (
    <section className="lp-remove">
      <h1>Remove my data</h1>
      <p>Prospect Finder helps companies find business contacts. If you do not want your professional details to appear in its results, tell us here. We will delete what is stored about you and not store it again.</p>
      {state === 'done' ? <div className="ac-note ok" role="status">Your request is received. We will review it and remove your details.</div> : (
        <form onSubmit={submit}>
          <label>Your LinkedIn profile address<input type="url" required placeholder="https://www.linkedin.com/in/your-name" value={f.profileUrl} onChange={(e) => setF({ ...f, profileUrl: e.target.value })} /></label>
          <label>Your email <i>(optional, so we can confirm it is done)</i><input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
          <label>Anything we should know <i>(optional)</i><textarea rows={3} maxLength={1000} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
          {state && state.error && <div className="ac-note bad" role="alert">{state.error}</div>}
          <button className="px-btn primary lg" disabled={state === 'busy'}>Send request</button>
        </form>)}
    </section>
  );
}
