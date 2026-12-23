-- Idempotent seed script: 105 sample CRM activities over the past 90 days
-- with 5 SHL team members, sample companies, contacts, leads, and deals.
do $$
declare
  v_org_id uuid;
  v_owners uuid[] := array[
    '11111111-1111-4111-8111-111111111101'::uuid,
    '11111111-1111-4111-8111-111111111102'::uuid,
    '11111111-1111-4111-8111-111111111103'::uuid,
    '11111111-1111-4111-8111-111111111104'::uuid,
    '11111111-1111-4111-8111-111111111105'::uuid
  ];
  v_owner_names text[] := array[
    'Ananya Sharma',
    'Rohan Verma',
    'Priya Nair',
    'Kabir Mehta',
    'Meera Patel'
  ];
  v_owner_emails text[] := array[
    'ananya@socialhouselearning.example',
    'rohan@socialhouselearning.example',
    'priya@socialhouselearning.example',
    'kabir@socialhouselearning.example',
    'meera@socialhouselearning.example'
  ];
  v_companies uuid[] := array[
    '22222222-2222-4222-8222-222222222201'::uuid,
    '22222222-2222-4222-8222-222222222202'::uuid,
    '22222222-2222-4222-8222-222222222203'::uuid,
    '22222222-2222-4222-8222-222222222204'::uuid
  ];
  v_contacts uuid[] := array[
    '33333333-3333-4333-8333-333333333301'::uuid,
    '33333333-3333-4333-8333-333333333302'::uuid,
    '33333333-3333-4333-8333-333333333303'::uuid,
    '33333333-3333-4333-8333-333333333304'::uuid
  ];
  v_leads uuid[] := array[
    '44444444-4444-4444-8444-444444444401'::uuid,
    '44444444-4444-4444-8444-444444444402'::uuid,
    '44444444-4444-4444-8444-444444444403'::uuid
  ];
  v_deals uuid[] := array[
    '55555555-5555-4555-8555-555555555501'::uuid,
    '55555555-5555-4555-8555-555555555502'::uuid,
    '55555555-5555-4555-8555-555555555503'::uuid,
    '55555555-5555-4555-8555-555555555504'::uuid
  ];
  v_types text[] := array['call', 'email', 'meeting', 'note', 'call', 'email', 'call', 'meeting', 'email', 'note'];
  v_subjects_call text[] := array[
    'Discovery call with program lead',
    'Follow-up call on cohort pricing',
    'Intro call with school principal',
    'Curriculum alignment phone check-in',
    'Renewal terms walkthrough call'
  ];
  v_subjects_email text[] := array[
    'Sent workshop proposal deck',
    'Shared teacher onboarding schedule',
    'Follow-up email with fee breakdown',
    'Sent pilot evaluation summary',
    'Contract redlines and next steps'
  ];
  v_subjects_meeting text[] := array[
    'On-campus stakeholder demo',
    'Quarterly review with academic team',
    'Leadership alignment video session',
    'Pilot kickoff workshop planning',
    'Procurement & budget review meeting'
  ];
  v_subjects_note text[] := array[
    'Captured key decision criteria',
    'Updated stakeholder map after call',
    'Logged budget approval timeline',
    'Summarized educator feedback',
    'Noted Q1 rollout requirements'
  ];
  v_hours integer[] := array[9, 10, 10, 11, 11, 12, 14, 15, 15, 16, 17, 18];
  i integer;
  v_type text;
  v_subject text;
  v_owner uuid;
  v_day_offset integer;
  v_hour integer;
  v_occurred timestamptz;
  v_lead uuid;
  v_deal uuid;
  v_contact uuid;
  v_act_id uuid;
begin
  select id into v_org_id
  from public.organizations
  where name = 'Social House Learning'
  limit 1;

  if v_org_id is null then
    raise exception 'Social House Learning organization was not found';
  end if;

  -- 1. Seed 5 team members in auth.users and public.profiles
  for i in 1..5 loop
    insert into auth.users (id, email, raw_user_meta_data, aud, role, created_at, updated_at)
    values (
      v_owners[i],
      v_owner_emails[i],
      jsonb_build_object('full_name', v_owner_names[i]),
      'authenticated',
      'authenticated',
      now() - interval '120 days',
      now() - interval '120 days'
    )
    on conflict (id) do nothing;

    insert into public.profiles (id, organization_id, full_name, role)
    values (
      v_owners[i],
      v_org_id,
      v_owner_names[i],
      case when i = 1 then 'admin' when i = 2 then 'manager' else 'member' end
    )
    on conflict (id) do update
      set organization_id = excluded.organization_id,
          full_name = excluded.full_name;
  end loop;

  -- 2. Seed sample companies, contacts, leads, and deals
  insert into public.companies (id, organization_id, name, industry, email)
  values
    (v_companies[1], v_org_id, 'Oakridge International Academy', 'K-12 Education', 'admissions@oakridge.example'),
    (v_companies[2], v_org_id, 'Horizon Learning Trust', 'Higher Education', 'partnerships@horizon.example'),
    (v_companies[3], v_org_id, 'Brightpath Skills Foundation', 'EdTech & Training', 'team@brightpath.example'),
    (v_companies[4], v_org_id, 'Greenfield Public Schools', 'Public Education', 'office@greenfield.example')
  on conflict (id) do nothing;

  insert into public.contacts (id, organization_id, company_id, full_name, email, job_title)
  values
    (v_contacts[1], v_org_id, v_companies[1], 'Dr. Kavita Rao', 'kavita@oakridge.example', 'Academic Director'),
    (v_contacts[2], v_org_id, v_companies[2], 'Siddharth Kapoor', 'siddharth@horizon.example', 'VP Partnerships'),
    (v_contacts[3], v_org_id, v_companies[3], 'Neha Kulkarni', 'neha@brightpath.example', 'Program Head'),
    (v_contacts[4], v_org_id, v_companies[4], 'Vikram Joshi', 'vikram@greenfield.example', 'District Coordinator')
  on conflict (id) do nothing;

  insert into public.leads (id, organization_id, full_name, company_name, company_id, source, status, assigned_user_id)
  values
    (v_leads[1], v_org_id, 'Aarav Deshmukh', 'Lotus Valley School', v_companies[1], 'Inbound Web', 'qualified', v_owners[1]),
    (v_leads[2], v_org_id, 'Divya Menon', 'Crestwood Institute', v_companies[2], 'Referral', 'contacted', v_owners[2]),
    (v_leads[3], v_org_id, 'Harshvardhan Roy', 'Summit Academy', v_companies[3], 'Webinar', 'new', v_owners[3])
  on conflict (id) do nothing;

  insert into public.deals (id, organization_id, title, company_id, contact_id, value, stage, status, assigned_user_id)
  values
    (v_deals[1], v_org_id, 'Oakridge Annual SEL License', v_companies[1], v_contacts[1], 48000, 'proposal', 'open', v_owners[1]),
    (v_deals[2], v_org_id, 'Horizon Faculty Workshop Series', v_companies[2], v_contacts[2], 32000, 'negotiation', 'open', v_owners[2]),
    (v_deals[3], v_org_id, 'Brightpath Cohort Rollout', v_companies[3], v_contacts[3], 25000, 'discovery', 'open', v_owners[3]),
    (v_deals[4], v_org_id, 'Greenfield District Pilot', v_companies[4], v_contacts[4], 64000, 'closed_won', 'won', v_owners[4])
  on conflict (id) do nothing;

  -- 3. Seed 105 sample activities spread across the last 90 days
  for i in 1..105 loop
    v_act_id := ('66666666-6666-4666-8666-' || lpad(i::text, 12, '0'))::uuid;
    v_type := v_types[((i - 1) % array_length(v_types, 1)) + 1];

    -- Bias slightly more activities into the recent 30 days for realistic % growth
    if i <= 48 then
      v_day_offset := ((i * 3) % 30);
    elsif i <= 82 then
      v_day_offset := 30 + ((i * 5) % 30);
    else
      v_day_offset := 60 + ((i * 7) % 30);
    end if;

    v_hour := v_hours[((i * 3) % array_length(v_hours, 1)) + 1];
    v_occurred := date_trunc('day', now() at time zone 'UTC')
      - make_interval(days => v_day_offset)
      + make_interval(hours => v_hour, mins => (i * 11) % 60);

    -- Distribute across 5 owners (with heavier volume for top performers) + occasional unassigned
    if i % 19 = 0 then
      v_owner := null;
    elsif i % 3 = 0 then
      v_owner := v_owners[1];
    elsif i % 4 = 0 then
      v_owner := v_owners[2];
    else
      v_owner := v_owners[((i - 1) % 5) + 1];
    end if;

    if i % 3 = 0 then
      v_lead := v_leads[((i - 1) % 3) + 1];
      v_deal := null;
    else
      v_lead := null;
      v_deal := v_deals[((i - 1) % 4) + 1];
    end if;
    v_contact := v_contacts[((i - 1) % 4) + 1];

    v_subject := case v_type
      when 'call' then v_subjects_call[((i - 1) % 5) + 1]
      when 'email' then v_subjects_email[((i - 1) % 5) + 1]
      when 'meeting' then v_subjects_meeting[((i - 1) % 5) + 1]
      else v_subjects_note[((i - 1) % 5) + 1]
    end;

    insert into public.activities (
      id,
      organization_id,
      activity_type,
      subject,
      body,
      occurred_at,
      lead_id,
      contact_id,
      deal_id,
      actor_id,
      created_at
    )
    values (
      v_act_id,
      v_org_id,
      v_type,
      v_subject,
      'Sample CRM activity #' || i || ' logged for Social House Learning.',
      v_occurred,
      v_lead,
      v_contact,
      v_deal,
      v_owner,
      v_occurred
    )
    on conflict (id) do nothing;
  end loop;
end;
$$;
