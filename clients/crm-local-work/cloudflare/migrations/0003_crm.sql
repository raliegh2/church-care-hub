CREATE TABLE crm_tasks (
 id TEXT PRIMARY KEY NOT NULL,
 organization_id TEXT NOT NULL REFERENCES organizations(id),
 visitor_id TEXT REFERENCES visitors(id),
 member_id TEXT REFERENCES members(id),
 title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 2 AND 160),
 due_date TEXT NOT NULL,
 priority TEXT NOT NULL DEFAULT 'normal' CHECK(priority IN ('normal','high')),
 status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','in_progress','completed','cancelled')),
 assigned_to TEXT NOT NULL REFERENCES user_profiles(id),
 created_by TEXT NOT NULL REFERENCES user_profiles(id),
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 version INTEGER NOT NULL DEFAULT 1,
 CHECK ((visitor_id IS NOT NULL) != (member_id IS NOT NULL))
);
CREATE INDEX crm_tasks_queue ON crm_tasks(organization_id, status, due_date, id);
CREATE INDEX crm_tasks_owner ON crm_tasks(organization_id, assigned_to, due_date);
CREATE TABLE crm_events (
 id TEXT PRIMARY KEY NOT NULL,
 organization_id TEXT NOT NULL REFERENCES organizations(id),
 task_id TEXT NOT NULL REFERENCES crm_tasks(id),
 actor_id TEXT NOT NULL REFERENCES user_profiles(id),
 action TEXT NOT NULL CHECK(action IN ('created','updated')),
 detail TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX crm_events_task ON crm_events(organization_id, task_id, created_at);
CREATE TABLE crm_teams (
 id TEXT PRIMARY KEY NOT NULL,
 organization_id TEXT NOT NULL REFERENCES organizations(id),
 name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 2 AND 100),
 purpose TEXT NOT NULL DEFAULT '' CHECK(length(purpose)<=500),
 meeting_schedule TEXT NOT NULL DEFAULT '' CHECK(length(meeting_schedule)<=160),
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
 created_by TEXT NOT NULL REFERENCES user_profiles(id),
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 version INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX crm_teams_org ON crm_teams(organization_id,active,name,id);
CREATE TABLE crm_volunteers (
 id TEXT PRIMARY KEY NOT NULL,
 organization_id TEXT NOT NULL REFERENCES organizations(id),
 team_id TEXT NOT NULL REFERENCES crm_teams(id),
 member_id TEXT NOT NULL REFERENCES members(id),
 responsibility TEXT NOT NULL CHECK(length(trim(responsibility)) BETWEEN 2 AND 100),
 availability TEXT NOT NULL DEFAULT '' CHECK(length(availability)<=160),
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
 created_by TEXT NOT NULL REFERENCES user_profiles(id),
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 version INTEGER NOT NULL DEFAULT 1,
 UNIQUE(team_id,member_id)
);
CREATE INDEX crm_volunteers_team ON crm_volunteers(organization_id,team_id,active);
CREATE TABLE crm_team_events (
 id TEXT PRIMARY KEY NOT NULL,
 organization_id TEXT NOT NULL REFERENCES organizations(id),
 team_id TEXT NOT NULL REFERENCES crm_teams(id),
 actor_id TEXT NOT NULL REFERENCES user_profiles(id),
 detail TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX crm_team_events_team ON crm_team_events(organization_id,team_id,created_at);
