-- Accounts
create table workspaces (
  id text primary key,
  name text not null,
  plan text not null default 'free',
  billing_customer_id text,
  billing_subscription_id text,
  plan_renews_at timestamptz,
  created_at timestamptz not null default now()
);
create table users (
  id text primary key,
  email text not null unique,
  name text not null default '',
  password_hash text not null,
  created_at timestamptz not null default now(),
  last_login_at timestamptz
);
create table memberships (
  user_id text not null references users(id) on delete cascade,
  workspace_id text not null references workspaces(id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'member')),
  created_at timestamptz not null default now(),
  primary key (user_id, workspace_id)
);
create table sessions (
  token_hash text primary key,
  user_id text not null references users(id) on delete cascade,
  workspace_id text not null references workspaces(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  ip text,
  user_agent text
);
create index sessions_user on sessions(user_id);
create table invites (
  token_hash text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  email text not null,
  role text not null check (role in ('admin', 'member')),
  invited_by text references users(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  accepted_at timestamptz
);

-- Searches. `state` is the whole run (settings, progress, reserve lists) and
-- `rows` the result rows, so a search survives restarts and can be resumed.
-- `task` is the work waiting for a worker; task_status drives the queue.
create table searches (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  created_by text references users(id) on delete set null,
  owner_token text,
  label text not null default '',
  status text not null,
  state jsonb not null,
  rows jsonb not null default '[]'::jsonb,
  upload bytea,
  task jsonb,
  task_status text check (task_status in ('queued', 'running')),
  locked_by text,
  heartbeat_at timestamptz,
  attempts int not null default 0,
  stop_requested boolean not null default false,
  queued_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index searches_workspace on searches(workspace_id, created_at desc);
create index searches_queue on searches(queued_at) where task_status = 'queued';
create index searches_running on searches(workspace_id) where task_status = 'running';

-- People and evidence in plain columns (written when a search settles), for
-- reporting, deletion requests and retention.
create table people (
  id bigserial primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  search_id text not null references searches(id) on delete cascade,
  person_key text not null,
  company text, name text, title text, profile_url text, location text,
  icp_fit int, buying_role text, verification text, activity text,
  unique (search_id, person_key)
);
create index people_profile on people(lower(profile_url));
create table evidence (
  id bigserial primary key,
  person_id bigint not null references people(id) on delete cascade,
  workspace_id text not null,
  claims text[], source_url text, quote text, checked_at text, provider text
);

-- One row per billable event. unique_key makes a retried job unable to count twice.
create table usage_ledger (
  id bigserial primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  search_id text,
  kind text not null,
  units int not null default 1,
  cost numeric(12, 5) not null default 0,
  unique_key text not null unique,
  created_at timestamptz not null default now()
);
create index usage_workspace_month on usage_ledger(workspace_id, kind, created_at);

-- Public facts looked up recently (web search answers, activity labels), shared by all workspaces.
create table lookup_cache (
  key text primary key,
  value jsonb not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index lookup_cache_expires on lookup_cache(expires_at);

-- Fixed-window request counters shared by every API copy.
create table rate_limits (
  key text not null,
  window_start timestamptz not null,
  count int not null default 0,
  primary key (key, window_start)
);

create table audit_log (
  id bigserial primary key,
  workspace_id text,
  user_id text,
  action text not null,
  detail jsonb,
  ip text,
  created_at timestamptz not null default now()
);
create index audit_workspace on audit_log(workspace_id, created_at desc);

-- People who asked to be removed: never stored or shown again.
create table suppressions (
  id bigserial primary key,
  profile_url text,
  name text,
  company text,
  reason text,
  created_at timestamptz not null default now()
);
create unique index suppressions_profile on suppressions(lower(profile_url)) where profile_url is not null;

-- Payment-provider events already handled (a repeated delivery is ignored).
create table billing_events (
  id text primary key,
  type text,
  received_at timestamptz not null default now()
);
