-- Saved customer descriptions: written once, reused for every new search.
create table customer_profiles (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  created_by text references users(id) on delete set null,
  name text not null,
  brief text not null default '',
  spec jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, name)
);
alter table customer_profiles enable row level security;
alter table customer_profiles force row level security;
create policy workspace_rows on customer_profiles using (current_setting('app.system', true) = 'on' or workspace_id = current_setting('app.workspace_id', true));
