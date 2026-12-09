create extension if not exists pgcrypto;

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  organization_id uuid references public.organizations (id) on delete set null,
  full_name text,
  role text not null default 'member'
    check (role in ('admin', 'manager', 'member')),
  avatar_url text,
  preferences jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id)
);

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null,
  industry text,
  website text,
  email text,
  phone text,
  address text,
  notes text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id)
);

create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  company_id uuid,
  full_name text not null,
  email text,
  phone text,
  job_title text,
  address text,
  notes text,
  assigned_user_id uuid,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  constraint contacts_company_same_organization
    foreign key (organization_id, company_id)
    references public.companies (organization_id, id)
    on delete set null (company_id),
  constraint contacts_assignee_same_organization
    foreign key (organization_id, assigned_user_id)
    references public.profiles (organization_id, id)
    on delete set null (assigned_user_id)
);

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  full_name text not null,
  email text,
  phone text,
  company_name text,
  company_id uuid,
  converted_contact_id uuid,
  converted_deal_id uuid,
  source text,
  status text not null default 'new'
    check (status in ('new', 'contacted', 'qualified', 'converted', 'disqualified')),
  assigned_user_id uuid,
  notes text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  constraint leads_company_same_organization
    foreign key (organization_id, company_id)
    references public.companies (organization_id, id)
    on delete set null (company_id),
  constraint leads_assignee_same_organization
    foreign key (organization_id, assigned_user_id)
    references public.profiles (organization_id, id)
    on delete set null (assigned_user_id),
  constraint leads_converted_contact_same_organization
    foreign key (organization_id, converted_contact_id)
    references public.contacts (organization_id, id)
    on delete set null (converted_contact_id)
);

create table public.deals (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  title text not null,
  company_id uuid,
  contact_id uuid,
  value numeric(14, 2) not null default 0 check (value >= 0),
  stage text not null default 'qualification',
  status text not null default 'open'
    check (status in ('open', 'won', 'lost')),
  expected_close_date date,
  assigned_user_id uuid,
  notes text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  constraint deals_company_same_organization
    foreign key (organization_id, company_id)
    references public.companies (organization_id, id)
    on delete set null (company_id),
  constraint deals_contact_same_organization
    foreign key (organization_id, contact_id)
    references public.contacts (organization_id, id)
    on delete set null (contact_id),
  constraint deals_assignee_same_organization
    foreign key (organization_id, assigned_user_id)
    references public.profiles (organization_id, id)
    on delete set null (assigned_user_id)
);

alter table public.leads
  add constraint leads_converted_deal_same_organization
  foreign key (organization_id, converted_deal_id)
  references public.deals (organization_id, id)
  on delete set null (converted_deal_id);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  title text not null,
  description text,
  due_at timestamptz,
  priority text not null default 'medium'
    check (priority in ('low', 'medium', 'high', 'urgent')),
  status text not null default 'open'
    check (status in ('open', 'in_progress', 'completed', 'cancelled')),
  assigned_user_id uuid,
  lead_id uuid,
  contact_id uuid,
  deal_id uuid,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  constraint tasks_assignee_same_organization
    foreign key (organization_id, assigned_user_id)
    references public.profiles (organization_id, id)
    on delete set null (assigned_user_id),
  constraint tasks_lead_same_organization
    foreign key (organization_id, lead_id)
    references public.leads (organization_id, id)
    on delete set null (lead_id),
  constraint tasks_contact_same_organization
    foreign key (organization_id, contact_id)
    references public.contacts (organization_id, id)
    on delete set null (contact_id),
  constraint tasks_deal_same_organization
    foreign key (organization_id, deal_id)
    references public.deals (organization_id, id)
    on delete set null (deal_id)
);

create table public.follow_ups (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  title text not null,
  follow_up_type text not null default 'other'
    check (follow_up_type in ('call', 'email', 'meeting', 'other')),
  follow_up_at timestamptz not null,
  notes text,
  status text not null default 'pending'
    check (status in ('pending', 'completed', 'cancelled')),
  assigned_user_id uuid,
  lead_id uuid,
  contact_id uuid,
  deal_id uuid,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  constraint follow_ups_assignee_same_organization
    foreign key (organization_id, assigned_user_id)
    references public.profiles (organization_id, id)
    on delete set null (assigned_user_id),
  constraint follow_ups_lead_same_organization
    foreign key (organization_id, lead_id)
    references public.leads (organization_id, id)
    on delete set null (lead_id),
  constraint follow_ups_contact_same_organization
    foreign key (organization_id, contact_id)
    references public.contacts (organization_id, id)
    on delete set null (contact_id),
  constraint follow_ups_deal_same_organization
    foreign key (organization_id, deal_id)
    references public.deals (organization_id, id)
    on delete set null (deal_id)
);

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  activity_type text not null
    check (activity_type in ('call', 'meeting', 'email', 'note')),
  subject text not null,
  body text,
  occurred_at timestamptz not null default now(),
  lead_id uuid,
  contact_id uuid,
  deal_id uuid,
  actor_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  constraint activities_actor_same_organization
    foreign key (organization_id, actor_id)
    references public.profiles (organization_id, id)
    on delete set null (actor_id),
  constraint activities_lead_same_organization
    foreign key (organization_id, lead_id)
    references public.leads (organization_id, id)
    on delete set null (lead_id),
  constraint activities_contact_same_organization
    foreign key (organization_id, contact_id)
    references public.contacts (organization_id, id)
    on delete set null (contact_id),
  constraint activities_deal_same_organization
    foreign key (organization_id, deal_id)
    references public.deals (organization_id, id)
    on delete set null (deal_id)
);

create index profiles_organization_id_idx on public.profiles (organization_id);
create index companies_organization_name_idx on public.companies (organization_id, name);
create index contacts_organization_name_idx on public.contacts (organization_id, full_name);
create index contacts_company_id_idx on public.contacts (company_id);
create index leads_organization_status_idx on public.leads (organization_id, status);
create index leads_assigned_user_idx on public.leads (assigned_user_id);
create index deals_organization_status_idx on public.deals (organization_id, status);
create index deals_expected_close_date_idx on public.deals (expected_close_date);
create index tasks_organization_status_due_idx on public.tasks (organization_id, status, due_at);
create index follow_ups_organization_status_date_idx on public.follow_ups (organization_id, status, follow_up_at);
create index activities_organization_created_idx on public.activities (organization_id, created_at desc);
create index activities_lead_idx on public.activities (lead_id);
create index activities_contact_idx on public.activities (contact_id);
create index activities_deal_idx on public.activities (deal_id);

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, nullif(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_auth_user();

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'organizations', 'profiles', 'companies', 'contacts', 'leads',
    'deals', 'tasks', 'follow_ups', 'activities'
  ]
  loop
    execute format(
      'create trigger %I_set_updated_at before update on public.%I for each row execute procedure public.set_updated_at()',
      table_name,
      table_name
    );
  end loop;
end;
$$;

create function public.is_crm_member(target_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.organization_id = target_organization_id
  );
$$;

create function public.can_manage_crm(target_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.organization_id = target_organization_id
      and p.role in ('admin', 'manager')
  );
$$;

create function public.crm_won_revenue(
  from_date timestamptz default null,
  to_date timestamptz default null
)
returns numeric
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(sum(d.value), 0)::numeric
  from public.deals d
  where d.status = 'won'
    and (from_date is null or d.created_at >= from_date)
    and (to_date is null or d.created_at < to_date);
$$;

create function public.assign_crm_member_role(
  target_profile_id uuid,
  new_role text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_organization_id uuid;
  caller_role text;
begin
  if auth.uid() is null or new_role not in ('admin', 'manager', 'member') then
    raise exception 'Invalid role assignment';
  end if;

  select p.organization_id, p.role
    into caller_organization_id, caller_role
    from public.profiles p
    where p.id = (select auth.uid());

  if caller_role <> 'admin' or caller_organization_id is null then
    raise exception 'Only organization admins can assign CRM roles';
  end if;

  if target_profile_id = (select auth.uid()) then
    raise exception 'You cannot change your own CRM role';
  end if;

  update public.profiles
    set role = new_role
    where id = target_profile_id
      and organization_id = caller_organization_id;

  if not found then
    raise exception 'CRM member not found in your organization';
  end if;
end;
$$;

create function public.convert_crm_lead(
  target_lead_id uuid,
  create_deal boolean default false,
  deal_value numeric default 0
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_organization_id uuid;
  source_lead public.leads%rowtype;
  target_company_id uuid;
  target_contact_id uuid;
  target_deal_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select p.organization_id
    into caller_organization_id
    from public.profiles p
    where p.id = (select auth.uid());

  if caller_organization_id is null then
    raise exception 'CRM organization membership required';
  end if;

  select l.*
    into source_lead
    from public.leads l
    where l.id = target_lead_id
      and l.organization_id = caller_organization_id
    for update;

  if not found then
    raise exception 'Lead not found';
  end if;
  if source_lead.status = 'converted' then
    raise exception 'Lead has already been converted';
  end if;
  if create_deal and (deal_value is null or deal_value < 0) then
    raise exception 'Deal value must be zero or greater';
  end if;

  target_company_id := source_lead.company_id;
  if target_company_id is null and nullif(btrim(source_lead.company_name), '') is not null then
    select c.id
      into target_company_id
      from public.companies c
      where c.organization_id = caller_organization_id
        and lower(c.name) = lower(btrim(source_lead.company_name))
      limit 1;

    if target_company_id is null then
      insert into public.companies (organization_id, name, created_by)
        values (
          caller_organization_id,
          btrim(source_lead.company_name),
          (select auth.uid())
        )
        returning id into target_company_id;
    end if;
  end if;

  insert into public.contacts (
    organization_id, full_name, email, phone, company_id,
    assigned_user_id, notes, created_by
  )
  values (
    caller_organization_id, source_lead.full_name, source_lead.email,
    source_lead.phone, target_company_id, source_lead.assigned_user_id,
    source_lead.notes, (select auth.uid())
  )
  returning id into target_contact_id;

  if create_deal then
    insert into public.deals (
      organization_id, title, company_id, contact_id, value, stage,
      assigned_user_id, created_by
    )
    values (
      caller_organization_id,
      source_lead.full_name || ' opportunity',
      target_company_id,
      target_contact_id,
      deal_value,
      'qualification',
      source_lead.assigned_user_id,
      (select auth.uid())
    )
    returning id into target_deal_id;
  end if;

  update public.leads
    set status = 'converted',
        company_id = target_company_id,
        converted_contact_id = target_contact_id,
        converted_deal_id = target_deal_id
    where id = source_lead.id
      and organization_id = caller_organization_id;

  insert into public.activities (
    organization_id, activity_type, subject, body, lead_id, contact_id,
    deal_id, actor_id
  )
  values (
    caller_organization_id, 'note', 'Lead converted',
    'Lead converted into a contact' ||
      case when target_company_id is not null then ' and company' else '' end ||
      case when target_deal_id is not null then ' and deal' else '' end || '.',
    source_lead.id, target_contact_id, target_deal_id, (select auth.uid())
  );

  return jsonb_build_object(
    'contact_id', target_contact_id,
    'company_id', target_company_id,
    'deal_id', target_deal_id
  );
end;
$$;

alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.companies enable row level security;
alter table public.contacts enable row level security;
alter table public.leads enable row level security;
alter table public.deals enable row level security;
alter table public.tasks enable row level security;
alter table public.follow_ups enable row level security;
alter table public.activities enable row level security;

create policy "Organization members can view their organization"
  on public.organizations for select to authenticated
  using (public.is_crm_member(id));
create policy "Organization managers can update their organization"
  on public.organizations for update to authenticated
  using (public.can_manage_crm(id))
  with check (public.can_manage_crm(id));

create policy "Users can view their own profile and member profiles"
  on public.profiles for select to authenticated
  using (
    id = (select auth.uid())
    or (
      organization_id is not null
      and public.is_crm_member(organization_id)
    )
  );
create policy "Users can update their own profile"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

revoke all on
  public.organizations, public.profiles, public.companies, public.contacts,
  public.leads, public.deals, public.tasks, public.follow_ups, public.activities
  from public, anon, authenticated;

grant select on public.organizations to authenticated;
grant update (name, settings) on public.organizations to authenticated;
grant select on public.profiles to authenticated;
grant update (full_name, avatar_url, preferences) on public.profiles to authenticated;
grant select, insert, update, delete
  on public.companies, public.contacts, public.leads, public.deals,
     public.tasks, public.follow_ups, public.activities
  to authenticated;

revoke all on function public.is_crm_member(uuid) from public, anon;
revoke all on function public.can_manage_crm(uuid) from public, anon;
grant execute on function public.is_crm_member(uuid) to authenticated;
grant execute on function public.can_manage_crm(uuid) to authenticated;
revoke all on function public.assign_crm_member_role(uuid, text) from public, anon;
revoke all on function public.convert_crm_lead(uuid, boolean, numeric) from public, anon;
revoke all on function public.crm_won_revenue(timestamptz, timestamptz) from public, anon;
grant execute on function public.assign_crm_member_role(uuid, text) to authenticated;
grant execute on function public.convert_crm_lead(uuid, boolean, numeric) to authenticated;
grant execute on function public.crm_won_revenue(timestamptz, timestamptz) to authenticated;

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'companies', 'contacts', 'leads', 'deals',
    'tasks', 'follow_ups', 'activities'
  ]
  loop
    execute format(
      'create policy %I on public.%I for select to authenticated using (public.is_crm_member(organization_id))',
      table_name || '_members_select',
      table_name
    );
    execute format(
      'create policy %I on public.%I for insert to authenticated with check (public.is_crm_member(organization_id))',
      table_name || '_members_insert',
      table_name
    );
    execute format(
      'create policy %I on public.%I for update to authenticated using (public.is_crm_member(organization_id)) with check (public.is_crm_member(organization_id))',
      table_name || '_members_update',
      table_name
    );
    execute format(
      'create policy %I on public.%I for delete to authenticated using (public.can_manage_crm(organization_id))',
      table_name || '_managers_delete',
      table_name
    );
  end loop;
end;
$$;

comment on table public.organizations is 'CRM tenant organizations. Provisioned by an administrator; no demo organizations are seeded.';
comment on table public.profiles is 'Supabase-authenticated CRM users. Role and organization membership require administrator provisioning.';
