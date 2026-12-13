import { boundedText } from './request-body.mjs';
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const uuid=value=>typeof value==='string'&&/^[a-f\d-]{36}$/i.test(value);
async function read(request,fields){
  let input;try{input=JSON.parse(await boundedText(request,8192));}catch(e){if(e.status)throw e;throw fail('Invalid ministry data.');}
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!fields.includes(k)))throw fail('Invalid ministry fields.');
  return input;
}
function text(value,min,max,label){if(typeof value!=='string'||value.trim().length<min||value.trim().length>max)throw fail(`${label} must contain ${min} to ${max} characters.`);return value.trim();}
function page(url){const offset=Number(url.searchParams.get('offset')||0);if(!Number.isSafeInteger(offset)||offset<0)throw fail('Invalid page.');return offset;}
export async function handleMinistry(request,env,actor,route){
  if(!actor.approved||!['pastor','administrator'].includes(actor.profile?.role))throw fail('Pastoral or administrator access is required for ministry rosters.',403);
  const db=env.DB,org=actor.profile.organization_id,url=new URL(request.url);
  const event=(team,detail)=>db.prepare('INSERT INTO crm_team_events(id,organization_id,team_id,actor_id,detail) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),org,team,actor.id,detail);
  if(route==='teams'&&request.method==='GET'){
    const q=(url.searchParams.get('q')||'').slice(0,100),active=url.searchParams.get('archived')==='1'?0:1;
    const result=await db.prepare('SELECT t.*, (SELECT count(*) FROM crm_volunteers v WHERE v.team_id=t.id AND v.organization_id=t.organization_id AND v.active=1) AS volunteer_count FROM crm_teams t WHERE t.organization_id=? AND t.active=? AND (t.name LIKE ? OR t.purpose LIKE ?) ORDER BY t.name,t.id LIMIT 51 OFFSET ?').bind(org,active,'%'+q+'%','%'+q+'%',page(url)).all();
    return json({teams:result.results.slice(0,50),hasMore:result.results.length>50});
  }
  if(route==='teams'&&request.method==='POST'){
    const input=await read(request,['id','name','purpose','meeting_schedule']);
    if(!uuid(input.id))throw fail('A ministry request ID is required.');
    const name=text(input.name,2,100,'Name'),purpose=text(input.purpose,0,500,'Purpose'),meeting=text(input.meeting_schedule,0,160,'Schedule');
    const existing=await db.prepare('SELECT * FROM crm_teams WHERE id=? AND organization_id=? AND created_by=?').bind(input.id,org,actor.id).first();
    if(existing){if(existing.name!==name||existing.purpose!==purpose||existing.meeting_schedule!==meeting)throw fail('The ministry request already exists with different data.',409);return json(existing);}
    await db.batch([db.prepare('INSERT INTO crm_teams(id,organization_id,name,purpose,meeting_schedule,created_by) VALUES(?,?,?,?,?,?)').bind(input.id,org,name,purpose,meeting,actor.id),event(input.id,'Created ministry: '+name)]);
    return json(await db.prepare('SELECT * FROM crm_teams WHERE id=? AND organization_id=?').bind(input.id,org).first(),201);
  }
  const match=route.match(/^teams\/([a-f\d-]{36})(?:\/(roster|history)(?:\/([a-f\d-]{36}))?)?$/i);
  if(!match)throw fail('Unknown ministry resource.',404);
  const [,id,section,volunteerId]=match;
  const team=await db.prepare('SELECT * FROM crm_teams WHERE id=? AND organization_id=?').bind(id,org).first();
  if(!team)throw fail('Ministry was not found.',404);
  if(!section&&request.method==='GET')return json(team);
  if(!section&&request.method==='PATCH'){
    const input=await read(request,['name','purpose','meeting_schedule','active','version']);
    if(!Number.isInteger(input.version)||input.version!==team.version)throw fail('This ministry changed. Reload before saving.',409);
    if(typeof input.active!=='boolean')throw fail('Invalid ministry status.');
    const name=text(input.name,2,100,'Name'),purpose=text(input.purpose,0,500,'Purpose'),meeting=text(input.meeting_schedule,0,160,'Schedule');
    const result=await db.batch([
      db.prepare("UPDATE crm_teams SET name=?,purpose=?,meeting_schedule=?,active=?,version=version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND organization_id=? AND version=? RETURNING *").bind(name,purpose,meeting,Number(input.active),id,org,input.version),
      db.prepare('INSERT INTO crm_team_events(id,organization_id,team_id,actor_id,detail) SELECT ?,?,?,?,? WHERE changes()=1').bind(crypto.randomUUID(),org,id,actor.id,`${input.active?'Updated':'Archived'} ministry: ${name}; schedule: ${meeting||'not specified'}`)
    ]);
    if(!result[0].results.length)throw fail('This ministry changed. Reload before saving.',409);
    return json(result[0].results[0]);
  }
  if(section==='history'&&request.method==='GET'&&!volunteerId){
    const result=await db.prepare('SELECT e.id,e.detail,e.created_at,p.display_name AS actor_name FROM crm_team_events e JOIN user_profiles p ON p.id=e.actor_id WHERE e.team_id=? AND e.organization_id=? ORDER BY e.created_at DESC,e.id DESC LIMIT 51 OFFSET ?').bind(id,org,page(url)).all();
    return json({events:result.results.slice(0,50),hasMore:result.results.length>50});
  }
  if(section==='roster'&&request.method==='GET'&&!volunteerId){
    const result=await db.prepare("SELECT v.*,m.first_name || ' ' || m.last_name AS member_name FROM crm_volunteers v JOIN members m ON m.id=v.member_id AND m.organization_id=v.organization_id WHERE v.team_id=? AND v.organization_id=? ORDER BY v.active DESC,m.last_name,m.first_name,v.id LIMIT 51 OFFSET ?").bind(id,org,page(url)).all();
    return json({volunteers:result.results.slice(0,50),hasMore:result.results.length>50});
  }
  if(section==='roster'&&request.method==='POST'&&!volunteerId){
    if(!team.active)throw fail('Restore this ministry before adding volunteers.',409);
    const input=await read(request,['id','member_id','responsibility','availability']);
    if(!uuid(input.id)||typeof input.member_id!=='string')throw fail('Select a member.');
    const responsibility=text(input.responsibility,2,100,'Responsibility'),availability=text(input.availability,0,160,'Availability');
    const member=await db.prepare('SELECT id,first_name,last_name FROM members WHERE id=? AND organization_id=? AND active=1').bind(input.member_id,org).first();
    if(!member)throw fail('Choose an active member from this church.',403);
    const prior=await db.prepare('SELECT * FROM crm_volunteers WHERE team_id=? AND organization_id=? AND member_id=?').bind(id,org,input.member_id).first();
    if(prior){if(prior.id===input.id&&prior.responsibility===responsibility&&prior.availability===availability)return json(prior);throw fail('This member is already on the roster. Edit or reactivate their existing entry.',409);}
    await db.batch([
      db.prepare('INSERT INTO crm_volunteers(id,organization_id,team_id,member_id,responsibility,availability,created_by) VALUES(?,?,?,?,?,?,?)').bind(input.id,org,id,input.member_id,responsibility,availability,actor.id),
      event(id,`Added ${member.first_name} ${member.last_name}: ${responsibility}; availability: ${availability||'not specified'}`)
    ]);
    return json(await db.prepare('SELECT * FROM crm_volunteers WHERE id=? AND organization_id=?').bind(input.id,org).first(),201);
  }
  if(section==='roster'&&request.method==='PATCH'&&volunteerId){
    const input=await read(request,['responsibility','availability','active','version']);
    if(typeof input.active!=='boolean'||!Number.isInteger(input.version))throw fail('Invalid volunteer status or version.');
    if(!team.active)throw fail('Restore this ministry before updating volunteers.',409);
    const responsibility=text(input.responsibility,2,100,'Responsibility'),availability=text(input.availability,0,160,'Availability');
    const volunteer=await db.prepare("SELECT v.*,m.first_name || ' ' || m.last_name AS member_name FROM crm_volunteers v JOIN members m ON m.id=v.member_id AND m.organization_id=v.organization_id WHERE v.id=? AND v.team_id=? AND v.organization_id=?").bind(volunteerId,id,org).first();
    if(!volunteer)throw fail('Volunteer was not found.',404);
    const result=await db.batch([
      db.prepare("UPDATE crm_volunteers SET responsibility=?,availability=?,active=?,version=version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND team_id=? AND organization_id=? AND version=? RETURNING *").bind(responsibility,availability,Number(input.active),volunteerId,id,org,input.version),
      db.prepare('INSERT INTO crm_team_events(id,organization_id,team_id,actor_id,detail) SELECT ?,?,?,?,? WHERE changes()=1').bind(crypto.randomUUID(),org,id,actor.id,`${input.active?'Updated':'Paused'} ${volunteer.member_name}: ${responsibility}; availability: ${availability||'not specified'}`)
    ]);
    if(!result[0].results.length)throw fail('This volunteer entry changed. Reload before saving.',409);
    return json(result[0].results[0]);
  }
  throw fail('Unsupported ministry method.',405);
}
