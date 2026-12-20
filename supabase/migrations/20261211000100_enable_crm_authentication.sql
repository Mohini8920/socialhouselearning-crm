-- Store an admin-approved email before asking Supabase Auth to send an invite.
create table public.crm_invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  email text not null unique check (email = lower(btrim(email))),
  role text not null default 'member'
    check (role in ('admin', 'manager', 'member')),
  invited_by uuid references public.profiles (id) on delete set null,
  invited_at timestamptz not null default now(),
  accepted_at timestamptz,
  password_set_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.crm_invitations enable row level security;

revoke all on public.crm_invitations from public, anon, authenticated;
grant select on public.crm_invitations to authenticated;

-- Only admins can inspect invitation addresses; writes go through a checked RPC.
create policy "CRM admins can view invitations"
  on public.crm_invitations for select to authenticated
  using (
    exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.organization_id = crm_invitations.organization_id
        and p.role = 'admin'
    )
  );

-- Normalize and authorize an invitation before it can grant workspace membership.
create or replace function public.crm_create_invitation(target_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_organization_id uuid;
  normalized_email text := lower(btrim(target_email));
  existing_organization_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select p.organization_id
    into caller_organization_id
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'admin';

  if caller_organization_id is null then
    raise exception 'Only organization admins can invite CRM members';
  end if;

  if normalized_email is null
    or normalized_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'A valid account email is required';
  end if;

  if exists (
    select 1
    from auth.users u
    join public.profiles p on p.id = u.id
    where lower(u.email) = normalized_email
      and p.organization_id = caller_organization_id
  ) then
    raise exception 'CRM account already has access';
  end if;

  select i.organization_id
    into existing_organization_id
    from public.crm_invitations i
    where i.email = normalized_email;

  if existing_organization_id is not null
    and existing_organization_id <> caller_organization_id then
    raise exception 'This email is already invited to another organization';
  end if;

  insert into public.crm_invitations (
    organization_id, email, role, invited_by, invited_at, accepted_at
  )
  values (
    caller_organization_id, normalized_email, 'member', (select auth.uid()), now(), null
  )
  on conflict (email) do update
    set organization_id = excluded.organization_id,
        role = excluded.role,
        invited_by = excluded.invited_by,
        invited_at = excluded.invited_at,
        accepted_at = null,
        password_set_at = null
    where public.crm_invitations.organization_id = excluded.organization_id;

  if not found then
    raise exception 'This email is already invited to another organization';
  end if;
end;
$$;

revoke all on function public.crm_create_invitation(text) from public, anon;
grant execute on function public.crm_create_invitation(text) to authenticated;

-- Allow the invitee to set an initial password only after email verification.
create or replace function public.crm_can_set_invited_password()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users u
    join public.profiles p on p.id = u.id
    join public.crm_invitations i
      on i.email = lower(u.email)
      and i.organization_id = p.organization_id
    where u.id = (select auth.uid())
      and i.accepted_at is not null
      and i.password_set_at is null
  );
$$;

revoke all on function public.crm_can_set_invited_password() from public, anon;
grant execute on function public.crm_can_set_invited_password() to authenticated;

-- Attach an invited auth user to the approved organization when Supabase creates it.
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
      set accepted_at = now(),
          password_set_at = case
            when nullif(new.encrypted_password, '') is not null then now()
            else i.password_set_at
          end
      where i.email = lower(new.email)
        and i.organization_id = invited_organization_id
        and i.accepted_at is null;
  end if;

  return new;
end;
$$;

-- Record the first non-empty password written by the invitee.
create or replace function public.handle_crm_invitation_password_setup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.encrypted_password is distinct from old.encrypted_password
    and nullif(new.encrypted_password, '') is not null then
    update public.crm_invitations i
      set password_set_at = now()
      where i.email = lower(new.email)
        and i.accepted_at is not null
        and i.password_set_at is null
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

drop trigger if exists on_crm_invitation_password_setup on auth.users;
create trigger on_crm_invitation_password_setup
  after update of encrypted_password on auth.users
  for each row execute procedure public.handle_crm_invitation_password_setup();

-- Mark the invitation accepted when Supabase verifies the invitee's email.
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
      set accepted_at = now(),
          password_set_at = case
            when nullif(new.encrypted_password, '') is not null then now()
            else i.password_set_at
          end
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

drop trigger if exists on_crm_invitation_confirmed on auth.users;
create trigger on_crm_invitation_confirmed
  after update of email_confirmed_at on auth.users
  for each row execute procedure public.handle_crm_invitation_confirmation();

revoke all on function public.handle_new_auth_user() from public, anon, authenticated;
revoke all on function public.handle_crm_invitation_confirmation() from public, anon, authenticated;
revoke all on function public.handle_crm_invitation_password_setup() from public, anon, authenticated;

-- Keep CRM tables inaccessible to the anon role even though the earlier migration
-- temporarily enabled public access; authenticated membership policies remain.
drop policy if exists "Public SHL CRM access to companies" on public.companies;
drop policy if exists "Public SHL CRM access to contacts" on public.contacts;
drop policy if exists "Public SHL CRM access to leads" on public.leads;
drop policy if exists "Public SHL CRM access to deals" on public.deals;
drop policy if exists "Public SHL CRM access to tasks" on public.tasks;
drop policy if exists "Public SHL CRM access to follow-ups" on public.follow_ups;
drop policy if exists "Public SHL CRM access to activities" on public.activities;

revoke all on
  public.organizations, public.profiles, public.companies, public.contacts,
  public.leads, public.deals, public.tasks, public.follow_ups, public.activities,
  public.crm_invitations
  from anon;

revoke all on function public.crm_public_organization_id() from public, anon, authenticated;
revoke all on function public.crm_public_currency_code() from public, anon, authenticated;
revoke all on function public.crm_set_public_currency(text) from public, anon;
revoke all on function public.convert_crm_lead(uuid, boolean, numeric) from public, anon;
revoke all on function public.crm_won_revenue(timestamptz, timestamptz) from public, anon;

-- Retain reporting-currency updates for signed-in managers, but remove anonymous writes.
create or replace function public.crm_set_public_currency(currency_code text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_organization_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select p.organization_id
    into caller_organization_id
    from public.profiles p
    where p.id = (select auth.uid());

  if caller_organization_id is null
    or not public.can_manage_crm(caller_organization_id) then
    raise exception 'Only organization managers can update CRM settings';
  end if;

  if currency_code is not null
    and currency_code not in ('USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD', 'SGD') then
    raise exception 'Unsupported CRM reporting currency';
  end if;

  update public.organizations o
    set settings = case
      when currency_code is null then coalesce(o.settings, '{}'::jsonb) - 'currency_code'
      else jsonb_set(
        coalesce(o.settings, '{}'::jsonb),
        '{currency_code}',
        to_jsonb(currency_code),
        true
      )
    end
    where o.id = caller_organization_id;

  if not found then
    raise exception 'CRM organization was not found';
  end if;
end;
$$;

grant execute on function public.crm_set_public_currency(text) to authenticated;
