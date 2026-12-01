-- NEXORA initial multi-tenant schema
create extension if not exists pgcrypto;

create type public.member_role as enum ('owner','admin','manager','member');
create type public.agent_status as enum ('draft','active','paused','archived');
create type public.task_status as enum ('pending','assigned','running','review','completed','failed','cancelled','waiting_approval');
create type public.task_priority as enum ('low','normal','high','urgent');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organization_members (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.member_role not null default 'member',
  joined_at timestamptz not null default now(),
  primary key (organization_id,user_id)
);

create table public.departments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '',
  created_at timestamptz not null default now(),
  unique (organization_id,name)
);

create table public.agents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  department_id uuid references public.departments(id) on delete set null,
  name text not null check (char_length(name) between 2 and 80),
  role_title text not null default 'AI Assistant',
  instructions text not null default '',
  provider text not null default 'mock' check (provider in ('mock','openai','anthropic','google','custom')),
  model text not null default 'mock-v1',
  status public.agent_status not null default 'draft',
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 120),
  description text not null default '',
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  title text not null check (char_length(title) between 2 and 180),
  description text not null default '',
  status public.task_status not null default 'pending',
  priority public.task_priority not null default 'normal',
  created_by uuid not null references auth.users(id),
  due_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.task_assignments (
  task_id uuid not null references public.tasks(id) on delete cascade,
  agent_id uuid not null references public.agents(id) on delete cascade,
  assigned_at timestamptz not null default now(),
  primary key (task_id,agent_id)
);

create table public.agent_runs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  task_id uuid references public.tasks(id) on delete set null,
  agent_id uuid references public.agents(id) on delete set null,
  status text not null default 'queued' check (status in ('queued','running','succeeded','failed','cancelled')),
  input jsonb not null default '{}'::jsonb,
  output jsonb,
  error_message text,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.agent_messages (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  task_id uuid references public.tasks(id) on delete cascade,
  sender_agent_id uuid references public.agents(id) on delete set null,
  recipient_agent_id uuid references public.agents(id) on delete set null,
  content text not null check (char_length(content) <= 20000),
  created_at timestamptz not null default now()
);

create table public.knowledge_documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  title text not null,
  storage_path text,
  content_type text,
  uploaded_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table public.workflows (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  definition jsonb not null default '{"steps":[]}'::jsonb,
  enabled boolean not null default false,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table public.approvals (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  run_id uuid references public.agent_runs(id) on delete cascade,
  requested_by uuid references auth.users(id),
  decided_by uuid references auth.users(id),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  decision_note text,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  resource_type text not null,
  resource_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.usage_records (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  provider text not null default 'mock',
  model text not null default 'mock-v1',
  input_tokens integer not null default 0 check (input_tokens >= 0),
  output_tokens integer not null default 0 check (output_tokens >= 0),
  estimated_cost numeric(12,6) not null default 0 check (estimated_cost >= 0),
  created_at timestamptz not null default now()
);

create index organization_members_user_idx on public.organization_members(user_id);
create index departments_org_idx on public.departments(organization_id);
create index agents_org_idx on public.agents(organization_id);
create index tasks_org_status_idx on public.tasks(organization_id,status);
create index agent_runs_org_created_idx on public.agent_runs(organization_id,created_at desc);
create index audit_logs_org_created_idx on public.audit_logs(organization_id,created_at desc);
create index usage_records_org_created_idx on public.usage_records(organization_id,created_at desc);

-- Every exposed table has RLS enabled. Membership checks are tenant-scoped.
alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.departments enable row level security;
alter table public.agents enable row level security;
alter table public.projects enable row level security;
alter table public.tasks enable row level security;
alter table public.task_assignments enable row level security;
alter table public.agent_runs enable row level security;
alter table public.agent_messages enable row level security;
alter table public.knowledge_documents enable row level security;
alter table public.workflows enable row level security;
alter table public.approvals enable row level security;
alter table public.audit_logs enable row level security;
alter table public.usage_records enable row level security;

create policy "profile_select_self" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "profile_insert_self" on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
create policy "profile_update_self" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "organization_select_member" on public.organizations for select to authenticated
using (exists (select 1 from public.organization_members m where m.organization_id=id and m.user_id=(select auth.uid())));
create policy "organization_insert_creator" on public.organizations for insert to authenticated with check (created_by=(select auth.uid()));
create policy "organization_update_creator" on public.organizations for update to authenticated
using (created_by=(select auth.uid())) with check (created_by=(select auth.uid()));

create policy "membership_select_self" on public.organization_members for select to authenticated using (user_id=(select auth.uid()));
-- Memberships are created only by the guarded private RPC below; users cannot self-join arbitrary tenants.
create policy "membership_delete_self" on public.organization_members for delete to authenticated using (user_id=(select auth.uid()));

-- Private schema is not exposed through the Data API. This narrowly-scoped
-- SECURITY DEFINER function verifies the authenticated user and creates the
-- organization and owner membership atomically.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create or replace function private.create_organization(p_name text, p_slug text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare new_org_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required';
  end if;
  if char_length(trim(p_name)) not between 2 and 80 then
    raise exception 'Organization name must be 2-80 characters';
  end if;
  if lower(trim(p_slug)) !~ '^[a-z0-9-]{2,60}$' then
    raise exception 'Invalid organization slug';
  end if;
  insert into public.organizations(name, slug, created_by)
  values (trim(p_name), lower(trim(p_slug)), (select auth.uid()))
  returning id into new_org_id;
  insert into public.organization_members(organization_id, user_id, role)
  values (new_org_id, (select auth.uid()), 'owner');
  return new_org_id;
end;
$function$;
revoke all on function private.create_organization(text,text) from public;
grant execute on function private.create_organization(text,text) to authenticated;

create policy "task_assignments_select_member" on public.task_assignments for select to authenticated
using (exists (
  select 1 from public.tasks t
  join public.organization_members m on m.organization_id=t.organization_id
  where t.id=task_id and m.user_id=(select auth.uid())
));
create policy "task_assignments_insert_member" on public.task_assignments for insert to authenticated
with check (exists (
  select 1 from public.tasks t
  join public.agents a on a.id=agent_id and a.organization_id=t.organization_id
  join public.organization_members m on m.organization_id=t.organization_id
  where t.id=task_id and m.user_id=(select auth.uid())
));
create policy "task_assignments_delete_member" on public.task_assignments for delete to authenticated
using (exists (
  select 1 from public.tasks t
  join public.organization_members m on m.organization_id=t.organization_id
  where t.id=task_id and m.user_id=(select auth.uid())
));

-- Tenant-owned records can only be accessed by users with a membership row.
do $$
declare t text;
begin
  foreach t in array array['departments','agents','projects','tasks','agent_runs','agent_messages','knowledge_documents','workflows','approvals','audit_logs','usage_records'] loop
    execute format('create policy %I on public.%I for select to authenticated using (exists (select 1 from public.organization_members m where m.organization_id = %I.organization_id and m.user_id = (select auth.uid())))', t || '_select_member', t, t);
    execute format('create policy %I on public.%I for insert to authenticated with check (exists (select 1 from public.organization_members m where m.organization_id = %I.organization_id and m.user_id = (select auth.uid())))', t || '_insert_member', t, t);
    execute format('create policy %I on public.%I for update to authenticated using (exists (select 1 from public.organization_members m where m.organization_id = %I.organization_id and m.user_id = (select auth.uid()))) with check (exists (select 1 from public.organization_members m where m.organization_id = %I.organization_id and m.user_id = (select auth.uid())))', t || '_update_member', t, t, t);
    execute format('create policy %I on public.%I for delete to authenticated using (exists (select 1 from public.organization_members m where m.organization_id = %I.organization_id and m.user_id = (select auth.uid())))', t || '_delete_member', t, t);
  end loop;
end $$;

-- A new user receives a private profile row; no user-editable metadata is used for authorization.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $profile_trigger$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name',''));
  return new;
end;
$profile_trigger$;
revoke all on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- Explicit Data API grants; RLS remains the row-level authorization boundary.
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;

