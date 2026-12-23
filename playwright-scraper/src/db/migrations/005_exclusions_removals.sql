-- A workspace's do-not-contact list: people (LinkedIn profile) and companies (website domain).
create table workspace_exclusions (
  id bigserial primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  kind text not null check (kind in ('profile', 'domain')),
  value text not null,
  created_at timestamptz not null default now(),
  unique (workspace_id, kind, value)
);
alter table workspace_exclusions enable row level security;
alter table workspace_exclusions force row level security;
create policy workspace_rows on workspace_exclusions using (current_setting('app.system', true) = 'on' or workspace_id = current_setting('app.workspace_id', true));
create index people_workspace_profile on people(workspace_id) where profile_url is not null;

-- Requests from people who want their data removed, sent from the public page; handled on the operator screen.
create table removal_requests (
  id bigserial primary key,
  profile_url text not null,
  email text,
  note text,
  status text not null default 'open' check (status in ('open', 'removed', 'dismissed')),
  ip text,
  created_at timestamptz not null default now(),
  handled_at timestamptz
);
create index removal_requests_open on removal_requests(created_at) where status = 'open';
