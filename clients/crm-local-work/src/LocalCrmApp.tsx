import { lazy, Suspense, useEffect, useState } from 'react';
import { ChevronRight, FlaskConical, HandHeart, ListChecks, Menu, UserRound, Users, X } from 'lucide-react';
import { Loading } from './components/Loading';
import { SiteCredit } from './components/SiteCredit';
import { LOCAL_ORG, LOCAL_USER, resetLocalCrm } from './lib/localCrm.mjs';
import type { AppPage } from './lib/permissions';
import type { UserProfile } from './types';
import './crm.css';
import './sanctuary.css';

const CrmPage = lazy(() => import('./pages/CrmPage').then(module => ({default: module.CrmPage})));
const PeoplePage = lazy(() => import('./pages/PeoplePage').then(module => ({default: module.PeoplePage})));
const profile: UserProfile = {id:LOCAL_USER,organization_id:LOCAL_ORG,display_name:'Test ministry coordinator',role:'pastor',requested_role:'pastor',role_status:'approved',active:true,created_at:'2026-12-12T00:00:00Z'};
function route() {
  const [value,person]=window.location.hash.slice(1).split('/');
  return {page: (['visitors','members'].includes(value) ? value : 'crm') as AppPage, person:person || null, workspace: value === 'follow-up' ? 'tasks' as const : 'teams' as const};
}
export default function LocalCrmApp() {
  const [current,setCurrent]=useState(route),[error,setError]=useState(''),[menuOpen,setMenuOpen]=useState(false);
  useEffect(()=>{const update=()=>{setCurrent(route());setMenuOpen(false);};const escape=(event:KeyboardEvent)=>{if(event.key==='Escape')setMenuOpen(false);};window.addEventListener('hashchange',update);window.addEventListener('keydown',escape);return()=>{window.removeEventListener('hashchange',update);window.removeEventListener('keydown',escape);};},[]);
  function reset() {
    if (!window.confirm('Reset this device’s fictional CRM data? Your test edits will be replaced with the starter records. Live church records will not be affected.')) return;
    try {resetLocalCrm();window.location.hash='crm';window.location.reload();}catch(error){setError((error as Error).message);}
  }
  const people=current.page==='members'||current.page==='visitors';
  const section=people?'People':current.workspace==='tasks'?'Follow-up':'Ministries';
  return <div className="sanctuary-app">
    {menuOpen&&<button className="sanctuary-scrim" aria-label="Close navigation" onClick={()=>setMenuOpen(false)}/>}
    <aside className={`sanctuary-sidebar ${menuOpen?'is-open':''}`} id="crm-navigation">
      <a className="sanctuary-brand" href="#crm" aria-label="CI Church CRM home"><span className="sanctuary-brand-mark"><HandHeart size={25}/></span><span><strong>CI Church CRM</strong><small>Central Islip SDA</small></span></a>
      <button className="sanctuary-nav-close" aria-label="Close menu" onClick={()=>setMenuOpen(false)}><X size={21}/></button>
      <nav aria-label="CRM navigation">
        <a href="#crm" aria-current={!people&&current.workspace==='teams'?'page':undefined}><Users size={22}/>Ministries</a>
        <a href="#members" aria-current={people?'page':undefined}><UserRound size={22}/>People</a>
        <a href="#follow-up" aria-current={!people&&current.workspace==='tasks'?'page':undefined}><ListChecks size={22}/>Follow-up</a>
      </nav>
      <div className="sanctuary-profile"><strong>Test coordinator</strong><span>Central Islip SDA</span><small>Fictional records · This device only</small></div>
    </aside>
    <section className="sanctuary-main">
      <header className="sanctuary-topbar">
        <button className="sanctuary-mobile-menu" aria-label="Open menu" aria-expanded={menuOpen} aria-controls="crm-navigation" onClick={()=>setMenuOpen(true)}><Menu size={22}/></button>
        <div className="sanctuary-breadcrumb"><span>Workspace</span><ChevronRight size={15}/><strong>{section}</strong></div>
        <section className="sanctuary-test-tools" aria-label="Local test data">
          <details><summary><FlaskConical size={16}/>Local test data</summary><p>No login needed. Fictional records are saved in this browser or Windows app only. Changes do not sync to live ChurchCareHub. Use test information only.</p></details>
          <button className="sanctuary-reset" onClick={reset}>Reset test data</button>
        </section>
      </header>
      <main className="sanctuary-content">
      {error&&<p role="alert" className="crm-error">{error}</p>}
      <Suspense fallback={<Loading />}>
        {current.page==='crm'&&<CrmPage profile={profile} workspace={current.workspace}/>}
        {people&&<div className="sanctuary-people-heading"><h1>People</h1><p>Keep each person’s care and next step together.</p><nav aria-label="People directories"><a href="#members" aria-current={current.page==='members'?'page':undefined}>Members</a><a href="#visitors" aria-current={current.page==='visitors'?'page':undefined}>Visitors</a></nav></div>}
        {current.page==='visitors'&&<PeoplePage type="visitor" userId={LOCAL_USER} role="pastor" initialPersonId={current.person}/>}
        {current.page==='members'&&<PeoplePage type="member" userId={LOCAL_USER} role="pastor" initialPersonId={current.person}/>}
      </Suspense>
      </main>
      <SiteCredit />
    </section>
  </div>;
}
