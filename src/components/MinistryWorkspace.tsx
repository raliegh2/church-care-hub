import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowUpRight, CalendarDays, Check, Heart, Monitor, MoreHorizontal, PencilLine, Plus, RefreshCw, Search, UserRoundPlus, Users } from 'lucide-react';
import { backend, organizationId } from '../lib/backend';
import { crmRequest } from '../lib/crm';
import type { Member, UserProfile } from '../types';
import { isLocalCrm } from '../lib/crmMode';

interface Team {id:string;name:string;purpose:string;meeting_schedule:string;active:boolean|number;version:number;volunteer_count?:number}
interface Volunteer {id:string;member_id:string;member_name:string;responsibility:string;availability:string;active:boolean|number;version:number}
interface TeamEvent {id:string;detail:string;actor_name:string;created_at:string}
export function MinistryWorkspace({profile}:{profile:UserProfile}) {
  const [teams,setTeams]=useState<Team[]>([]),[selected,setSelected]=useState<Team|null>(null),[creating,setCreating]=useState(false);
  const [query,setQuery]=useState(''),[search,setSearch]=useState(''),[archived,setArchived]=useState(false),[offset,setOffset]=useState(0),[more,setMore]=useState(false);
  const [loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState(''),[refresh,setRefresh]=useState(0);
  useEffect(()=>{const timer=setTimeout(()=>{setSearch(query);setOffset(0);},250);return()=>clearTimeout(timer);},[query]);
  useEffect(()=>{
    const c=new AbortController();setLoading(true);setError('');
    crmRequest<{teams:Team[];hasMore:boolean}>('teams?'+new URLSearchParams({q:search,archived:archived?'1':'0',offset:String(offset)}),'GET',undefined,c.signal)
      .then(data=>{setTeams(data.teams);setMore(data.hasMore);setSelected(current=>data.teams.find(t=>t.id===current?.id)||(current?data.teams[0]:data.teams.find(t=>t.name.toLowerCase()==='welcome ministry')||data.teams[0])||null);})
      .catch(e=>{if(!c.signal.aborted)setError(e.message);}).finally(()=>{if(!c.signal.aborted)setLoading(false);});
    return()=>c.abort();
  },[search,archived,offset,refresh]);
  function saved(team:Team){setSelected(team);setCreating(false);setNotice(isLocalCrm ? 'Test ministry saved on this device.' : 'Ministry saved to the shared church workspace.');setRefresh(n=>n+1);}
  return <>
    <div className="crm-toolbar sanctuary-ministry-toolbar"><label className="crm-search"><Search size={18}/><span className="sr-only">Search ministries</span><input placeholder="Search ministries…" value={query} onChange={e=>setQuery(e.target.value)}/></label>
      <a className="sanctuary-carehub-link" href={isLocalCrm?'/#dashboard':'#dashboard'}><ArrowUpRight size={18}/>Open ChurchCareHub</a>
    </div>
    {notice&&<p className="crm-notice" role="status">{notice}</p>}{error&&<p className="crm-error" role="alert">{error} <button onClick={()=>setRefresh(n=>n+1)}>Retry</button></p>}
    <div className="crm-register sanctuary-ministry-register" aria-busy={loading}>
      <section className="crm-directory"><div className="sanctuary-directory-tools"><label><span className="sr-only">Ministry status</span><select aria-label="Ministry status" value={archived?'archived':'active'} onChange={e=>{setArchived(e.target.value==='archived');setOffset(0);}}><option value="active">Active ministries</option><option value="archived">Archived ministries</option></select></label><button onClick={()=>setRefresh(n=>n+1)} aria-label="Refresh ministries" title="Refresh ministries"><RefreshCw size={16}/></button><button onClick={()=>{setCreating(true);setSelected(null);setNotice('');}} aria-label="New ministry" title="New ministry"><Plus size={18}/></button></div>
        {loading?<p className="crm-empty">Loading ministries…</p>:teams.length?teams.map(t=><button key={t.id} className="crm-task-row sanctuary-ministry-row" aria-pressed={!creating&&selected?.id===t.id} onClick={()=>{setSelected(t);setCreating(false);setNotice('');}}>{/media|sound/i.test(t.name)?<Monitor size={23}/>: /community|prayer/i.test(t.name)?<Heart size={23}/>:<Users size={23}/>}<span><strong>{t.name}</strong><span>{t.purpose||'Purpose not yet recorded'}</span></span></button>):<div className="crm-empty"><h4>{archived?'No archived ministries.':'Start with a ministry.'}</h4><p>{archived?'Archived teams keep their roster and history.':'Create a team, then add volunteers from the people directory.'}</p></div>}
        {(offset>0||more)&&<div className="crm-pagination"><button className="secondary" disabled={!offset||loading} onClick={()=>setOffset(n=>Math.max(0,n-50))}>Previous</button><span>Page {offset/50+1}</span><button className="secondary" disabled={!more||loading} onClick={()=>setOffset(n=>n+50)}>Next</button></div>}
      </section>
      <section className="crm-detail">{creating?<TeamForm onSaved={saved} onClose={()=>setCreating(false)}/>:selected?<TeamDetail key={selected.id+':'+selected.version} initialTeam={selected} profile={profile} onSaved={saved} onRosterChanged={()=>setRefresh(n=>n+1)}/>:<div className="crm-empty"><Users size={30}/><h3>A place for every person to serve.</h3><p>Select a ministry to manage its volunteers, responsibilities and availability.</p><a className="crm-record-link" href="#members">Open shared member directory <ArrowUpRight size={16}/></a><p>Ministry rosters are available to approved pastors and administrators.</p></div>}</section>
    </div>
  </>;
}
function TeamForm({team,onSaved,onClose}:{team?:Team;onSaved:(team:Team)=>void;onClose:()=>void}) {
  const [name,setName]=useState(team?.name||''),[purpose,setPurpose]=useState(team?.purpose||''),[schedule,setSchedule]=useState(team?.meeting_schedule||'');
  const [active,setActive]=useState(team?Boolean(team.active):true),[saving,setSaving]=useState(false),[error,setError]=useState('');
  const id=useRef(crypto.randomUUID());
  async function submit(e:FormEvent){e.preventDefault();if(saving)return;setSaving(true);setError('');try{const result=await crmRequest<Team>(team?'teams/'+team.id:'teams',team?'PATCH':'POST',{name,purpose,meeting_schedule:schedule,...(team?{version:team.version,active}:{id:id.current})});onSaved(result);}catch(e){setError((e as Error).message);}finally{setSaving(false);}}
  return <><div className="crm-section-heading"><h3>{team?'Edit ministry':'New ministry'}</h3><button className="secondary" onClick={onClose}>Cancel</button></div><form className="crm-form" onSubmit={submit}>
    <label>Ministry name<input required minLength={2} maxLength={100} value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Welcome ministry"/></label>
    <label>Purpose<textarea maxLength={500} value={purpose} onChange={e=>setPurpose(e.target.value)} placeholder="How this ministry serves the church"/></label>
    <label>Meeting or service schedule<input maxLength={160} value={schedule} onChange={e=>setSchedule(e.target.value)} placeholder="e.g. Sabbath, 9:00 AM · Welcome desk"/></label>
    {team&&<label className="crm-check"><input type="checkbox" checked={active} onChange={e=>setActive(e.target.checked)}/>Active ministry</label>}
    {team&&<p>Archiving preserves the volunteer roster and activity history.</p>}
    {error&&<p className="crm-error" role="alert">{error}</p>}<button className="primary" disabled={saving}><Check size={17}/>{saving?'Saving…':'Save ministry'}</button>
  </form></>;
}
function TeamDetail({initialTeam,onSaved,onRosterChanged}:{initialTeam:Team;profile:UserProfile;onSaved:(team:Team)=>void;onRosterChanged:()=>void}) {
  const [editing,setEditing]=useState(false),[adding,setAdding]=useState(false),[selected,setSelected]=useState<Volunteer|null>(null);
  const [volunteers,setVolunteers]=useState<Volunteer[]>([]),[events,setEvents]=useState<TeamEvent[]>([]),[offset,setOffset]=useState(0),[historyOffset,setHistoryOffset]=useState(0),[more,setMore]=useState(false),[moreHistory,setMoreHistory]=useState(false);
  const [refresh,setRefresh]=useState(0),[loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const team=initialTeam;
  useEffect(()=>{
    const c=new AbortController();setLoading(true);setError('');
    Promise.all([crmRequest<{volunteers:Volunteer[];hasMore:boolean}>(`teams/${team.id}/roster?offset=${offset}`,'GET',undefined,c.signal),crmRequest<{events:TeamEvent[];hasMore:boolean}>(`teams/${team.id}/history?offset=${historyOffset}`,'GET',undefined,c.signal)])
      .then(([roster,history])=>{setVolunteers(roster.volunteers);setMore(roster.hasMore);setEvents(history.events);setMoreHistory(history.hasMore);})
      .catch(e=>{if(!c.signal.aborted)setError(e.message);}).finally(()=>{if(!c.signal.aborted)setLoading(false);});return()=>c.abort();
  },[team.id,offset,historyOffset,refresh]);
  function rosterSaved(){setAdding(false);setSelected(null);setNotice('Volunteer roster saved.');setRefresh(n=>n+1);onRosterChanged();}
  if(editing)return <TeamForm team={team} onSaved={onSaved} onClose={()=>setEditing(false)}/>;
  return <>
    <div className="crm-section-heading sanctuary-team-heading"><div><h2>{team.name}</h2>{!team.active&&<p>Archived ministry</p>}</div><button className="sanctuary-text-action" onClick={()=>setEditing(true)}><PencilLine size={16}/>Edit ministry</button></div>
    <div className="crm-team-context"><p>{team.purpose||'No ministry purpose recorded.'}</p><p className="sanctuary-team-schedule"><CalendarDays size={18}/>{team.meeting_schedule||'Schedule not yet recorded'}</p></div>
    {notice&&<p className="crm-notice" role="status">{notice}</p>}{error&&<p className="crm-error" role="alert">{error} <button onClick={()=>setRefresh(n=>n+1)}>Retry</button></p>}
    <div className="crm-section-heading sanctuary-roster-heading"><h3>Volunteer roster</h3><button className="primary" disabled={!team.active} onClick={()=>{setAdding(true);setSelected(null);setNotice('');}}><Plus size={18}/>Add volunteer</button></div>
    {(adding||selected)&&<VolunteerForm key={selected?.id||'new'} team={team} volunteer={selected} onSaved={rosterSaved} onClose={()=>{setAdding(false);setSelected(null);}}/>}
    <div className="sanctuary-roster-wrap" aria-busy={loading}>{loading?<p className="crm-empty">Loading roster…</p>:volunteers.length?<table className="sanctuary-roster"><caption className="sr-only">{team.name} volunteer roster</caption><thead><tr><th scope="col">Volunteer</th><th scope="col">Responsibility</th><th scope="col">Availability</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead><tbody>{volunteers.map((v,index)=><tr key={v.id}><td><a className="sanctuary-person" href={`#members/${v.member_id}`}><span className={`sanctuary-initials tone-${index%2}`} aria-hidden="true">{v.member_name.split(/\s+/).filter(Boolean).map(n=>n[0]).slice(0,2).join('')}</span><strong>{v.member_name}</strong></a></td><td data-label="Responsibility">{v.responsibility}</td><td data-label="Availability">{v.availability||'Not recorded'}</td><td data-label="Status"><span className={`sanctuary-status ${v.active?'active':'paused'}`}>{v.active?'Active':'Paused'}</span></td><td><button className="sanctuary-row-action" aria-label={`Edit volunteer ${v.member_name}`} title="Edit volunteer" disabled={!team.active} onClick={()=>{setSelected(v);setAdding(false);}}><MoreHorizontal size={20}/></button></td></tr>)}</tbody></table>:<p className="crm-empty">No volunteers yet. Add someone from the people directory.</p>}</div>
    {(offset>0||more)&&<div className="crm-pagination"><button disabled={!offset||loading} onClick={()=>setOffset(n=>Math.max(0,n-50))}>Previous volunteers</button><button disabled={!more||loading} onClick={()=>setOffset(n=>n+50)}>More volunteers</button></div>}
    <section className="crm-history sanctuary-activity"><h3>Recent activity</h3>{events.length?events.map(e=><article key={e.id}><UserRoundPlus size={18}/><div><strong>{e.detail}</strong><p>{e.actor_name} · <time dateTime={e.created_at}>{new Date(e.created_at).toLocaleString()}</time></p></div></article>):<p className="sanctuary-muted">Ministry and volunteer changes will appear here.</p>}{(historyOffset>0||moreHistory)&&<div className="crm-pagination"><button disabled={!historyOffset||loading} onClick={()=>setHistoryOffset(n=>Math.max(0,n-50))}>Previous activity</button><button disabled={!moreHistory||loading} onClick={()=>setHistoryOffset(n=>n+50)}>More activity</button></div>}</section>
  </>;
}
function VolunteerForm({team,volunteer,onSaved,onClose}:{team:Team;volunteer:Volunteer|null;onSaved:()=>void;onClose:()=>void}) {
  const [member,setMember]=useState(volunteer?.member_id||''),[members,setMembers]=useState<Member[]>([]),[query,setQuery]=useState(''),[page,setPage]=useState(0),[more,setMore]=useState(false),[finding,setFinding]=useState(false);
  const [responsibility,setResponsibility]=useState(volunteer?.responsibility||'Volunteer'),[availability,setAvailability]=useState(volunteer?.availability||''),[active,setActive]=useState(volunteer?Boolean(volunteer.active):true);
  const [saving,setSaving]=useState(false),[error,setError]=useState('');const id=useRef(crypto.randomUUID());
  useEffect(()=>{
    if(volunteer)return;let current=true;setFinding(true);
    const timer=setTimeout(async()=>{let builder=backend.from('members').select('*').eq('organization_id',organizationId).eq('active',true);const safe=query.replace(/[^\p{L}\p{N}\s._-]/gu,'').trim().slice(0,100);if(safe)builder=builder.or(`first_name.ilike.%${safe}%,last_name.ilike.%${safe}%`);const result=await builder.order('last_name').order('id').range(page*50,page*50+50);if(!current)return;setFinding(false);if(result.error){setError(result.error.message);return;}setMembers((result.data||[]).slice(0,50) as Member[]);setMore((result.data||[]).length>50);},200);
    return()=>{current=false;clearTimeout(timer);};
  },[query,page,volunteer]);
  async function submit(e:FormEvent){e.preventDefault();if(saving)return;setSaving(true);setError('');try{await crmRequest(`teams/${team.id}/roster${volunteer?'/'+volunteer.id:''}`,volunteer?'PATCH':'POST',{responsibility,availability,...(volunteer?{active,version:volunteer.version}:{id:id.current,member_id:member})});onSaved();}catch(e){setError((e as Error).message);}finally{setSaving(false);}}
  return <form className="crm-form crm-volunteer-form" onSubmit={submit}><div className="crm-section-heading"><h4>{volunteer?'Edit '+volunteer.member_name:'Add a volunteer'}</h4><button type="button" className="secondary" onClick={onClose}>Cancel</button></div>
    {!volunteer&&<><label>Find a member<input placeholder="Search by name" value={query} onChange={e=>{setQuery(e.target.value);setPage(0);setMember('');}}/></label><label>Member<select aria-label="Member" required value={member} disabled={finding} onChange={e=>setMember(e.target.value)}><option value="">{finding?'Loading members…':'Choose a member'}</option>{members.map(m=><option key={m.id} value={m.id}>{m.first_name} {m.last_name}</option>)}</select></label><div className="crm-pagination"><button type="button" disabled={!page||finding} onClick={()=>{setPage(n=>n-1);setMember('');}}>Previous members</button><button type="button" disabled={!more||finding} onClick={()=>{setPage(n=>n+1);setMember('');}}>More members</button></div></>}
    <label>Responsibility<input minLength={2} maxLength={100} required value={responsibility} onChange={e=>setResponsibility(e.target.value)} placeholder="e.g. Team leader, greeter, sound operator"/></label>
    <label>Availability<input maxLength={160} value={availability} onChange={e=>setAvailability(e.target.value)} placeholder="e.g. First and third Sabbath; mornings"/></label>
    {volunteer&&<label className="crm-check"><input type="checkbox" checked={active} onChange={e=>setActive(e.target.checked)}/>Active volunteer</label>}
    {error&&<p className="crm-error" role="alert">{error}</p>}<button className="primary" disabled={saving||!member||finding}><Check size={17}/>{saving?'Saving…':'Save volunteer'}</button>
  </form>;
}
