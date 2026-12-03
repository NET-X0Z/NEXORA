-- NEXORA web security hardening
-- Exposes only a narrow, authenticated RPC for organization creation.
-- The original private.create_organization function remains the authority.

create or replace function public.create_organization_for_current_user(
  p_name text,
  p_slug text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required';
  end if;

  return private.create_organization(p_name, p_slug);
end;
$function$;

revoke all on function public.create_organization_for_current_user(text, text) from public, anon;
grant execute on function public.create_organization_for_current_user(text, text) to authenticated;

-- Audit rows must not be directly inserted, updated, or deleted by browser clients.
-- The RPC binds actor_id to auth.uid() and verifies tenant membership.
drop policy if exists audit_logs_insert_member on public.audit_logs;
drop policy if exists audit_logs_update_member on public.audit_logs;
drop policy if exists audit_logs_delete_member on public.audit_logs;

create or replace function public.append_audit_log(
  p_organization_id uuid,
  p_action text,
  p_resource_type text,
  p_resource_id text default null,
  p_metadata jsonb default '{}'::jsonb
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $function$
declare
  new_log_id bigint;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required';
  end if;

  if p_action is null or char_length(p_action) not between 1 and 100 then
    raise exception 'Invalid audit action';
  end if;
  if p_resource_type is null or char_length(p_resource_type) not between 1 and 80 then
    raise exception 'Invalid resource type';
  end if;
  if p_resource_id is not null and char_length(p_resource_id) > 120 then
    raise exception 'Invalid resource id';
  end if;
  if p_metadata is null or jsonb_typeof(p_metadata) <> 'object'
     or octet_length(p_metadata::text) > 4096 then
    raise exception 'Invalid audit metadata';
  end if;

  if not exists (
    select 1
    from public.organization_members m
    where m.organization_id = p_organization_id
      and m.user_id = (select auth.uid())
  ) then
    raise exception 'Organization membership required';
  end if;

  insert into public.audit_logs (
    organization_id, actor_id, action, resource_type, resource_id, metadata
  )
  values (
    p_organization_id, (select auth.uid()), p_action, p_resource_type, p_resource_id, p_metadata
  )
  returning id into new_log_id;

  return new_log_id;
end;
$function$;

revoke all on function public.append_audit_log(uuid, text, text, text, jsonb) from public, anon;
grant execute on function public.append_audit_log(uuid, text, text, text, jsonb) to authenticated;

-- Usage data is read-only for authenticated browser clients.
-- Future metering writes must be performed by a trusted server-side service.
drop policy if exists usage_records_insert_member on public.usage_records;
drop policy if exists usage_records_update_member on public.usage_records;
drop policy if exists usage_records_delete_member on public.usage_records;

-- Bind agent run records to the authenticated creator.
alter table public.agent_runs
  add column if not exists created_by uuid references auth.users(id) on delete set null;

drop policy if exists agent_runs_insert_member on public.agent_runs;
drop policy if exists agent_runs_update_member on public.agent_runs;
drop policy if exists agent_runs_delete_member on public.agent_runs;

create policy agent_runs_insert_creator on public.agent_runs
for insert to authenticated
with check (
  created_by = (select auth.uid())
  and exists (
    select 1 from public.organization_members m
    where m.organization_id = agent_runs.organization_id
      and m.user_id = (select auth.uid())
  )
);

create policy agent_runs_update_creator on public.agent_runs
for update to authenticated
using (
  created_by = (select auth.uid())
  and exists (
    select 1 from public.organization_members m
    where m.organization_id = agent_runs.organization_id
      and m.user_id = (select auth.uid())
  )
)
with check (
  created_by = (select auth.uid())
  and exists (
    select 1 from public.organization_members m
    where m.organization_id = agent_runs.organization_id
      and m.user_id = (select auth.uid())
  )
);
