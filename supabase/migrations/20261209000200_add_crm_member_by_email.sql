create function public.add_crm_member_by_email(target_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_organization_id uuid;
  caller_role text;
  target_profile_id uuid;
  target_organization_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select p.organization_id, p.role
    into caller_organization_id, caller_role
    from public.profiles p
    where p.id = (select auth.uid());

  if caller_role is distinct from 'admin' or caller_organization_id is null then
    raise exception 'Only organization admins can add CRM members';
  end if;

  if nullif(btrim(target_email), '') is null then
    raise exception 'A valid account email is required';
  end if;

  select p.id, p.organization_id
    into target_profile_id, target_organization_id
    from auth.users u
    join public.profiles p on p.id = u.id
    where lower(u.email) = lower(btrim(target_email))
    limit 1;

  if target_profile_id is null then
    raise exception 'CRM account not found';
  end if;

  if target_organization_id = caller_organization_id then
    return;
  end if;

  if target_organization_id is not null then
    raise exception 'CRM member already belongs to another organization';
  end if;

  update public.profiles
    set organization_id = caller_organization_id,
        role = 'member'
    where id = target_profile_id
      and organization_id is null;

  if not found then
    raise exception 'CRM member could not be added';
  end if;
end;
$$;

revoke all on function public.add_crm_member_by_email(text) from public, anon;
grant execute on function public.add_crm_member_by_email(text) to authenticated;
