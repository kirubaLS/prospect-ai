-- Client projects: folders that group a workspace's searches (for agencies).
create table clients (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  unique (workspace_id, name)
);
alter table clients enable row level security;
alter table clients force row level security;
create policy workspace_rows on clients using (current_setting('app.system', true) = 'on' or workspace_id = current_setting('app.workspace_id', true));

-- Keys for calling the API from other software. Only a hash of the key is kept.
create table api_keys (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  name text not null,
  key_hash text not null unique,
  hint text not null,
  created_by text references users(id) on delete set null,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);
create index api_keys_workspace on api_keys(workspace_id);

-- Where to tell the customer's own software that a search finished.
alter table workspaces add column webhook_url text;
alter table workspaces add column webhook_secret text;
