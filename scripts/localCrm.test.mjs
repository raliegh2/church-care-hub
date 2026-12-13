import {beforeEach,test} from 'node:test';
import assert from 'node:assert/strict';
import {PostgrestClient} from '@supabase/postgrest-js';
import {LOCAL_CRM_KEY,LOCAL_ORG,LOCAL_USER,isLocalCrmPath,localCrmRequest,localDirectoryFetch,resetLocalCrm} from '../src/lib/localCrm.mjs';
let saved;
beforeEach(()=>{saved=new Map();Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:key=>saved.get(key)??null,setItem:(key,value)=>saved.set(key,value)}});});
test('only the dedicated CRM route enables local mode and fictional data uses an isolated storage key',async()=>{
  assert.ok(isLocalCrmPath('/crm'));assert.ok(isLocalCrmPath('/crm/'));for(const path of ['/','/reset-password','/crm-private'])assert.equal(isLocalCrmPath(path),false);
  saved.set('live-session-fixture','untouched');await localCrmRequest('teams');resetLocalCrm();assert.equal(saved.get('live-session-fixture'),'untouched');assert.equal(saved.size,2);assert.ok(saved.has(LOCAL_CRM_KEY));
});
test('local ministry roster supports save, stale version detection, pause, archive, history and reset',async()=>{
  const team=await localCrmRequest('teams','POST',{id:crypto.randomUUID(),name:'Fictional test ministry',purpose:'Testing only',meeting_schedule:'Sabbath'});
  const input={id:crypto.randomUUID(),member_id:'test-member-mia',responsibility:'Coordinator',availability:'Mornings'};
  const row=await localCrmRequest(`teams/${team.id}/roster`,'POST',input);
  await assert.rejects(localCrmRequest(`teams/${team.id}/roster`,'POST',{...input,id:crypto.randomUUID()}),/already on the roster/);
  await localCrmRequest(`teams/${team.id}/roster/${row.id}`,'PATCH',{responsibility:'Leader',availability:'Afternoons',active:false,version:1});
  await assert.rejects(localCrmRequest(`teams/${team.id}/roster/${row.id}`,'PATCH',{responsibility:'Leader',availability:'Afternoons',active:false,version:1}),/changed/);
  await localCrmRequest('teams/'+team.id,'PATCH',{...team,active:false});assert.equal((await localCrmRequest('teams?archived=1')).teams.length,1);
  assert.equal((await localCrmRequest(`teams/${team.id}/roster`)).volunteers[0].active,0);assert.equal((await localCrmRequest(`teams/${team.id}/history`)).events.length,4);
  resetLocalCrm();assert.equal((await localCrmRequest('teams?archived=1')).teams.length,0);
});
test('follow-up creation, completion and history persist locally, validating date and assignee',async()=>{
  const input={id:crypto.randomUUID(),title:'Test welcome call',visitor_id:'test-visitor-eli',member_id:null,due_date:'2026-12-15',status:'open',priority:'normal',assigned_to:LOCAL_USER};
  const task=await localCrmRequest('tasks','POST',input);await localCrmRequest('tasks','POST',input);
  assert.equal((await localCrmRequest('tasks?q=Test welcome call')).tasks.length,1);
  await localCrmRequest('tasks/'+task.id,'PATCH',{...task,status:'completed'});assert.equal((await localCrmRequest('tasks?status=completed')).tasks.length,1);assert.equal((await localCrmRequest(`tasks/${task.id}/history`)).events.length,2);
  await assert.rejects(localCrmRequest('tasks','POST',{...input,id:crypto.randomUUID(),due_date:'2026-02-30'}),/valid due date/);
  await assert.rejects(localCrmRequest('tasks','POST',{...input,id:crypto.randomUUID(),assigned_to:'real-user'}),/test worker/);
});
test('actual directory client reads and mutates only local test people and care history',async()=>{
  let calls=0;const oldFetch=globalThis.fetch;globalThis.fetch=()=>{calls++;throw new Error('Network must not be called');};
  try{
    const client=new PostgrestClient('https://example.test/api/rest/v1',{fetch:localDirectoryFetch});
    let result=await client.from('members').select('*').eq('organization_id',LOCAL_ORG).eq('active',true).order('last_name').range(0,50);assert.equal(result.error,null);assert.equal(result.data.length,3);
    result=await client.from('members').insert({organization_id:LOCAL_ORG,first_name:'Test',last_name:'Only',created_by:LOCAL_USER}).select('id').single();assert.equal(result.error,null);const memberId=result.data.id;
    result=await client.from('members').update({ministry:'Fictional team'}).eq('id',memberId).select('id').single();assert.equal(result.error,null);
    const note={id:crypto.randomUUID(),organization_id:LOCAL_ORG,member_id:memberId,note_text:'Fictional support note',status:'open',created_by:LOCAL_USER};
    result=await client.from('care_notes').upsert(note,{onConflict:'id',ignoreDuplicates:true});assert.equal(result.error,null);
    result=await client.from('care_notes').select('*').eq('member_id',memberId);assert.equal(result.data.length,1);
    result=await client.from('user_profiles').select('*');assert.ok(result.error);assert.equal(calls,0);
  }finally{globalThis.fetch=oldFetch;}
});
test('corrupted or unavailable storage reports an error rather than silently replacing test edits',async()=>{
  saved.set(LOCAL_CRM_KEY,'broken-json');await assert.rejects(localCrmRequest('teams'),/could not be loaded/);assert.equal(saved.get(LOCAL_CRM_KEY),'broken-json');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>null,setItem:()=>{throw new Error('storage full');}}});await assert.rejects(localCrmRequest('teams'),/could not be saved/);
});
