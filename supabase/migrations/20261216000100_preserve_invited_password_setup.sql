-- Email confirmation establishes invitation acceptance; it does not prove that
-- the invitee has chosen a password.
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  invited_organization_id uuid;
  invited_role text;
begin
  select i.organization_id, i.role
    into invited_organization_id, invited_role
    from public.crm_invitations i
    where i.email = lower(new.email)
      and i.accepted_at is null;

  insert into public.profiles (id, full_name, organization_id, role)
  values (
    new.id,
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    invited_organization_id,
    coalesce(invited_role, 'member')
  )
  on conflict (id) do nothing;

  if invited_organization_id is not null
    and new.email_confirmed_at is not null then
    update public.crm_invitations i
      set accepted_at = now()
      where i.email = lower(new.email)
        and i.organization_id = invited_organization_id
        and i.accepted_at is null;
  end if;

  return new;
end;
$$;

-- Only the password-change trigger records password_set_at.
create or replace function public.handle_crm_invitation_confirmation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email_confirmed_at is not null
    and old.email_confirmed_at is null then
    update public.crm_invitations i
      set accepted_at = now()
      where i.email = lower(new.email)
        and i.accepted_at is null
        and exists (
          select 1
          from public.profiles p
          where p.id = new.id
            and p.organization_id = i.organization_id
        );
  end if;

  return new;
end;
$$;

-- Earlier confirmation triggers wrote the same timestamp to both fields.
-- Clear only those rows; a separately set password has a later timestamp.
update public.crm_invitations
  set password_set_at = null
  where accepted_at is not null
    and password_set_at = accepted_at;
