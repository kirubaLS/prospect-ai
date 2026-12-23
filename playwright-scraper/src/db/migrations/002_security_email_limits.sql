-- Row-level security: a second lock under the workspace filter in the queries.
-- The server sets app.workspace_id for every query made while answering a
-- signed-in request; rows of other workspaces are then invisible even to a
-- query that forgot its filter. Workers, clean-up and admin tasks run with
-- app.system = 'on'. With neither set, nothing is visible.
-- Note: a database superuser (or a role with BYPASSRLS) is not bound by this;
-- the server warns at start when it runs as one.
alter table searches enable row level security;
alter table searches force row level security;
create policy workspace_rows on searches using (current_setting('app.system', true) = 'on' or workspace_id = current_setting('app.workspace_id', true));
alter table people enable row level security;
alter table people force row level security;
create policy workspace_rows on people using (current_setting('app.system', true) = 'on' or workspace_id = current_setting('app.workspace_id', true));
alter table evidence enable row level security;
alter table evidence force row level security;
create policy workspace_rows on evidence using (current_setting('app.system', true) = 'on' or workspace_id = current_setting('app.workspace_id', true));
alter table usage_ledger enable row level security;
alter table usage_ledger force row level security;
create policy workspace_rows on usage_ledger using (current_setting('app.system', true) = 'on' or workspace_id = current_setting('app.workspace_id', true));
alter table audit_log enable row level security;
alter table audit_log force row level security;
create policy workspace_rows on audit_log using (current_setting('app.system', true) = 'on' or workspace_id = current_setting('app.workspace_id', true));

-- One-time links for choosing a new password. Only the hash of the token is kept.
create table password_resets (
  token_hash text primary key,
  user_id text not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz
);

-- Calls started per second for each outside service, counted across every worker.
create table gateway_windows (
  service text primary key,
  window_start timestamptz not null,
  count int not null
);
