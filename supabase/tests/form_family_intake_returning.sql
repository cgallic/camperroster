-- Manual check for 20261202120100_form_family_intake_matches_returning.sql.
-- Runs in a transaction and rolls back; raises if a returning family is
-- duplicated. Run against a scratch or branch database, never prod:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/form_family_intake_returning.sql
begin;

do $$
declare
  v_camp uuid := gen_random_uuid();
  v_season uuid := gen_random_uuid();
  v_period uuid := gen_random_uuid();
  v_form uuid := gen_random_uuid();
  v_session uuid := gen_random_uuid();
  v_old_family uuid := gen_random_uuid();
  v_old_guardian uuid := gen_random_uuid();
  v_old_camper uuid := gen_random_uuid();
  v_payload jsonb;
  r1 jsonb;
  r2 jsonb;
  r3 jsonb;
  n int;
begin
  insert into public.camps (id, name, slug, director_name, director_email)
  values (v_camp, 'Test camp', 'test-' || left(v_camp::text, 8), 'Test Director', 'director@example.com');
  insert into public.seasons (id, camp_id, year, name, forms_due_on, early_rate_ends_on, is_active)
  values (v_season, v_camp, 2027, 'Summer 2027', '2027-05-01', '2027-03-01', true);
  insert into public.registration_periods (id, camp_id, season_id, audience, name)
  values (v_period, v_camp, v_season, 'returning_family', 'Returning families');
  insert into public.form_definitions (id, camp_id, period_id, title, published_at)
  values (v_form, v_camp, v_period, 'Returning family form', now());
  insert into public.camp_sessions (id, camp_id, name, start_date, end_date, is_active)
  values (v_session, v_camp, 'Week 1', '2027-06-20', '2027-06-26', true);

  -- On file from 2026: mixed-case email, padded names, no registration.
  insert into public.families (id, camp_id, household_name, notes)
  values (v_old_family, v_camp, 'Rivera household', 'Imported from 2026 Master Registration');
  insert into public.guardians (id, camp_id, family_id, first_name, last_name, email, phone, relationship,
                                address_line1, city, state, zip)
  values (v_old_guardian, v_camp, v_old_family, 'Ana', 'Rivera', 'Ana.Rivera@Example.com', '555-0100', 'Parent / Guardian',
          '9 Old Rd', 'Oldtown', 'GA', '30001');
  insert into public.campers (id, camp_id, family_id, guardian_id, legal_first_name, legal_last_name, birth_date, gender, grade_entering)
  values (v_old_camper, v_camp, v_old_family, v_old_guardian, ' Leo ', 'Rivera', '2016-04-02', 'male', 3);

  v_payload := jsonb_build_object(
    'guardian', jsonb_build_object('first_name', 'Ana', 'last_name', 'Rivera', 'email', 'ana.rivera@example.com',
                                   'phone', '555-0199', 'street', '1 New St', 'city', 'Town', 'state', 'GA', 'zip', '30000'),
    'campers', jsonb_build_array(
      jsonb_build_object('first_name', 'LEO', 'last_name', 'rivera', 'birth_date', '2016-04-02', 'gender', 'male', 'grade', 4),
      jsonb_build_object('first_name', 'Mia', 'last_name', 'Rivera', 'birth_date', '2019-09-09', 'gender', 'female', 'grade', 1)),
    'answers', '{}'::jsonb);

  -- 1. Returning parent + returning child + new sibling.
  r1 := public.create_form_family_intake(v_camp, v_form, 'test-key-0001', v_payload);
  assert (r1->>'family_id')::uuid = v_old_family, 'reuses the family on file';
  assert (r1->>'guardian_id')::uuid = v_old_guardian, 'reuses the guardian on file';
  assert (r1->'camper_ids'->>0)::uuid = v_old_camper, 'reuses the camper on file';
  select count(*) into n from public.guardians where camp_id = v_camp;
  assert n = 1, 'no second guardian';
  select count(*) into n from public.families where camp_id = v_camp;
  assert n = 1, 'no second family';
  select count(*) into n from public.campers where camp_id = v_camp;
  assert n = 2, 'one new camper (the sibling) only';
  select count(*) into n from public.campers where id = v_old_camper and grade_entering = 4;
  assert n = 1, 'grade updated';
  select count(*) into n from public.guardians where id = v_old_guardian and phone = '555-0199' and city = 'Town';
  assert n = 1, 'phone/address updated';
  select count(*) into n from public.registrations where camp_id = v_camp;
  assert n = 2, 'two registrations';
  select count(*) into n from public.health_profiles where camp_id = v_camp;
  assert n = 2, 'one health profile per camper';

  -- 2. Same family submits again (new request key): no duplicate registration.
  r2 := public.create_form_family_intake(v_camp, v_form, 'test-key-0002', v_payload);
  assert r2->'registration_ids' = r1->'registration_ids', 'existing registrations returned';
  select count(*) into n from public.registrations where camp_id = v_camp;
  assert n = 2, 'still two registrations';

  -- 3. Other parent (unknown email) registering the same child: joins the family.
  r3 := public.create_form_family_intake(v_camp, v_form, 'test-key-0003',
    jsonb_set(jsonb_set(v_payload, '{guardian,email}', '"dad@example.com"'), '{campers}',
              jsonb_build_array(v_payload->'campers'->0)));
  assert (r3->>'family_id')::uuid = v_old_family, 'attached to the camper''s family';
  assert (r3->>'guardian_id')::uuid <> v_old_guardian, 'new guardian for the new email';
  select count(*) into n from public.families where camp_id = v_camp;
  assert n = 1, 'still one family';
  select count(*) into n from public.registrations where camp_id = v_camp;
  assert n = 2, 'child not registered twice';

  raise notice 'form family intake returning-match checks: PASS';
end;
$$;

rollback;
