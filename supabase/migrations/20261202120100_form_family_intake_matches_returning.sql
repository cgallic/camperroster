-- Returning families are matched to the records already on file instead of
-- being created a second time.
--
-- create_form_family_intake() (20261008120000) always inserted a new family,
-- guardian and campers. A family that came last year (imported from the 2026
-- roster) therefore got a duplicate household, and /admin/returning could only
-- match them back by name. Same signature, grants and security settings; the
-- request ledger, session choice, health profile, registration and answer
-- sheet behave as before. What changes, always within the same camp:
--
--   * guardian: reused when lower(trim(email)) matches the submitted parent
--     email; phone and address are updated from the new answers. Their
--     family_id is reused.
--   * family: the matched guardian's family; failing that, the family of the
--     first submitted camper already on file; failing that, a new one.
--   * camper: reused when lower(trim(first)), lower(trim(last)) and birth_date
--     match; grade_entering and gender are updated, family_id / guardian_id
--     filled only when empty. Otherwise inserted as before.
--   * health profile: created only if the camper has none (camper_id is
--     unique on health_profiles).
--   * registration: still created for the active session, except when the
--     camper already has a live (not cancelled / withdrawn) registration for
--     that session; that one is returned instead, so a second submission
--     never double-registers a child and the caller (placement skips anything
--     already placed, pricing upserts) stays correct.
--
-- Two submissions for the same parent email are serialised with a
-- transaction-scoped advisory lock so they cannot both miss the match.

create or replace function public.create_form_family_intake(
  p_camp_id uuid,
  p_form_id uuid,
  p_idempotency_key text,
  p_payload jsonb
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_existing jsonb;
  v_claimed int;
  v_form public.form_definitions;
  v_period public.registration_periods;
  v_session_id uuid;
  v_family_id uuid;
  v_guardian_id uuid;
  v_email text;
  v_camper jsonb;
  v_camper_id uuid;
  v_registration_id uuid;
  v_camper_ids uuid[] := '{}';
  v_registration_ids uuid[] := '{}';
  v_submission_id uuid;
  v_count int;
  v_result jsonb;
begin
  if p_camp_id is null or p_form_id is null then
    raise exception 'camp and form are required' using errcode = '22023';
  end if;
  if char_length(coalesce(p_idempotency_key, '')) not between 8 and 200 then
    raise exception 'invalid idempotency key' using errcode = '22023';
  end if;

  -- Same request ledger as create_registration_intake: a retried submit returns
  -- the household it already created instead of creating a second one.
  select result into v_existing
    from public.public_intake_requests
   where camp_id = p_camp_id and request_kind = 'registration'
     and idempotency_key = p_idempotency_key;
  if found and v_existing is not null then return v_existing; end if;

  insert into public.public_intake_requests (camp_id, request_kind, idempotency_key)
  values (p_camp_id, 'registration', p_idempotency_key)
  on conflict do nothing;
  get diagnostics v_claimed = row_count;
  if v_claimed = 0 then
    select result into v_existing
      from public.public_intake_requests
     where camp_id = p_camp_id and request_kind = 'registration'
       and idempotency_key = p_idempotency_key;
    if v_existing is not null then return v_existing; end if;
    raise exception 'registration request is already in progress' using errcode = '40001';
  end if;

  select * into v_form from public.form_definitions
   where id = p_form_id and camp_id = p_camp_id and published_at is not null;
  if not found then
    raise exception 'form is not published for this camp' using errcode = '22023';
  end if;

  select * into v_period from public.registration_periods where id = v_form.period_id;
  if v_period.audience not in ('new_family', 'returning_family') then
    raise exception 'form is not a family registration form' using errcode = '22023';
  end if;

  -- The form does not ask for a session; a family registers for the camp's
  -- first active week, the same one invoicing dates the last instalment from.
  select id into v_session_id from public.camp_sessions
   where camp_id = p_camp_id and is_active is true
   order by start_date
   limit 1;
  if v_session_id is null then
    raise exception 'camp has no active session' using errcode = '23503';
  end if;

  v_count := coalesce(jsonb_array_length(p_payload->'campers'), 0);
  if v_count < 1 or v_count > 10 then
    raise exception 'between 1 and 10 campers are required' using errcode = '22023';
  end if;

  v_email := nullif(lower(trim(coalesce(p_payload#>>'{guardian,email}', ''))), '');

  -- One household at a time per parent email, so two different submissions
  -- (two tabs, two kids sent separately) cannot both miss the match below.
  if v_email is not null then
    perform pg_advisory_xact_lock(hashtextextended(p_camp_id::text || ':' || v_email, 0));
  end if;

  -- Returning parent: the guardian on file with this email.
  if v_email is not null then
    select g.id, g.family_id into v_guardian_id, v_family_id
      from public.guardians g
     where g.camp_id = p_camp_id and lower(trim(g.email)) = v_email
     order by (g.family_id is null), g.created_at nulls last, g.id
     limit 1;
  end if;

  -- No parent match (a new email, or the other parent): attach to the family
  -- of a submitted child who is already on file.
  if v_family_id is null then
    select c.family_id into v_family_id
      from jsonb_array_elements(p_payload->'campers') as s(value)
      join public.campers c
        on c.camp_id = p_camp_id
       and c.family_id is not null
       and lower(trim(c.legal_first_name)) = lower(trim(s.value->>'first_name'))
       and lower(trim(c.legal_last_name)) = lower(trim(s.value->>'last_name'))
       and c.birth_date = nullif(s.value->>'birth_date', '')::date
     order by c.created_at nulls last, c.id
     limit 1;
  end if;

  if v_family_id is null then
    insert into public.families (camp_id, household_name, address_line1, city, state, zip)
    values
      (p_camp_id,
       concat_ws(' ', p_payload#>>'{guardian,last_name}', 'household'),
       nullif(p_payload#>>'{guardian,street}', ''), nullif(p_payload#>>'{guardian,city}', ''),
       nullif(p_payload#>>'{guardian,state}', ''), nullif(p_payload#>>'{guardian,zip}', ''))
    returning id into v_family_id;
  end if;

  if v_guardian_id is null then
    insert into public.guardians
      (camp_id, family_id, first_name, last_name, email, phone, relationship,
       address_line1, city, state, zip)
    values
      (p_camp_id, v_family_id, p_payload#>>'{guardian,first_name}', p_payload#>>'{guardian,last_name}',
       lower(p_payload#>>'{guardian,email}'), p_payload#>>'{guardian,phone}', 'Parent / Guardian',
       p_payload#>>'{guardian,street}', p_payload#>>'{guardian,city}', p_payload#>>'{guardian,state}',
       p_payload#>>'{guardian,zip}')
    returning id into v_guardian_id;
  else
    -- This year's answers are the freshest contact details; a blank answer
    -- keeps what is on file.
    update public.guardians
       set family_id = coalesce(family_id, v_family_id),
           phone = coalesce(nullif(p_payload#>>'{guardian,phone}', ''), phone),
           address_line1 = coalesce(nullif(p_payload#>>'{guardian,street}', ''), address_line1),
           city = coalesce(nullif(p_payload#>>'{guardian,city}', ''), city),
           state = coalesce(nullif(p_payload#>>'{guardian,state}', ''), state),
           zip = coalesce(nullif(p_payload#>>'{guardian,zip}', ''), zip)
     where id = v_guardian_id;
  end if;

  for v_camper in select value from jsonb_array_elements(p_payload->'campers') loop
    v_camper_id := null;

    -- Returning child: same name and birth date in this camp. Prefer the copy
    -- already in this household.
    select c.id into v_camper_id
      from public.campers c
     where c.camp_id = p_camp_id
       and lower(trim(c.legal_first_name)) = lower(trim(v_camper->>'first_name'))
       and lower(trim(c.legal_last_name)) = lower(trim(v_camper->>'last_name'))
       and c.birth_date = nullif(v_camper->>'birth_date', '')::date
     order by (c.family_id is distinct from v_family_id), c.created_at nulls last, c.id
     limit 1;

    if v_camper_id is null then
      insert into public.campers
        (camp_id, family_id, guardian_id, legal_first_name, legal_last_name,
         birth_date, gender, grade_entering)
      values
        (p_camp_id, v_family_id, v_guardian_id, v_camper->>'first_name', v_camper->>'last_name',
         (v_camper->>'birth_date')::date, v_camper->>'gender', (v_camper->>'grade')::int)
      returning id into v_camper_id;
    else
      update public.campers
         set grade_entering = coalesce((v_camper->>'grade')::int, grade_entering),
             gender = coalesce(nullif(v_camper->>'gender', ''), gender),
             family_id = coalesce(family_id, v_family_id),
             guardian_id = coalesce(guardian_id, v_guardian_id)
       where id = v_camper_id;
    end if;

    -- The same child listed twice in one submission is registered once.
    if v_camper_id = any(v_camper_ids) then continue; end if;

    -- Every camper gets a health profile for the nurse to complete, as at
    -- create_registration_intake; this form collects no medical detail itself.
    -- A returning camper keeps the profile already on file.
    insert into public.health_profiles (camp_id, camper_id, immunization_status)
    values (p_camp_id, v_camper_id, 'pending_review')
    on conflict (camper_id) do nothing;

    -- Already registered for this session (an earlier submission): reuse it.
    v_registration_id := null;
    select r.id into v_registration_id
      from public.registrations r
     where r.camper_id = v_camper_id
       and r.session_id = v_session_id
       and coalesce(r.status, '') not in ('cancelled', 'canceled', 'withdrawn')
     order by r.created_at nulls last, r.id
     limit 1;

    if v_registration_id is null then
      insert into public.registrations
        (camp_id, session_id, camper_id, guardian_id, status, step_completed,
         progress_percentage, consents_agreed, payment_plan, amount_paid_cents)
      values
        (p_camp_id, v_session_id, v_camper_id, v_guardian_id, 'submitted', 5, 100,
         coalesce(p_payload->'consents', '{}'::jsonb), 'pay_in_full', 0)
      returning id into v_registration_id;
    end if;

    v_camper_ids := v_camper_ids || v_camper_id;
    v_registration_ids := v_registration_ids || v_registration_id;
  end loop;

  -- One answer sheet for the household, linked to its first registration so
  -- staff reach it from the roster; every repeated camper answer is in it.
  insert into public.form_submissions (camp_id, form_id, registration_id, answers, submitted_at)
  values (p_camp_id, p_form_id, v_registration_ids[1], coalesce(p_payload->'answers', '{}'::jsonb), now())
  returning id into v_submission_id;

  v_result := jsonb_build_object(
    'family_id', v_family_id,
    'guardian_id', v_guardian_id,
    'season_id', v_period.season_id,
    'session_id', v_session_id,
    'camper_ids', to_jsonb(v_camper_ids),
    'registration_ids', to_jsonb(v_registration_ids),
    'submission_id', v_submission_id
  );
  update public.public_intake_requests set result = v_result
   where camp_id = p_camp_id and request_kind = 'registration'
     and idempotency_key = p_idempotency_key;
  return v_result;
end;
$$;

revoke all on function public.create_form_family_intake(uuid, uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.create_form_family_intake(uuid, uuid, text, jsonb) to service_role;
