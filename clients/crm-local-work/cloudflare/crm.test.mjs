import {test} from 'node:test';
import assert from 'node:assert/strict';
import {testDatabase} from './test-database.mjs';
import {handleCrm} from './crm.mjs';
function fixture(){
 const {db,sqlite}=testDatabase();
 sqlite.exec("INSERT INTO organizations(id,name) VALUES('org-a','Fictional Church A'),('org-b','Fictional Church B');");
 for(const [id,org,role] of [['pastor','org-a','pastor'],['usher','org-a','usher'],['admin','org-a','administrator'],['other','org-b','pastor'],['second','org-a','usher']]){
   sqlite.prepare("INSERT INTO user_profiles(id,organization_id,display_name,role,requested_role,role_status,active) VALUES(?,?,?,?,?,'approved',1)").run(id,org,'Fictional '+id,role,role);
 }
 sqlite.exec("INSERT INTO visitors(id,organization_id,full_name,first_visit_date,created_by) VALUES('visitor-a','org-a','Fictional Visitor','2026-12-06','usher'),('visitor-b','org-b','Fictional Other','2026-12-06','other');");
 sqlite.exec("INSERT INTO members(id,organization_id,first_name,last_name,created_by) VALUES('member-a','org-a','Fictional','Member','pastor'),('member-b','org-b','Fictional','Other','other');");
 const actor=id=>({id,approved:true,profile:sqlite.prepare('SELECT * FROM user_profiles WHERE id=?').get(id)});
 const call=(id,path,method='GET',body)=>handleCrm(new Request('https://church.test/api/rest/v1/crm/'+path,{method,...(body?{body:JSON.stringify(body)}:{})}),{DB:db},typeof id==='string'?actor(id):id);
 const input=(extra={})=>({id:crypto.randomUUID(),visitor_id:'visitor-a',member_id:null,title:'Fictional welcome call',due_date:'2026-12-10',priority:'normal',status:'open',assigned_to:'usher',...extra});
 const teamInput=(extra={})=>({id:crypto.randomUUID(),name:'Fictional welcome ministry',purpose:'Synthetic test only',meeting_schedule:'Sabbath 9 AM',...extra});
 return {db,sqlite,actor,call,input,teamInput};
}
test('follow-up create, retry, update and history preserve one shared record and detect stale writes',async()=>{
 const f=fixture(),payload=f.input();
 const first=await f.call('usher','tasks','POST',payload);assert.equal(first.status,201);const task=await first.json();
 assert.equal((await f.call('usher','tasks','POST',payload)).status,200);
 assert.equal(f.sqlite.prepare('SELECT count(*) n FROM crm_tasks').get().n,1);
 assert.equal(f.sqlite.prepare('SELECT count(*) n FROM crm_events').get().n,1);
 const update={title:task.title,due_date:'2026-12-11',priority:'high',status:'completed',assigned_to:'usher',version:task.version};
 assert.equal((await (await f.call('usher','tasks/'+task.id,'PATCH',update)).json()).version,2);
 await assert.rejects(f.call('usher','tasks/'+task.id,'PATCH',update),{status:409});
 assert.equal((await (await f.call('usher',`tasks/${task.id}/history`)).json()).events.length,2);
 assert.equal((await (await f.call('usher','tasks')).json()).tasks.length,0);
 assert.equal((await (await f.call('usher','tasks?status=completed')).json()).tasks.length,1);
 f.sqlite.close();
});
test('CRM enforces organization, assignment, member and approval boundaries on every operation',async()=>{
 const f=fixture();
 await assert.rejects(f.call('usher','tasks','POST',f.input({visitor_id:'visitor-b'})),{status:403});
 await assert.rejects(f.call('usher','tasks','POST',f.input({visitor_id:null,member_id:'member-a'})),{status:403});
 await assert.rejects(f.call('usher','tasks','POST',f.input({assigned_to:'pastor'})),{status:403});
 await assert.rejects(f.call('pastor','tasks','POST',f.input({assigned_to:'other'})),{status:403});
 await assert.rejects(f.call('pastor','tasks','POST',f.input({visitor_id:null,member_id:'member-a',assigned_to:'usher'})),{status:403});
 const task=await (await f.call('pastor','tasks','POST',f.input({assigned_to:'pastor'}))).json();
 assert.deepEqual((await (await f.call('usher','tasks?status=all')).json()).tasks,[]);
 await assert.rejects(f.call('other',`tasks/${task.id}/history`),{status:404});
 await assert.rejects(f.call('usher',`tasks/${task.id}/history`),{status:404});
 await assert.rejects(f.call({...f.actor('pastor'),approved:false},'tasks'),{status:403});
 assert.deepEqual((await (await f.call('usher','staff')).json()).map(s=>s.id),['usher']);
 f.sqlite.close();
});
test('task validation rejects invalid calendar dates, oversized titles and forged fields',async()=>{
 const f=fixture();for(const extra of [{due_date:'2026-02-30'},{title:'x'},{title:'x'.repeat(161)},{status:'done'},{organization_id:'org-b'},{member_id:'member-a'}])await assert.rejects(f.call('pastor','tasks','POST',f.input(extra)),{status:extra.member_id?403:400});
 assert.equal(f.sqlite.prepare('SELECT count(*) n FROM crm_tasks').get().n,0);f.sqlite.close();
});
test('task pagination and filters cover records beyond first page',async()=>{
 const f=fixture();for(let i=0;i<52;i++)await f.call('pastor','tasks','POST',f.input({title:'Fictional task '+i,assigned_to:'pastor'}));
 const page=await(await f.call('pastor','tasks?mine=1')).json(),next=await(await f.call('pastor','tasks?offset=50')).json();
 assert.equal(page.tasks.length,50);assert.equal(page.hasMore,true);assert.equal(next.tasks.length,2);assert.equal(next.hasMore,false);assert.equal(new Set([...page.tasks,...next.tasks].map(t=>t.id)).size,52);
 await assert.rejects(f.call('pastor','tasks?offset=-1'),{status:400});f.sqlite.close();
});
test('ministry lifecycle supports roster responsibility, availability, pausing, archiving and history',async()=>{
 const f=fixture(),payload=f.teamInput(),team=await(await f.call('pastor','teams','POST',payload)).json();
 await f.call('pastor','teams','POST',payload);
 const volunteerInput={id:crypto.randomUUID(),member_id:'member-a',responsibility:'Greeter',availability:'First Sabbath'};
 const volunteer=await(await f.call('pastor',`teams/${team.id}/roster`,'POST',volunteerInput)).json();
 await f.call('pastor',`teams/${team.id}/roster`,'POST',volunteerInput);
 assert.equal((await(await f.call('pastor','teams')).json()).teams[0].volunteer_count,1);
 const change={responsibility:'Team leader',availability:'Every Sabbath',active:false,version:volunteer.version};
 await f.call('pastor',`teams/${team.id}/roster/${volunteer.id}`,'PATCH',change);
 await assert.rejects(f.call('pastor',`teams/${team.id}/roster/${volunteer.id}`,'PATCH',change),{status:409});
 assert.equal((await(await f.call('pastor','teams')).json()).teams[0].volunteer_count,0);
 assert.equal((await(await f.call('pastor',`teams/${team.id}/history`)).json()).events.length,3);
 const update={name:team.name,purpose:team.purpose,meeting_schedule:team.meeting_schedule,active:false,version:team.version};
 await f.call('admin','teams/'+team.id,'PATCH',update);
 await assert.rejects(f.call('admin','teams/'+team.id,'PATCH',update),{status:409});
 assert.equal((await(await f.call('pastor','teams')).json()).teams.length,0);
 assert.equal((await(await f.call('pastor','teams?archived=1')).json()).teams.length,1);
 assert.equal((await(await f.call('pastor',`teams/${team.id}/roster`)).json()).volunteers.length,1);
 f.sqlite.close();
});
test('ministry roster blocks ushers, foreign churches, foreign members and duplicate memberships',async()=>{
 const f=fixture();await assert.rejects(f.call('usher','teams'),{status:403});
 const team=await(await f.call('pastor','teams','POST',f.teamInput())).json();
 await assert.rejects(f.call('other','teams/'+team.id),{status:404});
 await assert.rejects(f.call('other',`teams/${team.id}/roster`),{status:404});
 const payload={id:crypto.randomUUID(),member_id:'member-b',responsibility:'Greeter',availability:''};
 await assert.rejects(f.call('pastor',`teams/${team.id}/roster`,'POST',payload),{status:403});
 payload.member_id='member-a';await f.call('pastor',`teams/${team.id}/roster`,'POST',payload);
 await assert.rejects(f.call('pastor',`teams/${team.id}/roster`,'POST',{...payload,id:crypto.randomUUID()}),{status:409});
 assert.equal(f.sqlite.prepare('SELECT count(*) n FROM crm_volunteers').get().n,1);f.sqlite.close();
});
