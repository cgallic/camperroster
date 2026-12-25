-- Roster spreadsheet import (Import a roster page, /admin/import).
--
-- A director or registrar uploads last year's spreadsheet; the browser groups
-- its rows into households and sends them here in chunks. Each chunk is one
-- transaction: parents are matched by email, campers by name + birth date, so
-- people already on file are reused (blank details filled in, nothing
-- overwritten) and only the rest are created. Nothing here creates a
-- registration, invoice, cabin placement or email.
--
-- Every row the import creates carries roster_import_id, and every blank it
-- fills in on someone already on file (and every season or health row it adds
-- for them) is logged in roster_import_changes. undo_roster_import takes the
-- whole import back out: it removes the people it created unless they have
-- registered, paid or had documents uploaded since, and puts each filled-in
-- detail back to blank unless staff have changed it since.

create table if not exists public.roster_imports (
  id          uuid primary key,
  camp_id     uuid not null references public.camps(id) on delete cascade,
  file_name   text not null default '' check (char_length(file_name) <= 300),
  season_year int check (season_year between 2000 and 2100),
  created_by  uuid references auth.users(id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now(),
  totals      jsonb not null default '{}'::jsonb,
  undone_at   timestamptz
);
comment on table public.roster_imports is 'One spreadsheet upload on the Import a roster page; rows it created point back here.';
create index if not exists roster_imports_camp_created on public.roster_imports (camp_id, created_at desc);

create table if not exists public.roster_import_chunks (
  import_id uuid not null references public.roster_imports(id) on delete cascade,
  chunk     int not null check (chunk between 0 and 1000),
  result    jsonb not null,
  primary key (import_id, chunk)
);
comment on table public.roster_import_chunks is 'Retry ledger: a re-sent chunk returns its stored result instead of importing twice.';

create table if not exists public.roster_import_changes (
  id          bigserial primary key,
  import_id   uuid not null references public.roster_imports(id) on delete cascade,
  table_name  text not null check (table_name in ('families','guardians','campers','health_profiles','participant_history')),
  row_id      uuid not null,
  -- null: the import inserted this whole row (new_value is the row as inserted)
  column_name text,
  old_value   jsonb,
  new_value   jsonb
);
comment on table public.roster_import_changes is 'What an import changed on people already on file, so undo can put it back.';
create index if not exists roster_import_changes_import on public.roster_import_changes (import_id, id);

alter table public.families  add column if not exists roster_import_id uuid references public.roster_imports(id) on delete set null;
alter table public.guardians add column if not exists roster_import_id uuid references public.roster_imports(id) on delete set null;
alter table public.campers   add column if not exists roster_import_id uuid references public.roster_imports(id) on delete set null;
create index if not exists families_roster_import  on public.families (roster_import_id)  where roster_import_id is not null;
create index if not exists guardians_roster_import on public.guardians (roster_import_id) where roster_import_id is not null;
create index if not exists campers_roster_import   on public.campers (roster_import_id)   where roster_import_id is not null;
-- Plain (non-unique) lookups for the matching below.
create index if not exists guardians_camp_email_lower on public.guardians (camp_id, lower(trim(email)));
create index if not exists campers_camp_name_birth on public.campers (camp_id, lower(trim(legal_last_name)), birth_date);

alter table public.roster_imports enable row level security;
alter table public.roster_import_chunks enable row level security;
alter table public.roster_import_changes enable row level security;
revoke all on public.roster_imports from public, anon, authenticated;
revoke all on public.roster_import_chunks from public, anon, authenticated;
revoke all on public.roster_import_changes from public, anon, authenticated;
revoke all on sequence public.roster_import_changes_id_seq from public, anon, authenticated;
grant select on public.roster_imports to authenticated;
grant all on public.roster_imports, public.roster_import_chunks, public.roster_import_changes to service_role;
drop policy if exists roster_imports_registrar_select on public.roster_imports;
create policy roster_imports_registrar_select on public.roster_imports
  for select to authenticated using (public.has_camp_role(camp_id, array['registrar']));

-- ---------------------------------------------------------------------------

-- Logs each column of one row that differs from p_before (the row as it was
-- before an import filled in blanks). Internal: called only by import_roster_chunk.
create or replace function public.roster_import_log_update(p_import_id uuid, p_table text, p_id uuid, p_before jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_after jsonb;
begin
  if p_before is null then return; end if;
  execute format('select to_jsonb(t) from public.%I t where t.id = $1', p_table) into v_after using p_id;
  insert into public.roster_import_changes (import_id, table_name, row_id, column_name, old_value, new_value)
  select p_import_id, p_table, p_id, b.key, b.value, v_after -> b.key
    from jsonb_each(p_before) b
   where b.key not in ('id', 'updated_at') and (v_after -> b.key) is distinct from b.value;
end;
$$;

-- Logs a whole row the import inserted for someone already on file.
create or replace function public.roster_import_log_insert(p_import_id uuid, p_table text, p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row jsonb;
begin
  execute format('select to_jsonb(t) from public.%I t where t.id = $1', p_table) into v_row using p_id;
  if v_row is not null then
    insert into public.roster_import_changes (import_id, table_name, row_id, column_name, old_value, new_value)
    values (p_import_id, p_table, p_id, null, null, v_row);
  end if;
end;
$$;

revoke all on function public.roster_import_log_update(uuid, text, uuid, jsonb) from public, anon, authenticated;
revoke all on function public.roster_import_log_insert(uuid, text, uuid) from public, anon, authenticated;

create or replace function public.import_roster_chunk(
  p_camp_id uuid,
  p_import_id uuid,
  p_chunk int,
  p_file_name text,
  p_season_year int,
  p_households jsonb
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_import public.roster_imports;
  v_existing jsonb;
  v_season_id uuid;
  h jsonb;
  g jsonb;
  c jsonb;
  v_email text;
  v_family_id uuid;
  v_guardian_id uuid;
  v_primary uuid;
  v_guardian_family uuid;
  v_camper_id uuid;
  v_camper_family uuid;
  v_health_id uuid;
  v_new_guardians jsonb;
  v_before jsonb;
  v_matched boolean;
  v_history_id uuid;
  v_families_created int := 0;
  v_families_matched int := 0;
  v_guardians_created int := 0;
  v_guardians_matched int := 0;
  v_campers_created int := 0;
  v_campers_matched int := 0;
  v_health int := 0;
  v_history int := 0;
  v_n int;
  v_result jsonb;
begin
  if p_camp_id is null or p_import_id is null or p_chunk is null then
    raise exception 'camp, import and chunk are required' using errcode = '22023';
  end if;
  if not public.has_camp_role(p_camp_id, array['registrar']) then
    raise exception 'only directors and registrars can import a roster' using errcode = '42501';
  end if;
  if jsonb_typeof(p_households) is distinct from 'array'
     or jsonb_array_length(p_households) not between 1 and 150 then
    raise exception 'send between 1 and 150 households' using errcode = '22023';
  end if;
  if p_season_year is not null and p_season_year not between 2000 and 2100 then
    raise exception 'season year is not valid' using errcode = '22023';
  end if;

  insert into public.roster_imports (id, camp_id, file_name, season_year)
  values (p_import_id, p_camp_id, left(coalesce(p_file_name, ''), 300), p_season_year)
  on conflict (id) do nothing;
  select * into v_import from public.roster_imports where id = p_import_id for update;
  if v_import.camp_id is distinct from p_camp_id then
    raise exception 'import belongs to another camp' using errcode = '42501';
  end if;
  if v_import.undone_at is not null then
    raise exception 'this import was undone' using errcode = '22023';
  end if;

  select result into v_existing from public.roster_import_chunks where import_id = p_import_id and chunk = p_chunk;
  if found then return v_existing; end if;

  if p_season_year is not null then
    insert into public.seasons (camp_id, year, name, forms_due_on, early_rate_ends_on, is_active)
    values (p_camp_id, p_season_year, 'Summer ' || p_season_year,
            make_date(p_season_year, 5, 1), make_date(p_season_year, 3, 1), false)
    on conflict (camp_id, year) do nothing;
    select id into v_season_id from public.seasons where camp_id = p_camp_id and year = p_season_year;
  end if;

  for h in select value from jsonb_array_elements(p_households) loop
    v_family_id := null;
    v_primary := null;
    v_new_guardians := '[]'::jsonb;

    -- Same lock as the public registration intake, so a form submission and
    -- an import for the same parent can't both create a household.
    for g in select value from jsonb_array_elements(h->'guardians') loop
      v_email := nullif(lower(trim(coalesce(g->>'email', ''))), '');
      if v_email is not null then
        perform pg_advisory_xact_lock(hashtextextended(p_camp_id::text || ':' || v_email, 0));
      end if;
    end loop;

    -- 1. Parents already on file, by email.
    for g in select value from jsonb_array_elements(h->'guardians') loop
      v_email := nullif(lower(trim(coalesce(g->>'email', ''))), '');
      v_guardian_id := null;
      if v_email is not null then
        select gu.id, gu.family_id into v_guardian_id, v_guardian_family
          from public.guardians gu
         where gu.camp_id = p_camp_id and lower(trim(gu.email)) = v_email
         order by (gu.family_id is null), gu.created_at nulls last, gu.id
         limit 1;
      end if;
      if v_guardian_id is not null then
        v_family_id := coalesce(v_family_id, v_guardian_family);
        v_primary := coalesce(v_primary, v_guardian_id);
        v_guardians_matched := v_guardians_matched + 1;
        select to_jsonb(gu) into v_before from public.guardians gu where gu.id = v_guardian_id;
        update public.guardians gu set
          phone         = case when trim(gu.phone) = '' then coalesce(g->>'phone', '') else gu.phone end,
          address_line1 = case when trim(gu.address_line1) = '' then coalesce(h#>>'{address,address_line1}', '') else gu.address_line1 end,
          address_line2 = coalesce(nullif(gu.address_line2, ''), nullif(h#>>'{address,address_line2}', '')),
          city          = case when trim(gu.city) = '' then coalesce(h#>>'{address,city}', '') else gu.city end,
          state         = case when trim(gu.state) = '' then coalesce(h#>>'{address,state}', '') else gu.state end,
          zip           = case when trim(gu.zip) = '' then coalesce(h#>>'{address,zip}', '') else gu.zip end
         where gu.id = v_guardian_id;
        perform public.roster_import_log_update(p_import_id, 'guardians', v_guardian_id, v_before);
      else
        v_new_guardians := v_new_guardians || jsonb_build_array(g);
      end if;
    end loop;

    -- 2. No parent match: a child already on file brings the family.
    if v_family_id is null then
      select ca.family_id into v_family_id
        from jsonb_array_elements(h->'campers') s(value)
        join public.campers ca
          on ca.camp_id = p_camp_id and ca.family_id is not null
         and lower(trim(ca.legal_first_name)) = lower(trim(s.value->>'first_name'))
         and lower(trim(ca.legal_last_name)) = lower(trim(s.value->>'last_name'))
         and ca.birth_date = (s.value->>'birth_date')::date
       order by ca.created_at nulls last, ca.id
       limit 1;
    end if;

    if v_family_id is null then
      insert into public.families (camp_id, household_name, address_line1, address_line2, city, state, zip, notes, roster_import_id)
      values (p_camp_id,
              coalesce(nullif(trim(h#>>'{guardians,0,last_name}'), ''), trim(h#>>'{campers,0,last_name}')) || ' family',
              nullif(h#>>'{address,address_line1}', ''), nullif(h#>>'{address,address_line2}', ''),
              nullif(h#>>'{address,city}', ''), nullif(h#>>'{address,state}', ''), nullif(h#>>'{address,zip}', ''),
              'Imported from ' || coalesce(nullif(v_import.file_name, ''), 'a spreadsheet'),
              p_import_id)
      returning id into v_family_id;
      v_families_created := v_families_created + 1;
    else
      v_families_matched := v_families_matched + 1;
      select to_jsonb(f) into v_before from public.families f where f.id = v_family_id;
      update public.families f set
        address_line1 = coalesce(nullif(f.address_line1, ''), nullif(h#>>'{address,address_line1}', '')),
        address_line2 = coalesce(nullif(f.address_line2, ''), nullif(h#>>'{address,address_line2}', '')),
        city          = coalesce(nullif(f.city, ''), nullif(h#>>'{address,city}', '')),
        state         = coalesce(nullif(f.state, ''), nullif(h#>>'{address,state}', '')),
        zip           = coalesce(nullif(f.zip, ''), nullif(h#>>'{address,zip}', ''))
       where f.id = v_family_id;
      perform public.roster_import_log_update(p_import_id, 'families', v_family_id, v_before);
    end if;

    -- Matched parents with no family yet join this one.
    for v_guardian_id in
      select gu.id from public.guardians gu
       where gu.camp_id = p_camp_id and gu.family_id is null
         and lower(trim(gu.email)) in (
           select nullif(lower(trim(x.value->>'email')), '') from jsonb_array_elements(h->'guardians') x(value))
    loop
      select to_jsonb(gu) into v_before from public.guardians gu where gu.id = v_guardian_id;
      update public.guardians gu set family_id = v_family_id where gu.id = v_guardian_id;
      perform public.roster_import_log_update(p_import_id, 'guardians', v_guardian_id, v_before);
    end loop;

    -- 3. Remaining parents: same name in this family counts as on file,
    --    otherwise create them.
    for g in select value from jsonb_array_elements(v_new_guardians) loop
      v_guardian_id := null;
      select gu.id into v_guardian_id from public.guardians gu
       where gu.camp_id = p_camp_id and gu.family_id = v_family_id
         and lower(trim(gu.first_name)) = lower(trim(coalesce(g->>'first_name', '')))
         and lower(trim(gu.last_name)) = lower(trim(coalesce(g->>'last_name', '')))
       limit 1;
      if v_guardian_id is not null then
        v_guardians_matched := v_guardians_matched + 1;
      else
        insert into public.guardians (camp_id, family_id, first_name, last_name, email, phone, relationship,
                                      address_line1, address_line2, city, state, zip, roster_import_id)
        values (p_camp_id, v_family_id, trim(coalesce(g->>'first_name', '')), trim(coalesce(g->>'last_name', '')),
                lower(trim(coalesce(g->>'email', ''))), trim(coalesce(g->>'phone', '')), 'Parent / Guardian',
                coalesce(h#>>'{address,address_line1}', ''), nullif(h#>>'{address,address_line2}', ''),
                coalesce(h#>>'{address,city}', ''), coalesce(h#>>'{address,state}', ''), coalesce(h#>>'{address,zip}', ''),
                p_import_id)
        returning id into v_guardian_id;
        v_guardians_created := v_guardians_created + 1;
      end if;
      v_primary := coalesce(v_primary, v_guardian_id);
    end loop;

    if v_primary is null then
      select gu.id into v_primary from public.guardians gu
       where gu.family_id = v_family_id order by gu.created_at nulls last, gu.id limit 1;
    end if;
    if v_primary is null then
      raise exception 'household has no parent or guardian' using errcode = '22023';
    end if;

    -- 4. Campers: on file by name + birth date, else new.
    for c in select value from jsonb_array_elements(h->'campers') loop
      v_camper_id := null;
      v_matched := false;
      select ca.id, ca.family_id into v_camper_id, v_camper_family from public.campers ca
       where ca.camp_id = p_camp_id
         and lower(trim(ca.legal_first_name)) = lower(trim(c->>'first_name'))
         and lower(trim(ca.legal_last_name)) = lower(trim(c->>'last_name'))
         and ca.birth_date = (c->>'birth_date')::date
       order by ca.created_at nulls last, ca.id
       limit 1;
      if v_camper_id is not null then
        v_campers_matched := v_campers_matched + 1;
        v_matched := true;
        select to_jsonb(ca) into v_before from public.campers ca where ca.id = v_camper_id;
        update public.campers ca set
          family_id = coalesce(ca.family_id, v_family_id),
          preferred_name = coalesce(nullif(ca.preferred_name, ''), nullif(trim(c->>'preferred_name'), ''))
         where ca.id = v_camper_id;
        perform public.roster_import_log_update(p_import_id, 'campers', v_camper_id, v_before);
      else
        insert into public.campers (camp_id, family_id, guardian_id, legal_first_name, legal_last_name, preferred_name,
                                    birth_date, gender, grade_entering, roster_import_id)
        values (p_camp_id, v_family_id, v_primary, trim(c->>'first_name'), trim(c->>'last_name'),
                nullif(trim(coalesce(c->>'preferred_name', '')), ''),
                (c->>'birth_date')::date, lower(c->>'gender'), (c->>'grade')::int, p_import_id)
        returning id into v_camper_id;
        v_campers_created := v_campers_created + 1;
      end if;

      -- Health notes fill blanks only; a nurse's entry is never overwritten.
      if coalesce(c#>>'{health,allergies}', '') <> '' or coalesce(c#>>'{health,medications}', '') <> ''
         or coalesce(c#>>'{health,medical_conditions}', '') <> '' or coalesce(c#>>'{health,dietary}', '') <> '' then
        v_health_id := null;
        select hp.id into v_health_id from public.health_profiles hp
         where hp.camper_id = v_camper_id order by hp.updated_at desc nulls last, hp.id limit 1;
        if v_health_id is null then
          insert into public.health_profiles (camper_id, camp_id, has_allergies, allergy_details, has_medications,
                                              medication_details, medical_conditions, dietary_restrictions)
          values (v_camper_id, p_camp_id,
                  coalesce(c#>>'{health,allergies}', '') <> '', nullif(c#>>'{health,allergies}', ''),
                  coalesce(c#>>'{health,medications}', '') <> '', nullif(c#>>'{health,medications}', ''),
                  nullif(c#>>'{health,medical_conditions}', ''), nullif(c#>>'{health,dietary}', ''))
          returning id into v_health_id;
          if v_matched then perform public.roster_import_log_insert(p_import_id, 'health_profiles', v_health_id); end if;
        else
          select to_jsonb(hp) into v_before from public.health_profiles hp where hp.id = v_health_id;
          update public.health_profiles hp set
            allergy_details      = coalesce(nullif(hp.allergy_details, ''), nullif(c#>>'{health,allergies}', '')),
            has_allergies        = coalesce(hp.has_allergies, false) or coalesce(c#>>'{health,allergies}', '') <> '',
            medication_details   = coalesce(nullif(hp.medication_details, ''), nullif(c#>>'{health,medications}', '')),
            has_medications      = coalesce(hp.has_medications, false) or coalesce(c#>>'{health,medications}', '') <> '',
            medical_conditions   = coalesce(nullif(hp.medical_conditions, ''), nullif(c#>>'{health,medical_conditions}', '')),
            dietary_restrictions = coalesce(nullif(hp.dietary_restrictions, ''), nullif(c#>>'{health,dietary}', '')),
            updated_at           = now()
           where hp.id = v_health_id;
          perform public.roster_import_log_update(p_import_id, 'health_profiles', v_health_id, v_before);
        end if;
        v_health := v_health + 1;
      end if;

      -- Marking the season they came makes them "returning" next year.
      if v_season_id is not null then
        v_history_id := null;
        insert into public.participant_history (camp_id, season_id, participant_type, camper_id, attended)
        values (p_camp_id, v_season_id, 'camper', v_camper_id, true)
        on conflict (season_id, camper_id) where camper_id is not null do nothing
        returning id into v_history_id;
        if v_history_id is not null then
          v_history := v_history + 1;
          if v_matched then perform public.roster_import_log_insert(p_import_id, 'participant_history', v_history_id); end if;
        end if;
      end if;
    end loop;
  end loop;

  v_result := jsonb_build_object(
    'families_created', v_families_created, 'families_matched', v_families_matched,
    'guardians_created', v_guardians_created, 'guardians_matched', v_guardians_matched,
    'campers_created', v_campers_created, 'campers_matched', v_campers_matched,
    'health_profiles', v_health, 'history_rows', v_history);

  insert into public.roster_import_chunks (import_id, chunk, result) values (p_import_id, p_chunk, v_result);

  update public.roster_imports ri set totals = (
    select coalesce(jsonb_object_agg(k, total), '{}'::jsonb) from (
      select e.key k, sum(e.value::int) total
        from public.roster_import_chunks ch, jsonb_each_text(ch.result) e
       where ch.import_id = p_import_id
       group by e.key) t)
   where ri.id = p_import_id;

  return v_result;
end;
$$;

revoke all on function public.import_roster_chunk(uuid, uuid, int, text, int, jsonb) from public, anon;
grant execute on function public.import_roster_chunk(uuid, uuid, int, text, int, jsonb) to authenticated, service_role;

-- ---------------------------------------------------------------------------

create or replace function public.undo_roster_import(p_camp_id uuid, p_import_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_import public.roster_imports;
  v_campers int;
  v_guardians int;
  v_families int;
  v_kept int;
  v_restored int := 0;
  v_details_kept int := 0;
  v_n int;
  ch public.roster_import_changes;
begin
  if not public.has_camp_role(p_camp_id, array['registrar']) then
    raise exception 'only directors and registrars can undo an import' using errcode = '42501';
  end if;
  select * into v_import from public.roster_imports where id = p_import_id and camp_id = p_camp_id for update;
  if not found then raise exception 'import not found' using errcode = 'P0002'; end if;
  if v_import.undone_at is not null then raise exception 'this import was already undone' using errcode = '22023'; end if;

  -- 1. People already on file: put back each detail the import filled in, and
  --    remove each season or health row it added, unless staff changed it since.
  for ch in select * from public.roster_import_changes where import_id = p_import_id order by id desc loop
    if ch.column_name is null then
      execute format('delete from public.%I t where t.id = $1 and to_jsonb(t) = $2', ch.table_name)
        using ch.row_id, ch.new_value;
    else
      execute format(
        'update public.%1$I t set %2$I = (jsonb_populate_record(null::public.%1$I, jsonb_build_object(%3$L, $1))).%2$I
          where t.id = $2 and to_jsonb(t) -> %3$L is not distinct from $3',
        ch.table_name, ch.column_name, ch.column_name)
        using ch.old_value, ch.row_id, ch.new_value;
    end if;
    get diagnostics v_n = row_count;
    if v_n > 0 then v_restored := v_restored + 1; else v_details_kept := v_details_kept + 1; end if;
  end loop;

  -- 2. Campers this import created that nobody has registered, medicated or
  --    uploaded documents for since.
  with gone as (
    delete from public.campers ca
     where ca.camp_id = p_camp_id and ca.roster_import_id = p_import_id
       and not exists (select 1 from public.registrations r where r.camper_id = ca.id)
       and not exists (select 1 from public.emar_logs e where e.camper_id = ca.id)
       and not exists (select 1 from public.document_records d where d.camper_id = ca.id)
       and not exists (select 1 from public.camper_medications m where m.camper_id = ca.id)
    returning 1)
  select count(*) into v_campers from gone;

  with gone as (
    delete from public.guardians gu
     where gu.camp_id = p_camp_id and gu.roster_import_id = p_import_id
       and gu.auth_user_id is null
       and not exists (select 1 from public.campers ca where ca.guardian_id = gu.id)
       and not exists (select 1 from public.registrations r where r.guardian_id = gu.id)
    returning 1)
  select count(*) into v_guardians from gone;

  with gone as (
    delete from public.families f
     where f.camp_id = p_camp_id and f.roster_import_id = p_import_id
       and not exists (select 1 from public.campers ca where ca.family_id = f.id)
       and not exists (select 1 from public.guardians gu where gu.family_id = f.id)
       and not exists (select 1 from public.family_invoices i where i.family_id = f.id)
       and not exists (select 1 from public.financial_aid_applications a where a.family_id = f.id)
    returning 1)
  select count(*) into v_families from gone;

  select count(*) into v_kept from public.campers where camp_id = p_camp_id and roster_import_id = p_import_id;

  update public.roster_imports set undone_at = now() where id = p_import_id;

  return jsonb_build_object('campers_removed', v_campers, 'guardians_removed', v_guardians,
                            'families_removed', v_families, 'campers_kept', v_kept,
                            'details_restored', v_restored, 'details_kept', v_details_kept);
end;
$$;

revoke all on function public.undo_roster_import(uuid, uuid) from public, anon;
grant execute on function public.undo_roster_import(uuid, uuid) to authenticated, service_role;
