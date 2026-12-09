create or replace function public.crm_public_organization_id()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  matching_organizations bigint;
  target_organization_id uuid;
begin
  select count(*) into matching_organizations
  from public.organizations
  where name = 'Social House Learning';

  if matching_organizations <> 1 then
    raise exception 'Expected exactly one Social House Learning organization; found %', matching_organizations;
  end if;

  select id into target_organization_id
  from public.organizations
  where name = 'Social House Learning';

  return target_organization_id;
end;
$$;

create or replace function public.crm_public_currency_code()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select nullif(o.settings ->> 'currency_code', '')
  from public.organizations o
  where o.id = public.crm_public_organization_id();
$$;

create or replace function public.crm_set_public_currency(currency_code text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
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
  where o.id = public.crm_public_organization_id();

  if not found then
    raise exception 'Social House Learning organization was not found';
  end if;
end;
$$;

revoke all on function public.crm_public_organization_id() from public, anon, authenticated;
revoke all on function public.crm_public_currency_code() from public, anon, authenticated;
revoke all on function public.crm_set_public_currency(text) from public, anon, authenticated;
grant execute on function public.crm_public_organization_id() to anon, authenticated;
grant execute on function public.crm_public_currency_code() to anon, authenticated;
grant execute on function public.crm_set_public_currency(text) to anon, authenticated;

create policy "Public SHL CRM access to companies"
on public.companies for all to anon
using (organization_id = public.crm_public_organization_id())
with check (organization_id = public.crm_public_organization_id());

create policy "Public SHL CRM access to contacts"
on public.contacts for all to anon
using (organization_id = public.crm_public_organization_id())
with check (organization_id = public.crm_public_organization_id());

create policy "Public SHL CRM access to leads"
on public.leads for all to anon
using (organization_id = public.crm_public_organization_id())
with check (organization_id = public.crm_public_organization_id());

create policy "Public SHL CRM access to deals"
on public.deals for all to anon
using (organization_id = public.crm_public_organization_id())
with check (organization_id = public.crm_public_organization_id());

create policy "Public SHL CRM access to tasks"
on public.tasks for all to anon
using (organization_id = public.crm_public_organization_id())
with check (organization_id = public.crm_public_organization_id());

create policy "Public SHL CRM access to follow-ups"
on public.follow_ups for all to anon
using (organization_id = public.crm_public_organization_id())
with check (organization_id = public.crm_public_organization_id());

create policy "Public SHL CRM access to activities"
on public.activities for all to anon
using (organization_id = public.crm_public_organization_id())
with check (organization_id = public.crm_public_organization_id());

grant select, insert, update, delete on
  public.companies,
  public.contacts,
  public.leads,
  public.deals,
  public.tasks,
  public.follow_ups,
  public.activities
to anon;

create or replace function public.convert_crm_lead(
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
    caller_organization_id := public.crm_public_organization_id();
  else
    select p.organization_id
      into caller_organization_id
      from public.profiles p
      where p.id = (select auth.uid());
  end if;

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

grant execute on function public.convert_crm_lead(uuid, boolean, numeric) to anon;
grant execute on function public.crm_won_revenue(timestamptz, timestamptz) to anon;
