import { boundedText } from './request-body.mjs';
import { handleMinistry } from './ministry.mjs';

const fail = (message, status = 400) => Object.assign(new Error(message), { status });
const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
const pastoral = actor => ['pastor', 'administrator'].includes(actor.profile?.role);
const statuses = ['open', 'in_progress', 'completed', 'cancelled'];
function access(actor) {
  if (!actor.approved || !['usher','pastor','administrator'].includes(actor.profile?.role)) throw fail('An approved ministry account is required.',403);
  return { org: actor.profile.organization_id, pastoral: pastoral(actor) };
}
function scope(actor, alias = 't') {
  const {org, pastoral: full} = access(actor);
  return {sql: `${alias}.organization_id = ?` + (full ? '' : ` AND ${alias}.visitor_id IS NOT NULL AND (${alias}.assigned_to = ? OR ${alias}.created_by = ?)`), values: full ? [org] : [org,actor.id,actor.id]};
}
async function body(request) {
  let value;
  try { value = JSON.parse(await boundedText(request, 8192)); } catch (e) { if (e.status) throw e; throw fail('Invalid task data.'); }
  if (!value || Array.isArray(value) || typeof value !== 'object') throw fail('Invalid task data.');
  return value;
}
function validate(input, allowed) {
  if (Object.keys(input).some(key => !allowed.includes(key))) throw fail('Unknown task field.');
  if (typeof input.title !== 'string' || input.title.trim().length < 2 || input.title.trim().length > 160) throw fail('Use a task title of 2 to 160 characters.');
  if (typeof input.due_date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(input.due_date) || !Number.isFinite(Date.parse(input.due_date)) || new Date(input.due_date).toISOString().slice(0,10) !== input.due_date) throw fail('Choose a valid due date.');
  if (!['normal','high'].includes(input.priority) || !statuses.includes(input.status)) throw fail('Invalid priority or task status.');
  if (typeof input.assigned_to !== 'string' || input.assigned_to.length > 100) throw fail('Select an assignee.');
}
async function assignee(db, actor, id, member) {
  if (!pastoral(actor) && id !== actor.id) throw fail('Ushers can assign follow-up only to themselves.',403);
  const staff = await db.prepare("SELECT id, role FROM user_profiles WHERE id=? AND organization_id=? AND active=1 AND role_status='approved'").bind(id,actor.profile.organization_id).first();
  if (!staff || !['usher','pastor','administrator'].includes(staff.role) || member && staff.role === 'usher') throw fail('Choose an approved worker with access to this person.',403);
}
const view = `SELECT t.*, COALESCE(v.full_name, m.first_name || ' ' || m.last_name) AS person_name, a.display_name AS assigned_name, CASE WHEN t.member_id IS NOT NULL THEN 'member' ELSE 'visitor' END AS person_type FROM crm_tasks t LEFT JOIN visitors v ON v.id=t.visitor_id AND v.organization_id=t.organization_id LEFT JOIN members m ON m.id=t.member_id AND m.organization_id=t.organization_id JOIN user_profiles a ON a.id=t.assigned_to`;
async function one(db,actor,id) {
  const s=scope(actor);
  const row=await db.prepare(`${view} WHERE ${s.sql} AND t.id=?`).bind(...s.values,id).first();
  if (!row) throw fail('Follow-up was not found or is outside your access.',404);
  return row;
}
export async function handleCrm(request, env, actor) {
  const {org, pastoral: full}=access(actor), url=new URL(request.url), db=env.DB;
  const route=url.pathname.replace('/api/rest/v1/crm/','');
  if(route==='teams'||route.startsWith('teams/')) return handleMinistry(request,env,actor,route);
  if (route==='staff' && request.method==='GET') {
    const rows=await db.prepare("SELECT id,display_name,role FROM user_profiles WHERE organization_id=? AND active=1 AND role_status='approved' AND role IN ('usher','pastor','administrator')"+(full?'':' AND id=?')+' ORDER BY display_name').bind(...(full?[org]:[org,actor.id])).all();
    return json(rows.results);
  }
  if (route==='tasks' && request.method==='GET') {
    const s=scope(actor), clauses=[s.sql], values=[...s.values];
    const filter=url.searchParams.get('status') || 'active';
    if(filter==='active') clauses.push("t.status IN ('open','in_progress')");
    else if(filter!=='all') { if(!statuses.includes(filter))throw fail('Invalid status filter.');clauses.push('t.status=?');values.push(filter); }
    if(url.searchParams.get('mine')==='1'){clauses.push('t.assigned_to=?');values.push(actor.id);}
    const query=(url.searchParams.get('q')||'').slice(0,120).trim();
    if(query){clauses.push("(t.title LIKE ? OR COALESCE(v.full_name,m.first_name || ' ' || m.last_name) LIKE ?)");values.push('%'+query+'%','%'+query+'%');}
    const offset=Number(url.searchParams.get('offset')||0);
    if(!Number.isSafeInteger(offset)||offset<0)throw fail('Invalid page.');
    const result=await db.prepare(`${view} WHERE ${clauses.join(' AND ')} ORDER BY t.due_date,t.id LIMIT 51 OFFSET ?`).bind(...values,offset).all();
    return json({tasks:result.results.slice(0,50),hasMore:result.results.length>50});
  }
  if(route==='tasks' && request.method==='POST') {
    const input=await body(request);
    validate(input,['id','visitor_id','member_id','title','due_date','priority','status','assigned_to']);
    if(typeof input.id!=='string'||!/^[-a-f0-9]{36}$/i.test(input.id))throw fail('A task request ID is required.');
    if(Boolean(input.visitor_id)===Boolean(input.member_id)||input.member_id&&!full)throw fail('Choose a person you can access.',403);
    const person=await db.prepare(`SELECT id FROM ${input.member_id?'members':'visitors'} WHERE id=? AND organization_id=?`).bind(input.member_id||input.visitor_id,org).first();
    if(!person)throw fail('The person is outside your church workspace.',403);
    await assignee(db,actor,input.assigned_to,Boolean(input.member_id));
    const existing=await db.prepare('SELECT id FROM crm_tasks WHERE id=? AND organization_id=? AND created_by=?').bind(input.id,org,actor.id).first();
    if(existing) {
      const row=await one(db,actor,input.id);
      if(row.title!==input.title.trim()||row.due_date!==input.due_date||row.assigned_to!==input.assigned_to||row.visitor_id!==(input.visitor_id||null)||row.member_id!==(input.member_id||null)||row.priority!==input.priority||row.status!==input.status)throw fail('This task request already exists with different data. Refresh the queue.',409);
      return json(row);
    }
    await db.batch([
      db.prepare('INSERT INTO crm_tasks(id,organization_id,visitor_id,member_id,title,due_date,priority,status,assigned_to,created_by) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(input.id,org,input.visitor_id||null,input.member_id||null,input.title.trim(),input.due_date,input.priority,input.status,input.assigned_to,actor.id),
      db.prepare("INSERT INTO crm_events(id,organization_id,task_id,actor_id,action,detail) VALUES(?,?,?,?,'created',?)").bind(crypto.randomUUID(),org,input.id,actor.id,JSON.stringify({title:input.title.trim(),due_date:input.due_date,status:input.status,assigned_to:input.assigned_to,priority:input.priority}))
    ]);
    return json(await one(db,actor,input.id),201);
  }
  const match=route.match(/^tasks\/([-a-f0-9]{36})(\/history)?$/i);
  if(!match)throw fail('Unknown CRM resource.',404);
  const row=await one(db,actor,match[1]);
  if(request.method==='GET'&&match[2]) {
    const offset=Number(url.searchParams.get('offset')||0);
    if(!Number.isSafeInteger(offset)||offset<0)throw fail('Invalid history page.');
    const events=await db.prepare('SELECT e.id,e.action,e.detail,e.created_at,p.display_name AS actor_name FROM crm_events e JOIN user_profiles p ON p.id=e.actor_id WHERE e.organization_id=? AND e.task_id=? ORDER BY e.created_at DESC,e.id DESC LIMIT 51 OFFSET ?').bind(org,row.id,offset).all();
    return json({events:events.results.slice(0,50),hasMore:events.results.length>50});
  }
  if(request.method==='PATCH'&&!match[2]) {
    const input=await body(request);
    validate(input,['title','due_date','priority','status','assigned_to','version']);
    if(!Number.isInteger(input.version)||input.version!==row.version)throw fail('This follow-up changed. Reload it before saving.',409);
    await assignee(db,actor,input.assigned_to,Boolean(row.member_id));
    // A unique timestamp binds the audit insert to this exact optimistic update.
    const stamp=new Date().toISOString(),s=scope(actor);
    const results=await db.batch([
      db.prepare(`UPDATE crm_tasks AS t SET title=?,due_date=?,priority=?,status=?,assigned_to=?,version=version+1,updated_at=? WHERE ${s.sql} AND id=? AND version=? RETURNING id`).bind(input.title.trim(),input.due_date,input.priority,input.status,input.assigned_to,stamp,...s.values,row.id,input.version),
      db.prepare("INSERT INTO crm_events(id,organization_id,task_id,actor_id,action,detail) SELECT ?,?,?,?,'updated',? WHERE changes()=1").bind(crypto.randomUUID(),org,row.id,actor.id,JSON.stringify({title:input.title.trim(),due_date:input.due_date,status:input.status,assigned_to:input.assigned_to,priority:input.priority}))
    ]);
    if(!results[0].results.length)throw fail('This follow-up changed. Reload it before saving.',409);
    return json(await one(db,actor,row.id));
  }
  throw fail('Unsupported CRM method.',405);
}
