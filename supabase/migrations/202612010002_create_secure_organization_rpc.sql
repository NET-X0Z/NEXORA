-- Secure tenant creation: authenticated creator becomes owner atomically.
create or replace function public.create_organization_safe(p_name text, p_slug text)
returns uuid language plpgsql security definer set search_path = ''
as $function$
declare new_org_id uuid; current_user_id uuid;
begin
  current_user_id := (select auth.uid());
  if current_user_id is null then raise exception 'Authentication required'; end if;
  if char_length(trim(p_name)) not between 2 and 80 then raise exception 'Organization name must be 2-80 characters'; end if;
  if lower(trim(p_slug)) !~ '^[a-z0-9-]{2,60}$' then raise exception 'Invalid organization slug'; end if;
  insert into public.organizations(name,slug,created_by) values(trim(p_name),lower(trim(p_slug)),current_user_id) returning id into new_org_id;
  insert into public.organization_members(organization_id,user_id,role) values(new_org_id,current_user_id,'owner');
  return new_org_id;
end;
$function$;
revoke all on function public.create_organization_safe(text,text) from public, anon;
grant execute on function public.create_organization_safe(text,text) to authenticated;
