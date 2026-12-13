// Device-local fictional CRM. This module never sends a network request.
export const LOCAL_CRM_KEY = 'ci-church-crm-local-test-v1';
export const LOCAL_ORG = 'local-test-church';
export const LOCAL_USER = 'local-test-worker';
export function isLocalCrmPath(pathname) { return pathname.replace(/\/$/, '') === '/crm'; }
const now = () => new Date().toISOString();
const id = () => crypto.randomUUID();
const copy = value => structuredClone(value);
const fail = message => { throw new Error(message); };
export function seedLocalCrm() {
  const created_at=now(),today=created_at.slice(0,10);
  const person = {organization_id:LOCAL_ORG,active:true,created_by:LOCAL_USER,created_at};
  return {version:1,
    staff:[{id:LOCAL_USER,display_name:'Test ministry coordinator',role:'pastor'},{id:'local-test-usher',display_name:'Test welcome worker',role:'usher'}],
    members:[
      {...person,id:'test-member-ava',first_name:'Ava',last_name:'Example',email:'ava@example.test',ministry:'Welcome ministry',membership_status:'active'},
      {...person,id:'test-member-noah',first_name:'Noah',last_name:'Sample',email:'noah@example.test',ministry:'Media & sound',membership_status:'active'},
      {...person,id:'test-member-mia',first_name:'Mia',last_name:'Fictional',email:'mia@example.test',ministry:'Community service',membership_status:'active'}],
    visitors:[{...person,id:'test-visitor-eli',full_name:'Eli Example',optional_contact:'eli@example.test',first_visit_date:today,contact_consent:true}],
    care_notes:[],visit_records:[],
    teams:[{id:'test-team-welcome',name:'Welcome ministry',purpose:'Fictional test ministry for welcoming visitors.',meeting_schedule:'Sabbath · 9:00 AM · Welcome desk',active:1,version:1,created_at,updated_at:created_at},
      {id:'test-team-media',name:'Media & sound',purpose:'Fictional test ministry for worship media.',meeting_schedule:'Sabbath · 8:30 AM · Sanctuary',active:1,version:1,created_at,updated_at:created_at}],
    volunteers:[{id:'test-volunteer-ava',team_id:'test-team-welcome',member_id:'test-member-ava',responsibility:'Welcome team leader',availability:'First and third Sabbath',active:1,version:1,created_at,updated_at:created_at}],
    tasks:[{id:'test-task-welcome',visitor_id:'test-visitor-eli',member_id:null,title:'Arrange a test welcome conversation',due_date:today,priority:'normal',status:'open',assigned_to:LOCAL_USER,version:1,created_at,updated_at:created_at}],
    events:[],teamEvents:[]};
}
function storage() { try { return globalThis.localStorage || fail('Local storage is unavailable. Enable browser storage to use test data.'); } catch { return fail('Local storage is unavailable. Enable browser storage to use test data.'); } }
function save(data) { try { storage().setItem(LOCAL_CRM_KEY,JSON.stringify(data)); } catch { fail('Test data could not be saved on this device. Check browser storage space and permissions.'); } }
function load() {
  const raw=storage().getItem(LOCAL_CRM_KEY);
  if(!raw) {const data=seedLocalCrm();save(data);return data;}
  let data;try{data=JSON.parse(raw);}catch{fail('Local test data could not be loaded. Use Reset test data to start again.');}
  if(data?.version!==1||!['staff','members','visitors','teams','volunteers','tasks','events','teamEvents','care_notes','visit_records'].every(key=>Array.isArray(data[key])))fail('Local test data is incompatible. Use Reset test data to start again.');
  return data;
}
export function resetLocalCrm() {save(seedLocalCrm());}
function text(value,min,max,label) {if(typeof value!=='string'||value.trim().length<min||value.trim().length>max)fail(`${label} must contain ${min} to ${max} characters.`);return value.trim();}
function version(row,input) {if(input.version!==row.version)fail('This test record changed. Refresh and reopen it before saving.');}
function page(rows,params,key) {const offset=Number(params.get('offset')||0);if(!Number.isSafeInteger(offset)||offset<0)fail('Invalid test-data page.');return {[key]:rows.slice(offset,offset+50),hasMore:rows.length>offset+50};}
function taskView(data,row) {const p=data.members.find(p=>p.id===row.member_id)||data.visitors.find(p=>p.id===row.visitor_id);return {...row,person_name:p?.full_name||[p?.first_name,p?.last_name].join(' '),person_type:row.member_id?'member':'visitor',assigned_name:data.staff.find(s=>s.id===row.assigned_to)?.display_name||'Test worker'};}
function event(data,team_id,detail) {data.teamEvents.push({id:id(),team_id,detail,actor_name:'Test ministry coordinator',created_at:now()});}
function taskEvent(data,task,action) {data.events.push({id:id(),task_id:task.id,action,actor_name:'Test ministry coordinator',created_at:now(),detail:JSON.stringify(task)});}
export async function localCrmRequest(route,method='GET',input,signal) {
  signal?.throwIfAborted();
  const url=new URL(route,'https://local-test.invalid/'),data=load(),parts=url.pathname.split('/').filter(Boolean),[resource,recordId,section,volunteerId]=parts;
  if(resource==='staff'&&method==='GET')return copy(data.staff);
  if(resource==='teams') {
    if(!recordId&&method==='GET') {
      const q=(url.searchParams.get('q')||'').toLowerCase(),active=url.searchParams.get('archived')==='1'?0:1;
      return page(data.teams.filter(t=>Number(t.active)===active&&`${t.name} ${t.purpose}`.toLowerCase().includes(q)).sort((a,b)=>a.name.localeCompare(b.name)).map(t=>({...t,volunteer_count:data.volunteers.filter(v=>v.team_id===t.id&&v.active).length})),url.searchParams,'teams');
    }
    if(!recordId&&method==='POST') {
      const name=text(input.name,2,100,'Name'),purpose=text(input.purpose,0,500,'Purpose'),schedule=text(input.meeting_schedule,0,160,'Schedule');
      const existing=data.teams.find(t=>t.id===input.id);if(existing)return copy(existing);
      const row={id:input.id||id(),name,purpose,meeting_schedule:schedule,active:1,version:1,created_at:now(),updated_at:now()};data.teams.push(row);event(data,row.id,'Created ministry: '+name);save(data);return copy(row);
    }
    const team=data.teams.find(t=>t.id===recordId);if(!team)fail('Test ministry was not found.');
    if(!section&&method==='GET')return copy(team);
    if(!section&&method==='PATCH') {
      version(team,input);const name=text(input.name,2,100,'Name'),purpose=text(input.purpose,0,500,'Purpose'),schedule=text(input.meeting_schedule,0,160,'Schedule');
      if(typeof input.active!=='boolean')fail('Invalid ministry status.');
      Object.assign(team,{name,purpose,meeting_schedule:schedule,active:Number(input.active),version:team.version+1,updated_at:now()});event(data,team.id,`${team.active?'Updated':'Archived'} ministry: ${team.name}`);save(data);return copy(team);
    }
    if(section==='history'&&method==='GET')return page(data.teamEvents.filter(e=>e.team_id===team.id).reverse(),url.searchParams,'events');
    if(section==='roster'&&method==='GET')return page(data.volunteers.filter(v=>v.team_id===team.id).map(v=>({...v,member_name:data.members.filter(m=>m.id===v.member_id).map(m=>m.first_name+' '+m.last_name)[0]||'Test member'})).sort((a,b)=>Number(b.active)-Number(a.active)||a.member_name.localeCompare(b.member_name)),url.searchParams,'volunteers');
    if(section==='roster'&&['POST','PATCH'].includes(method)) {
      if(!team.active)fail('Restore this test ministry before editing its roster.');
      const responsibility=text(input.responsibility,2,100,'Responsibility'),availability=text(input.availability,0,160,'Availability');
      let row;
      if(method==='POST') {
        const existing=data.volunteers.find(v=>v.team_id===team.id&&v.member_id===input.member_id);
        if(existing){if(existing.id===input.id)return copy(existing);fail('This test member is already on the roster. Edit their existing entry.');}
        if(!data.members.some(m=>m.id===input.member_id&&m.active))fail('Choose an active test member.');
        row={id:input.id||id(),team_id:team.id,member_id:input.member_id,responsibility,availability,active:1,version:1,created_at:now(),updated_at:now()};data.volunteers.push(row);
      }else {
        row=data.volunteers.find(v=>v.team_id===team.id&&v.id===volunteerId);if(!row)fail('Test volunteer was not found.');version(row,input);if(typeof input.active!=='boolean')fail('Invalid volunteer status.');Object.assign(row,{responsibility,availability,active:Number(input.active),version:row.version+1,updated_at:now()});
      }
      const member=data.members.find(m=>m.id===row.member_id);event(data,team.id,`${method==='POST'?'Added':row.active?'Updated':'Paused'} ${member.first_name} ${member.last_name}: ${responsibility}; availability: ${availability||'not specified'}`);save(data);return copy(row);
    }
  }
  if(resource==='tasks') {
    if(!recordId&&method==='GET') {
      const status=url.searchParams.get('status')||'active',q=(url.searchParams.get('q')||'').toLowerCase();
      return page(data.tasks.map(t=>taskView(data,t)).filter(t=>(status==='all'||status==='active'&&['open','in_progress'].includes(t.status)||t.status===status)&&(!url.searchParams.get('mine')||url.searchParams.get('mine')!=='1'||t.assigned_to===LOCAL_USER)&&`${t.title} ${t.person_name}`.toLowerCase().includes(q)).sort((a,b)=>a.due_date.localeCompare(b.due_date)||a.id.localeCompare(b.id)),url.searchParams,'tasks');
    }
    const row=recordId?data.tasks.find(t=>t.id===recordId):null;
    if(recordId&&!row)fail('Test follow-up was not found.');
    if(section==='history'&&method==='GET')return page(data.events.filter(e=>e.task_id===row.id).reverse(),url.searchParams,'events');
    if(['POST','PATCH'].includes(method)) {
      const title=text(input.title,2,160,'Title');
      if(typeof input.due_date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(input.due_date)||!Number.isFinite(Date.parse(input.due_date))||new Date(input.due_date).toISOString().slice(0,10)!==input.due_date)fail('Choose a valid due date.');
      if(!['normal','high'].includes(input.priority)||!['open','in_progress','completed','cancelled'].includes(input.status))fail('Invalid follow-up priority or status.');
      const worker=data.staff.find(s=>s.id===input.assigned_to);if(!worker)fail('Choose a test worker.');
      const memberId=row?.member_id||input.member_id;
      if(memberId&&worker.role==='usher')fail('Member follow-up requires a pastoral test worker.');
      const fields={title,due_date:input.due_date,priority:input.priority,status:input.status,assigned_to:input.assigned_to,updated_at:now()};
      let next;
      if(method==='POST'){
        const previous=data.tasks.find(t=>t.id===input.id);if(previous)return copy(taskView(data,previous));
        if(Boolean(input.visitor_id)===Boolean(input.member_id)||!(memberId?data.members.some(m=>m.id===memberId):data.visitors.some(v=>v.id===input.visitor_id)))fail('Choose a test person.');
        next={...fields,id:input.id||id(),visitor_id:input.visitor_id||null,member_id:input.member_id||null,version:1,created_at:now()};data.tasks.push(next);
      }else{version(row,input);Object.assign(row,fields,{version:row.version+1});next=row;}
      taskEvent(data,next,method==='POST'?'created':'updated');save(data);return copy(taskView(data,next));
    }
  }
  fail('This action is not available in the local test CRM.');
}
function condition(row,key,raw) {
  const dot=raw.indexOf('.'),op=raw.slice(0,dot),value=raw.slice(dot+1),actual=row[key];
  if(op==='eq')return String(actual)===value;
  if(op==='neq')return String(actual)!==value;
  if(op==='is')return value==='null'?actual==null:String(actual)===value;
  if(op==='ilike')return String(actual||'').toLowerCase().includes(value.replaceAll('%','').toLowerCase());
  if(op==='in')return value.slice(1,-1).split(',').includes(String(actual));
  fail('Unsupported local test-data filter.');
}
export async function localDirectoryFetch(input,init) {
  const request=new Request(input,init),url=new URL(request.url),table=url.pathname.split('/').at(-1);
  const headers={'Content-Type':'application/json','Cache-Control':'no-store'};
  try {
    if(!['members','visitors','care_notes','visit_records'].includes(table))fail('This resource is unavailable in the local test CRM.');
    const data=load(),rows=data[table];
    const matches=row=>[...url.searchParams].every(([key,value])=>['select','order','offset','limit','on_conflict','columns'].includes(key)||key==='or'&&value.slice(1,-1).split(',').some(part=>{const dot=part.indexOf('.');return condition(row,part.slice(0,dot),part.slice(dot+1));})||key!=='or'&&condition(row,key,value));
    let result=rows.filter(matches);
    if(['GET','HEAD'].includes(request.method)) {
      const total=result.length;
      const order=url.searchParams.get('order')?.split(',')||[];result.sort((a,b)=>{for(const item of order){const[key,direction]=item.split('.');const value=String(a[key]??'').localeCompare(String(b[key]??''));if(value)return direction==='desc'?-value:value;}return 0;});
      const range=request.headers.get('range')?.match(/^(\d+)-(\d+)$/),offset=Number(url.searchParams.get('offset')||range?.[1]||0),limit=Number(url.searchParams.get('limit')||(range?Number(range[2])-offset+1:1000));result=result.slice(offset,offset+limit);
      const select=url.searchParams.get('select');if(select&&select!=='*')result=result.map(row=>Object.fromEntries(select.split(',').map(key=>[key,row[key]])));
      headers['Content-Range']=result.length?`${offset}-${offset+result.length-1}/${total}`:`*/${total}`;
      if(request.method==='HEAD')return new Response(null,{headers});
    }else if(request.method==='POST'){
      const raw=await request.json(),records=Array.isArray(raw)?raw:[raw];result=[];
      for(const record of records){
        if(record.organization_id!==LOCAL_ORG)fail('Only local test records can be saved here.');
        const previous=rows.find(row=>row.id===record.id);
        if(previous){if(request.headers.get('prefer')?.includes('ignore-duplicates'))continue;fail('This test record already exists.');}
        if(['care_notes','visit_records'].includes(table)&&(!record.member_id&&!record.visitor_id||!data.members.some(m=>m.id===record.member_id)&&!data.visitors.some(v=>v.id===record.visitor_id)))fail('Choose a local test person.');
        const next={active:true,created_at:now(),...record,id:record.id||id()};rows.push(next);result.push(next);
      }save(data);
    }else if(request.method==='PATCH'){
      const update=await request.json();if(['id','organization_id','created_by','member_id','visitor_id'].some(key=>key in update))fail('Test record links cannot be changed.');
      for(const row of result)Object.assign(row,update,{updated_at:now()});save(data);
    }else fail('Unsupported local test-data operation.');
    if(!['GET','HEAD'].includes(request.method)&&!request.headers.get('prefer')?.includes('return=representation'))return new Response(null,{status:request.method==='POST'?201:204,headers});
    const single=request.headers.get('accept')?.includes('application/vnd.pgrst.object+json');
    if(single&&result.length!==1)return Response.json({code:'PGRST116',message:'Expected one test record',details:`The result contains ${result.length} rows`},{status:406,headers});
    return Response.json(single?result[0]:result,{status:request.method==='POST'?201:200,headers});
  }catch(error){return Response.json({message:error.message,code:'LOCAL_TEST_ERROR'},{status:400,headers});}
}
