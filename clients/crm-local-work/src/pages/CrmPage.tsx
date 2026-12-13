import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowUpRight, Check, ListChecks, Plus, RefreshCw, Search, Users } from 'lucide-react';
import { backend, organizationId } from '../lib/backend';
import { crmRequest, type CrmEvent, type CrmStaff, type CrmTask } from '../lib/crm';
import type { Member, UserProfile, Visitor } from '../types';
import { MinistryWorkspace } from '../components/MinistryWorkspace';
import '../crm.css';
import { isLocalCrm } from '../lib/crmMode';

const statusName = (value: string) => ({open:'Open',in_progress:'In progress',completed:'Completed',cancelled:'Cancelled'}[value] || value);
const today = () => new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const dateLabel = (value: string) => new Date(value+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});
interface PersonOption {id: string; name: string; contact: string; consent: boolean}
export function CrmPage({profile,workspace}: {profile: UserProfile;workspace?:'teams'|'tasks'}) {
  const pastoral = profile.role !== 'usher';
  const [tab,setTab] = useState<'teams'|'tasks'>(pastoral?'teams':'tasks');
  const activeTab=workspace||tab;
  return <div className="crm-workspace">
    {isLocalCrm?<div className="sanctuary-page-heading"><h1>{activeTab==='teams'?'Ministry teams':'Follow-up'}</h1><p>{activeTab==='teams'?'Organize ministry teams, volunteers, and service details for Central Islip SDA.':'Make the next care action clear for every person.'}</p></div>:<div className="crm-intro"><div><h2>People serving people.</h2><p>One church directory. Shared ministry and care.</p></div><a className="secondary" href="#dashboard">ChurchCareHub <ArrowUpRight size={16}/></a></div>}
    {!isLocalCrm&&<nav className="crm-tabs" aria-label="CRM workspaces">
      {pastoral && <button aria-current={tab==='teams'?'page':undefined} onClick={()=>setTab('teams')}><Users size={17}/>Ministry teams & volunteers</button>}
      <button aria-current={tab==='tasks'?'page':undefined} onClick={()=>setTab('tasks')}><ListChecks size={17}/>Follow-up</button>
    </nav>}
    {activeTab==='teams'?<MinistryWorkspace profile={profile}/>:<FollowUpWorkspace profile={profile}/>}
  </div>;
}
function FollowUpWorkspace({profile}: {profile: UserProfile}) {
  const [tasks,setTasks]=useState<CrmTask[]>([]),[staff,setStaff]=useState<CrmStaff[]>([]);
  const [selected,setSelected]=useState<CrmTask|null>(null),[creating,setCreating]=useState(false);
  const [filter,setFilter]=useState('active'),[mine,setMine]=useState(false),[query,setQuery]=useState(''),[search,setSearch]=useState('');
  const [offset,setOffset]=useState(0),[hasMore,setHasMore]=useState(false),[refresh,setRefresh]=useState(0);
  const [loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState('');
  useEffect(()=>{const timer=setTimeout(()=>{setSearch(query);setOffset(0);},250);return()=>clearTimeout(timer);},[query]);
  useEffect(()=>{
    const controller=new AbortController();setLoading(true);setError('');
    const params=new URLSearchParams({status:filter,mine:mine?'1':'0',q:search,offset:String(offset)});
    Promise.all([crmRequest<{tasks:CrmTask[];hasMore:boolean}>('tasks?'+params,'GET',undefined,controller.signal),crmRequest<CrmStaff[]>('staff','GET',undefined,controller.signal)])
      .then(([data,workers])=>{setTasks(data.tasks);setHasMore(data.hasMore);setStaff(workers);setSelected(current=>current?data.tasks.find(t=>t.id===current.id)||null:null);})
      .catch(e=>{if(!controller.signal.aborted)setError(e.message);})
      .finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return()=>controller.abort();
  },[filter,mine,search,offset,refresh]);
  const saved=(task:CrmTask)=>{setSelected(task);setCreating(false);setNotice(isLocalCrm ? 'Test follow-up saved on this device.' : 'Follow-up saved to the shared church workspace.');setRefresh(n=>n+1);};
  return <>
    <div className="crm-toolbar"><label className="crm-search"><Search size={18}/><span className="sr-only">Search follow-up</span><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search people or follow-up"/></label>
      <label><span className="sr-only">Task status</span><select aria-label="Task status" value={filter} onChange={e=>{setFilter(e.target.value);setOffset(0);}}>{['active','all','open','in_progress','completed','cancelled'].map(s=><option key={s} value={s}>{s==='active'?'Active follow-up':s==='all'?'All statuses':statusName(s)}</option>)}</select></label>
      <label className="crm-check"><input type="checkbox" checked={mine} onChange={e=>{setMine(e.target.checked);setOffset(0);}}/>Assigned to me</label>
      <button className="secondary" aria-label="Refresh follow-up" onClick={()=>setRefresh(n=>n+1)}><RefreshCw size={17}/></button>
      <button className="primary" onClick={()=>{setCreating(true);setSelected(null);setNotice('');}}><Plus size={17}/>New follow-up</button>
    </div>
    {notice&&<p role="status" className="crm-notice">{notice}</p>}
    {error&&<p role="alert" className="crm-error">{error} <button onClick={()=>setRefresh(n=>n+1)}>Retry</button></p>}
    <div className="crm-register" aria-busy={loading}>
      <section className="crm-directory"><div className="crm-section-heading"><h3>Follow-up queue</h3><span>{loading?'Loading…':`${tasks.length}${hasMore?'+':''} on this page`}</span></div>
        {loading?<p className="crm-empty">Loading the shared follow-up queue…</p>:tasks.length?tasks.map(task=><button className="crm-task-row" key={task.id} aria-pressed={selected?.id===task.id&&!creating} onClick={()=>{setSelected(task);setCreating(false);setNotice('');}}>
          <span><strong>{task.title}</strong><span>{task.person_name} · {task.person_type}</span><small>{task.assigned_name}</small></span>
          <span className="crm-row-meta"><span className={task.due_date<today()&&!['completed','cancelled'].includes(task.status)?'crm-overdue':''}>{dateLabel(task.due_date)}</span><small>{statusName(task.status)}{task.priority==='high'?' · High priority':''}</small></span>
        </button>):<div className="crm-empty"><h4>No follow-up matches this view.</h4><p>Create a follow-up for a visitor or member, or adjust the filters.</p></div>}
        <div className="crm-pagination"><button className="secondary" disabled={!offset||loading} onClick={()=>setOffset(n=>Math.max(0,n-50))}>Previous</button><span>Page {offset/50+1}</span><button className="secondary" disabled={!hasMore||loading} onClick={()=>setOffset(n=>n+50)}>Next</button></div>
      </section>
      <section className="crm-detail">{creating||selected?<TaskEditor key={creating?'new':selected!.id+':'+selected!.version} task={creating?null:selected} staff={staff} profile={profile} onSaved={saved} onClose={()=>{setCreating(false);setSelected(null);}}/>:<div className="crm-empty"><ListChecks size={28}/><h3>Make the next care action clear.</h3><p>Select a follow-up to view its assignment and history, or create one from a shared person record.</p><p>Ushers see their visitor follow-up. Pastors and administrators coordinate across the church.</p></div>}</section>
    </div>
  </>;
}
function TaskEditor({task,staff,profile,onSaved,onClose}: {task:CrmTask|null;staff:CrmStaff[];profile:UserProfile;onSaved:(task:CrmTask)=>void;onClose:()=>void}) {
  const [title,setTitle]=useState(task?.title||''),[due,setDue]=useState(task?.due_date||today()),[priority,setPriority]=useState(task?.priority||'normal');
  const [status,setStatus]=useState(task?.status||'open'),[assigned,setAssigned]=useState(task?.assigned_to||profile.id);
  const [personType,setPersonType]=useState<'visitor'|'member'>(task?.person_type||'visitor'),[person,setPerson]=useState(task?.visitor_id||task?.member_id||'');
  const [people,setPeople]=useState<PersonOption[]>([]),[query,setQuery]=useState(''),[personPage,setPersonPage]=useState(0),[morePeople,setMorePeople]=useState(false),[finding,setFinding]=useState(false);
  const [saving,setSaving]=useState(false),[error,setError]=useState('');
  const requestId=useRef(crypto.randomUUID());
  useEffect(()=>{
    if(task)return;let active=true;setFinding(true);
    const timer=setTimeout(async()=>{
      let builder=backend.from(personType==='visitor'?'visitors':'members').select('*').eq('organization_id',organizationId).eq('active',true);
      const safe=query.replace(/[^\p{L}\p{N}\s@._-]/gu,'').trim().slice(0,100);
      if(safe)builder=personType==='visitor'?builder.ilike('full_name','%'+safe+'%'):builder.or(`first_name.ilike.%${safe}%,last_name.ilike.%${safe}%`);
      const result=await builder.order(personType==='visitor'?'full_name':'last_name').order('id').range(personPage*50,personPage*50+50);
      if(!active)return;
      setFinding(false);
      if(result.error){setError(result.error.message);return;}
      setMorePeople((result.data||[]).length>50);
      setPeople((result.data||[]).slice(0,50).map(p=>personType==='visitor'?{id:p.id,name:(p as Visitor).full_name,contact:(p as Visitor).optional_contact||'No contact recorded',consent:(p as Visitor).contact_consent}:{id:p.id,name:(p as Member).first_name+' '+(p as Member).last_name,contact:(p as Member).email||(p as Member).phone||'No contact recorded',consent:true}));
    },200);
    return()=>{active=false;clearTimeout(timer);};
  },[personType,query,personPage,task]);
  async function save(event:FormEvent){
    event.preventDefault();if(saving)return;setSaving(true);setError('');
    try{
      const input={title,due_date:due,priority,status,assigned_to:assigned};
      const next=await crmRequest<CrmTask>(task?'tasks/'+task.id:'tasks',task?'PATCH':'POST',task?{...input,version:task.version}:{...input,id:requestId.current,visitor_id:personType==='visitor'?person:null,member_id:personType==='member'?person:null});
      onSaved(next);
    }catch(e){setError((e as Error).message);}finally{setSaving(false);}
  }
  const personOption=people.find(p=>p.id===person);
  return <>
    <div className="crm-section-heading"><div><h3>{task?'Follow-up details':'New follow-up'}</h3>{task&&<p>{task.person_name}</p>}</div><button className="secondary" onClick={onClose}>Close</button></div>
    {task&&<a className="crm-record-link" href={`#${task.person_type==='visitor'?'visitors':'members'}/${task.visitor_id||task.member_id}`}>Open ChurchCareHub care record <ArrowUpRight size={16}/></a>}
    <form className="crm-form" onSubmit={save}>
      {!task&&<fieldset><legend>Shared person record</legend><div className="crm-form-pair"><label>Directory<select aria-label="Directory" value={personType} onChange={e=>{setPersonType(e.target.value as 'visitor'|'member');setPerson('');setPeople([]);setPersonPage(0);setQuery('');}}><option value="visitor">Visitors</option>{profile.role!=='usher'&&<option value="member">Members</option>}</select></label><label>Find a person<input value={query} onChange={e=>{setQuery(e.target.value);setPersonPage(0);setPerson('');}} placeholder="Search by name"/></label></div>
        <label>Person<select aria-label="Person" required value={person} disabled={finding} onChange={e=>setPerson(e.target.value)}><option value="">{finding?'Loading people…':'Choose a person'}</option>{people.map(p=><option value={p.id} key={p.id}>{p.name}</option>)}</select></label>
        <div className="crm-pagination"><button type="button" disabled={!personPage||finding} onClick={()=>{setPersonPage(p=>p-1);setPerson('');}}>Previous people</button><button type="button" disabled={!morePeople||finding} onClick={()=>{setPersonPage(p=>p+1);setPerson('');}}>More people</button></div>
        {personOption&&<p>{personOption.contact}{!personOption.consent&&' · Contact consent has not been given. Respect their contact preference.'}</p>}
      </fieldset>}
      <label>Next care action<input required minLength={2} maxLength={160} value={title} onChange={e=>setTitle(e.target.value)} placeholder="e.g. Arrange a welcome conversation"/></label>
      <div className="crm-form-pair"><label>Due date<input type="date" required value={due} onChange={e=>setDue(e.target.value)}/></label><label>Priority<select aria-label="Priority" value={priority} onChange={e=>setPriority(e.target.value as CrmTask['priority'])}><option value="normal">Normal</option><option value="high">High</option></select></label></div>
      <label>Assigned worker<select aria-label="Assigned worker" value={assigned} required onChange={e=>setAssigned(e.target.value)}>{staff.filter(p=>personType!=='member'||p.role!=='usher').map(p=><option key={p.id} value={p.id}>{p.display_name} · {p.role}</option>)}</select></label>
      <label>Status<select aria-label="Status" value={status} onChange={e=>setStatus(e.target.value as CrmTask['status'])}>{['open','in_progress','completed','cancelled'].map(s=><option key={s} value={s}>{statusName(s)}</option>)}</select></label>
      {error&&<p role="alert" className="crm-error">{error}</p>}
      <div className="crm-form-actions"><button className="primary" disabled={saving||!task&&(!person||finding)||!staff.length}><Check size={17}/>{saving?'Saving…':task?'Save follow-up':'Create follow-up'}</button></div>
    </form>
    {task&&<TaskHistory task={task}/>}
  </>;
}
function TaskHistory({task}:{task:CrmTask}) {
  const [events,setEvents]=useState<CrmEvent[]>([]),[error,setError]=useState(''),[offset,setOffset]=useState(0),[hasMore,setHasMore]=useState(false);
  useEffect(()=>{const c=new AbortController();crmRequest<{events:CrmEvent[];hasMore:boolean}>(`tasks/${task.id}/history?offset=${offset}`,'GET',undefined,c.signal).then(data=>{setEvents(data.events);setHasMore(data.hasMore);}).catch(e=>{if(!c.signal.aborted)setError(e.message);});return()=>c.abort();},[task.id,task.version,offset]);
  return <section className="crm-history"><h3>Assignment history</h3>{error&&<p role="alert">{error}</p>}{events.map(e=>{let detail:{status?:string;due_date?:string;title?:string}={};try{detail=JSON.parse(e.detail);}catch{/* Older events remain readable. */}return <article key={e.id}><strong>{e.actor_name} {e.action} this follow-up</strong><p>{detail.title} · {statusName(detail.status||'')} {detail.due_date&&'· Due '+dateLabel(detail.due_date)}</p><time dateTime={e.created_at}>{new Date(e.created_at).toLocaleString()}</time></article>;})}<div className="crm-pagination"><button disabled={!offset} onClick={()=>setOffset(n=>Math.max(0,n-50))}>Previous history</button><button disabled={!hasMore} onClick={()=>setOffset(n=>n+50)}>More history</button></div></section>;
}
