create index if not exists activities_organization_occurred_idx
  on public.activities (organization_id, occurred_at desc);

create index if not exists activities_organization_actor_idx
  on public.activities (organization_id, actor_id);

create or replace function public.crm_activity_owners()
returns table (
  id uuid,
  full_name text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_org_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select p.organization_id
    into v_org_id
    from public.profiles p
    where p.id = (select auth.uid());

  if v_org_id is null then
    raise exception 'CRM organization membership required';
  end if;

  return query
  select
    p.id,
    coalesce(nullif(btrim(p.full_name), ''), 'Team member') as full_name
  from public.profiles p
  where p.organization_id = v_org_id
  order by full_name asc;
end;
$$;

create or replace function public.crm_activity_stats(
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_types text[] default null,
  p_owner text default null,
  p_group_by text default 'day',
  p_search text default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_org_id uuid;
  v_group_by text;
  v_owner_uuid uuid;
  v_owner_unassigned boolean := false;
  v_search text;
  v_has_types boolean := false;
  v_comp_curr_from timestamptz;
  v_comp_curr_to timestamptz;
  v_comp_prev_from timestamptz;
  v_comp_prev_to timestamptz;
  v_comp_days integer;
  v_comp_is_bounded boolean := false;
  v_summary jsonb;
  v_previous jsonb;
  v_timeline jsonb;
  v_by_type jsonb;
  v_by_owner jsonb;
  v_by_weekday_hour jsonb;
  v_by_stage jsonb;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select p.organization_id
    into v_org_id
    from public.profiles p
    where p.id = (select auth.uid());

  if v_org_id is null then
    raise exception 'CRM organization membership required';
  end if;

  v_group_by := case
    when p_group_by in ('day', 'week', 'month') then p_group_by
    else 'day'
  end;
  v_search := nullif(btrim(coalesce(p_search, '')), '');
  v_has_types := p_types is not null and coalesce(array_length(p_types, 1), 0) > 0;

  if p_owner = 'unassigned' then
    v_owner_unassigned := true;
  elsif p_owner ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    v_owner_uuid := p_owner::uuid;
  end if;

  if p_from is not null and p_to is not null and p_to > p_from then
    v_comp_is_bounded := true;
    v_comp_curr_from := p_from;
    v_comp_curr_to := p_to;
    v_comp_prev_from := p_from - (p_to - p_from);
    v_comp_prev_to := p_from;
    v_comp_days := greatest(1, round(extract(epoch from (p_to - p_from)) / 86400.0)::integer);
  elsif p_from is not null and p_to is null then
    v_comp_is_bounded := true;
    v_comp_curr_from := p_from;
    v_comp_curr_to := now();
    v_comp_prev_from := p_from - (now() - p_from);
    v_comp_prev_to := p_from;
    v_comp_days := greatest(1, round(extract(epoch from (now() - p_from)) / 86400.0)::integer);
  elsif p_from is null and p_to is null then
    -- When no date filter is selected, compare trailing 30d vs prior 30d for % trend
    v_comp_curr_to := now();
    v_comp_curr_from := now() - interval '30 days';
    v_comp_prev_to := v_comp_curr_from;
    v_comp_prev_from := v_comp_curr_from - interval '30 days';
    v_comp_days := 30;
  end if;

  with filtered as (
    select a.*
    from public.activities a
    where a.organization_id = v_org_id
      and (p_from is null or a.occurred_at >= p_from)
      and (p_to is null or a.occurred_at < p_to)
      and (not v_has_types or a.activity_type = any(p_types))
      and (
        (not v_owner_unassigned and v_owner_uuid is null)
        or (v_owner_unassigned and a.actor_id is null)
        or (v_owner_uuid is not null and a.actor_id = v_owner_uuid)
      )
      and (
        v_search is null
        or a.subject ilike '%' || v_search || '%'
        or coalesce(a.body, '') ilike '%' || v_search || '%'
      )
  )
  select jsonb_build_object(
    'total', count(*)::integer,
    'call', count(*) filter (where activity_type = 'call')::integer,
    'meeting', count(*) filter (where activity_type = 'meeting')::integer,
    'email', count(*) filter (where activity_type = 'email')::integer,
    'note', count(*) filter (where activity_type = 'note')::integer
  )
  into v_summary
  from filtered;

  if v_comp_curr_from is not null and v_comp_prev_from is not null then
    with base_filtered as (
      select a.*
      from public.activities a
      where a.organization_id = v_org_id
        and (not v_has_types or a.activity_type = any(p_types))
        and (
          (not v_owner_unassigned and v_owner_uuid is null)
          or (v_owner_unassigned and a.actor_id is null)
          or (v_owner_uuid is not null and a.actor_id = v_owner_uuid)
        )
        and (
          v_search is null
          or a.subject ilike '%' || v_search || '%'
          or coalesce(a.body, '') ilike '%' || v_search || '%'
        )
    )
    select jsonb_build_object(
      'currentTotal', count(*) filter (where occurred_at >= v_comp_curr_from and occurred_at < v_comp_curr_to)::integer,
      'currentCall', count(*) filter (where occurred_at >= v_comp_curr_from and occurred_at < v_comp_curr_to and activity_type = 'call')::integer,
      'currentMeeting', count(*) filter (where occurred_at >= v_comp_curr_from and occurred_at < v_comp_curr_to and activity_type = 'meeting')::integer,
      'currentEmail', count(*) filter (where occurred_at >= v_comp_curr_from and occurred_at < v_comp_curr_to and activity_type = 'email')::integer,
      'currentNote', count(*) filter (where occurred_at >= v_comp_curr_from and occurred_at < v_comp_curr_to and activity_type = 'note')::integer,
      'previousTotal', count(*) filter (where occurred_at >= v_comp_prev_from and occurred_at < v_comp_prev_to)::integer,
      'previousCall', count(*) filter (where occurred_at >= v_comp_prev_from and occurred_at < v_comp_prev_to and activity_type = 'call')::integer,
      'previousMeeting', count(*) filter (where occurred_at >= v_comp_prev_from and occurred_at < v_comp_prev_to and activity_type = 'meeting')::integer,
      'previousEmail', count(*) filter (where occurred_at >= v_comp_prev_from and occurred_at < v_comp_prev_to and activity_type = 'email')::integer,
      'previousNote', count(*) filter (where occurred_at >= v_comp_prev_from and occurred_at < v_comp_prev_to and activity_type = 'note')::integer,
      'windowDays', v_comp_days,
      'isBounded', v_comp_is_bounded
    )
    into v_previous
    from base_filtered;
  else
    v_previous := null;
  end if;

  with filtered as (
    select a.*
    from public.activities a
    where a.organization_id = v_org_id
      and (p_from is null or a.occurred_at >= p_from)
      and (p_to is null or a.occurred_at < p_to)
      and (not v_has_types or a.activity_type = any(p_types))
      and (
        (not v_owner_unassigned and v_owner_uuid is null)
        or (v_owner_unassigned and a.actor_id is null)
        or (v_owner_uuid is not null and a.actor_id = v_owner_uuid)
      )
      and (
        v_search is null
        or a.subject ilike '%' || v_search || '%'
        or coalesce(a.body, '') ilike '%' || v_search || '%'
      )
  )
  select coalesce(
    jsonb_agg(row_to_json(t) order by t.date),
    '[]'::jsonb
  )
  into v_timeline
  from (
    select
      to_char(
        date_trunc(v_group_by, a.occurred_at at time zone 'UTC'),
        case when v_group_by = 'month' then 'YYYY-MM' else 'YYYY-MM-DD' end
      ) as date,
      count(*) filter (where a.activity_type = 'call')::integer as call,
      count(*) filter (where a.activity_type = 'meeting')::integer as meeting,
      count(*) filter (where a.activity_type = 'email')::integer as email,
      count(*) filter (where a.activity_type = 'note')::integer as note,
      count(*)::integer as total
    from filtered a
    group by 1
  ) t;

  with filtered as (
    select a.*
    from public.activities a
    where a.organization_id = v_org_id
      and (p_from is null or a.occurred_at >= p_from)
      and (p_to is null or a.occurred_at < p_to)
      and (not v_has_types or a.activity_type = any(p_types))
      and (
        (not v_owner_unassigned and v_owner_uuid is null)
        or (v_owner_unassigned and a.actor_id is null)
        or (v_owner_uuid is not null and a.actor_id = v_owner_uuid)
      )
      and (
        v_search is null
        or a.subject ilike '%' || v_search || '%'
        or coalesce(a.body, '') ilike '%' || v_search || '%'
      )
  ),
  total_count as (
    select count(*)::numeric as n from filtered
  )
  select coalesce(
    jsonb_agg(row_to_json(t) order by t.count desc, t.type asc),
    '[]'::jsonb
  )
  into v_by_type
  from (
    select
      a.activity_type as type,
      count(*)::integer as count,
      case
        when (select n from total_count) = 0 then 0
        else round((count(*)::numeric / (select n from total_count)) * 100, 1)
      end as percentage
    from filtered a
    group by a.activity_type
  ) t;

  with filtered as (
    select a.*
    from public.activities a
    where a.organization_id = v_org_id
      and (p_from is null or a.occurred_at >= p_from)
      and (p_to is null or a.occurred_at < p_to)
      and (not v_has_types or a.activity_type = any(p_types))
      and (
        (not v_owner_unassigned and v_owner_uuid is null)
        or (v_owner_unassigned and a.actor_id is null)
        or (v_owner_uuid is not null and a.actor_id = v_owner_uuid)
      )
      and (
        v_search is null
        or a.subject ilike '%' || v_search || '%'
        or coalesce(a.body, '') ilike '%' || v_search || '%'
      )
  )
  select coalesce(
    jsonb_agg(row_to_json(t) order by t.count desc, t.owner_name asc),
    '[]'::jsonb
  )
  into v_by_owner
  from (
    select
      coalesce(a.actor_id::text, 'unassigned') as owner_id,
      coalesce(
        nullif(btrim(p.full_name), ''),
        case when a.actor_id is null then 'Unassigned' else 'Team member' end
      ) as owner_name,
      count(*)::integer as count,
      count(*) filter (where a.activity_type = 'call')::integer as call,
      count(*) filter (where a.activity_type = 'meeting')::integer as meeting,
      count(*) filter (where a.activity_type = 'email')::integer as email,
      count(*) filter (where a.activity_type = 'note')::integer as note
    from filtered a
    left join public.profiles p
      on p.id = a.actor_id
     and p.organization_id = v_org_id
    group by 1, 2
    order by count(*) desc, owner_name asc
    limit 10
  ) t;

  with filtered as (
    select a.*
    from public.activities a
    where a.organization_id = v_org_id
      and (p_from is null or a.occurred_at >= p_from)
      and (p_to is null or a.occurred_at < p_to)
      and (not v_has_types or a.activity_type = any(p_types))
      and (
        (not v_owner_unassigned and v_owner_uuid is null)
        or (v_owner_unassigned and a.actor_id is null)
        or (v_owner_uuid is not null and a.actor_id = v_owner_uuid)
      )
      and (
        v_search is null
        or a.subject ilike '%' || v_search || '%'
        or coalesce(a.body, '') ilike '%' || v_search || '%'
      )
  )
  select coalesce(
    jsonb_agg(row_to_json(t) order by t.weekday asc, t.hour asc),
    '[]'::jsonb
  )
  into v_by_weekday_hour
  from (
    select
      (extract(isodow from a.occurred_at at time zone 'UTC')::integer - 1) as weekday,
      extract(hour from a.occurred_at at time zone 'UTC')::integer as hour,
      count(*)::integer as count
    from filtered a
    group by 1, 2
  ) t;

  with filtered as (
    select a.*
    from public.activities a
    where a.organization_id = v_org_id
      and (p_from is null or a.occurred_at >= p_from)
      and (p_to is null or a.occurred_at < p_to)
      and (not v_has_types or a.activity_type = any(p_types))
      and (
        (not v_owner_unassigned and v_owner_uuid is null)
        or (v_owner_unassigned and a.actor_id is null)
        or (v_owner_uuid is not null and a.actor_id = v_owner_uuid)
      )
      and (
        v_search is null
        or a.subject ilike '%' || v_search || '%'
        or coalesce(a.body, '') ilike '%' || v_search || '%'
      )
  )
  select coalesce(
    jsonb_agg(row_to_json(t) order by t.total desc, t.stage asc),
    '[]'::jsonb
  )
  into v_by_stage
  from (
    select
      coalesce(
        nullif(btrim(d.stage), ''),
        case when l.status is not null then 'Lead: ' || l.status else 'Unlinked' end
      ) as stage,
      count(*) filter (where a.activity_type = 'call')::integer as call,
      count(*) filter (where a.activity_type = 'meeting')::integer as meeting,
      count(*) filter (where a.activity_type = 'email')::integer as email,
      count(*) filter (where a.activity_type = 'note')::integer as note,
      count(*)::integer as total
    from filtered a
    left join public.deals d
      on d.id = a.deal_id
     and d.organization_id = v_org_id
    left join public.leads l
      on l.id = a.lead_id
     and l.organization_id = v_org_id
    group by 1
    order by total desc, stage asc
    limit 8
  ) t;

  return jsonb_build_object(
    'summary', v_summary,
    'comparison', v_previous,
    'timeline', v_timeline,
    'byType', v_by_type,
    'byOwner', v_by_owner,
    'byWeekdayHour', v_by_weekday_hour,
    'byStage', v_by_stage
  );
end;
$$;

revoke all on function public.crm_activity_owners() from public, anon, authenticated;
revoke all on function public.crm_activity_stats(timestamptz, timestamptz, text[], text, text, text) from public, anon, authenticated;
grant execute on function public.crm_activity_owners() to authenticated;
grant execute on function public.crm_activity_stats(timestamptz, timestamptz, text[], text, text, text) to authenticated;
