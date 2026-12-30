-- Initial schema for a new, empty workspace database only. Never loads academic data.
CREATE TABLE ws_accounts (
 id serial PRIMARY KEY, name varchar(90) NOT NULL, email varchar(255) UNIQUE NOT NULL CHECK (email=lower(email)),
 password_hash text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE ws_sessions (
 digest text PRIMARY KEY, account_id int NOT NULL REFERENCES ws_accounts ON DELETE CASCADE,
 expires_at timestamptz NOT NULL
);
CREATE INDEX ws_sessions_by_account ON ws_sessions(account_id);
CREATE TABLE ws_operator_sessions (
 digest text PRIMARY KEY, expires_at timestamptz NOT NULL
);
CREATE TABLE ws_orgs (
 id serial PRIMARY KEY, name varchar(90) NOT NULL, industry text NOT NULL, contact text NOT NULL DEFAULT '',
 color text NOT NULL, logo text NOT NULL DEFAULT '', days int[] NOT NULL,
 plan text NOT NULL DEFAULT 'free' CHECK (plan in ('free','start','pro','enterprise')),
 capacity int CHECK (capacity BETWEEN 1 AND 100000),
 starts_at timestamptz, ends_at timestamptz,
 CHECK (ends_at IS NULL OR (starts_at IS NOT NULL AND ends_at>starts_at)),
 suspended boolean NOT NULL DEFAULT false, support_until timestamptz,
 contract jsonb CHECK (jsonb_typeof(contract)='object'), notes varchar(1500) NOT NULL DEFAULT '',
 setup_status text CHECK (setup_status IN ('pending','active','done')),
 setup_contact varchar(160) NOT NULL DEFAULT '',
 CHECK ((setup_status IS NULL) = (btrim(setup_contact) = '')),
 requested text CHECK (requested in ('start','pro','enterprise')),
 revision int NOT NULL DEFAULT 0
);
CREATE TABLE ws_provisions (
 org_id int PRIMARY KEY REFERENCES ws_orgs,
 request_id uuid NOT NULL UNIQUE,
 owner_name varchar(90) NOT NULL, owner_email varchar(255) NOT NULL CHECK (owner_email=lower(owner_email)),
 owner_phone varchar(40) NOT NULL DEFAULT '',
 digest text UNIQUE, expires_at timestamptz, revoked_at timestamptz,
 accepted_at timestamptz, accepted_by int REFERENCES ws_accounts,
 CHECK ((digest IS NULL)=(expires_at IS NULL)),
 CHECK ((accepted_by IS NULL)=(accepted_at IS NULL)),
 CHECK (num_nonnulls(digest,accepted_at,revoked_at)<=1)
);
CREATE TABLE ws_operator_events (
 id serial PRIMARY KEY, org_id int NOT NULL REFERENCES ws_orgs,
 action text NOT NULL CHECK (action IN ('approve','decline','start','complete','create','edit','issue','revoke','accept','suspend','resume','contract','renew','allow','disallow','configure','note')),
 requested text, details text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE ws_units (
 org_id int NOT NULL REFERENCES ws_orgs, id serial PRIMARY KEY, name varchar(90) NOT NULL,
 UNIQUE(org_id, id), UNIQUE(org_id,name)
);
CREATE TABLE ws_members (
 org_id int NOT NULL REFERENCES ws_orgs, account_id int NOT NULL REFERENCES ws_accounts,
 role text NOT NULL CHECK (role in ('owner','admin','staff','client')),
 unit_id int, active boolean NOT NULL DEFAULT true,
 PRIMARY KEY(org_id,account_id), FOREIGN KEY (org_id,unit_id) REFERENCES ws_units(org_id,id)
);
CREATE INDEX ws_members_by_account ON ws_members(account_id);
CREATE UNIQUE INDEX ws_one_owner ON ws_members(org_id) WHERE role='owner';
CREATE TABLE ws_invites (
 org_id int NOT NULL REFERENCES ws_orgs, id serial PRIMARY KEY, digest text UNIQUE NOT NULL,
 email text NOT NULL, role text NOT NULL CHECK (role in ('admin','staff','client')),
 unit_id int, expires_at timestamptz NOT NULL DEFAULT (now()+interval '7 days'),
 UNIQUE(org_id,email), FOREIGN KEY(org_id,unit_id) REFERENCES ws_units(org_id,id)
);
CREATE TABLE ws_templates (
 org_id int NOT NULL REFERENCES ws_orgs, id serial PRIMARY KEY, name varchar(90) NOT NULL,
 stages jsonb NOT NULL CHECK(jsonb_array_length(stages) between 1 and 20), UNIQUE(org_id,name)
);
CREATE TABLE ws_projects (
 org_id int NOT NULL REFERENCES ws_orgs, id serial PRIMARY KEY, name varchar(120) NOT NULL,
 description text NOT NULL DEFAULT '', deadline date,
 stages jsonb NOT NULL, stage int NOT NULL DEFAULT 0 CHECK (stage>=0 AND stage<jsonb_array_length(stages)),
 mode text NOT NULL CHECK (mode in ('simple','weighted','manual')),
 approval boolean NOT NULL, closed boolean NOT NULL DEFAULT false,
 reported numeric(5,2) CHECK (reported BETWEEN 0 AND 100), reported_at timestamptz,
 share_progress boolean NOT NULL DEFAULT false, share_stages boolean NOT NULL DEFAULT false,
 share_deadline boolean NOT NULL DEFAULT false, share_files boolean NOT NULL DEFAULT false,
 revision int NOT NULL DEFAULT 0, updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(org_id,id)
);
CREATE TABLE ws_team (
 org_id int NOT NULL, project_id int NOT NULL, account_id int NOT NULL,
 title varchar(80) NOT NULL DEFAULT '', responsibility varchar(350) NOT NULL DEFAULT '',
 PRIMARY KEY(org_id,project_id,account_id),
 FOREIGN KEY(org_id,project_id) REFERENCES ws_projects(org_id,id),
 FOREIGN KEY(org_id,account_id) REFERENCES ws_members(org_id,account_id)
);
CREATE TABLE ws_tasks (
 org_id int NOT NULL, project_id int NOT NULL, id serial PRIMARY KEY, title varchar(200) NOT NULL,
 description text NOT NULL DEFAULT '', stage int NOT NULL CHECK (stage>=0), assignee int,
 weight smallint NOT NULL DEFAULT 1 CHECK (weight IN (1,2,3,5,8,13)),
 priority text NOT NULL CHECK (priority in ('low','medium','high')),
 deadline date, approval boolean, feedback text NOT NULL DEFAULT '',
 status text NOT NULL DEFAULT 'todo' CHECK(status IN ('todo','doing','review','done','cancelled')),
 FOREIGN KEY(org_id,project_id) REFERENCES ws_projects(org_id,id),
 FOREIGN KEY(org_id,project_id,assignee) REFERENCES ws_team(org_id,project_id,account_id)
);
CREATE INDEX ws_tasks_by_project ON ws_tasks(org_id,project_id,assignee);
CREATE TABLE ws_history (
 org_id int NOT NULL, project_id int NOT NULL, id serial PRIMARY KEY, actor int NOT NULL,
 event text NOT NULL, before_value numeric(5,2), after_value numeric(5,2),
 created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(org_id,project_id) REFERENCES ws_projects(org_id,id),
 FOREIGN KEY(org_id,actor) REFERENCES ws_members(org_id,account_id)
);
CREATE INDEX ws_history_stream ON ws_history(org_id,project_id,id DESC);
CREATE TABLE ws_messages (
 org_id int NOT NULL, project_id int NOT NULL, id serial PRIMARY KEY, author int NOT NULL,
 body text NOT NULL, shared boolean NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(org_id,project_id) REFERENCES ws_projects(org_id,id),
 FOREIGN KEY(org_id,author) REFERENCES ws_members(org_id,account_id)
);
CREATE INDEX ws_messages_stream ON ws_messages(org_id,project_id,id DESC);
CREATE TABLE ws_files (
 org_id int NOT NULL, project_id int NOT NULL, id serial PRIMARY KEY, author int NOT NULL,
 name varchar(255) NOT NULL, content bytea NOT NULL CHECK(octet_length(content) BETWEEN 1 AND 4194304),
 shared boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(org_id,project_id) REFERENCES ws_projects(org_id,id),
 FOREIGN KEY(org_id,author) REFERENCES ws_members(org_id,account_id)
);
CREATE INDEX ws_files_by_project ON ws_files(org_id,project_id);
CREATE TABLE ws_reviews (
 org_id int NOT NULL, project_id int NOT NULL, account_id int NOT NULL, report_time timestamptz NOT NULL,
 accepted boolean NOT NULL, comment text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(org_id,project_id,account_id,report_time),
 FOREIGN KEY(org_id,project_id) REFERENCES ws_projects(org_id,id),
 FOREIGN KEY(org_id,account_id) REFERENCES ws_members(org_id,account_id)
);
