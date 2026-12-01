-- Replace the exposed SECURITY DEFINER RPC with an internal trigger.
-- Organization inserts remain protected by organization_insert_creator RLS.
drop function if exists public.create_organization_safe(text,text);

create or replace function private.add_organization_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  insert into public.organization_members(organization_id,user_id,role)
  values (new.id,new.created_by,'owner');
  return new;
end;
$function$;

revoke all on function private.add_organization_owner() from public, anon, authenticated;

drop trigger if exists on_organization_created_add_owner on public.organizations;
create trigger on_organization_created_add_owner
after insert on public.organizations
for each row execute function private.add_organization_owner();
