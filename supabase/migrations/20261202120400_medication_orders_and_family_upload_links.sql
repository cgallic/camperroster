-- Medication orders for the eMAR, and per-registration document upload links
-- for families (Camp Hope, Dec 2026). Additive and idempotent.
--
--   1. camper_medications: what a nurse or director has ordered for one
--      registered camper (drug, dose, route, daily times, start/end dates,
--      prescribed vs parent-supplied). The app generates one emar_logs row per
--      scheduled dose from it; until now only the demo seed created doses.
--   2. emar_logs.medication_id: links a generated dose back to its order, with
--      a unique (medication_id, scheduled_time) so regeneration never doubles a
--      dose. Older rows (demo seed) keep a null medication_id.
--   3. registration_upload_links: one unguessable link per registration so a
--      family who registered through a public form can upload the camper's
--      documents. Only the SHA-256 of the token is stored; public access runs
--      through the service role after the token is checked, so anon gets no
--      grant and there is no anon policy.

-- 1. Medication orders --------------------------------------------------------
create table if not exists public.camper_medications (
  id               uuid primary key default gen_random_uuid(),
  camp_id          uuid not null references public.camps(id) on delete cascade,
  camper_id        uuid not null references public.campers(id) on delete cascade,
  registration_id  uuid references public.registrations(id) on delete set null,
  session_id       uuid not null references public.camp_sessions(id) on delete cascade,
  medication_name  text not null check (char_length(medication_name) between 1 and 200),
  dosage           text not null check (char_length(dosage) between 1 and 200),
  route            text check (route is null or char_length(route) <= 100),
  -- Local wall-clock times, 'HH:MM', interpreted in `timezone`.
  schedule_times   text[] not null default '{}',
  timezone         text not null default 'UTC',
  start_date       date not null,
  end_date         date not null,
  source           text not null default 'prescribed' check (source in ('prescribed', 'parent_supplied')),
  prescriber       text check (prescriber is null or char_length(prescriber) <= 200),
  notes            text check (notes is null or char_length(notes) <= 1000),
  status           text not null default 'active' check (status in ('active', 'stopped')),
  stopped_at       timestamptz,
  stopped_by       text,
  created_by       text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint camper_medications_dates_ck check (end_date >= start_date)
);

create index if not exists camper_medications_camp_idx    on public.camper_medications (camp_id, status);
create index if not exists camper_medications_camper_idx  on public.camper_medications (camper_id);
create index if not exists camper_medications_session_idx on public.camper_medications (session_id);
create index if not exists camper_medications_registration_idx on public.camper_medications (registration_id);

alter table public.camper_medications enable row level security;
revoke all on table public.camper_medications from anon;

-- Same door as emar_logs: the nurse, and directors through has_camp_role.
drop policy if exists camper_medications_medical_all on public.camper_medications;
create policy camper_medications_medical_all on public.camper_medications
  for all to authenticated
  using (public.has_camp_role(camp_id, array['nurse']))
  with check (
    public.has_camp_role(camp_id, array['nurse'])
    and exists (
      select 1 from public.campers c
       where c.id = camper_medications.camper_id
         and c.camp_id = camper_medications.camp_id
    )
  );

drop trigger if exists audit_camper_medications on public.camper_medications;
create trigger audit_camper_medications after insert or update or delete on public.camper_medications
  for each row execute function public.record_audit();

-- 2. Link doses to their order ------------------------------------------------
alter table public.emar_logs
  add column if not exists medication_id uuid references public.camper_medications(id) on delete set null;

create index if not exists emar_logs_medication_idx on public.emar_logs (medication_id);
-- Not partial: PostgREST's on_conflict needs a plain unique index, and null
-- medication_ids (older rows) never collide because nulls are distinct.
create unique index if not exists emar_logs_medication_time_uq
  on public.emar_logs (medication_id, scheduled_time);

-- 3. Family upload links ------------------------------------------------------
create table if not exists public.registration_upload_links (
  id               uuid primary key default gen_random_uuid(),
  camp_id          uuid not null references public.camps(id) on delete cascade,
  registration_id  uuid not null references public.registrations(id) on delete cascade,
  camper_id        uuid not null references public.campers(id) on delete cascade,
  token_sha256     text not null unique,
  created_at       timestamptz not null default now(),
  expires_at       timestamptz not null default (now() + interval '400 days'),
  revoked_at       timestamptz,
  last_used_at     timestamptz
);

create index if not exists registration_upload_links_registration_idx
  on public.registration_upload_links (registration_id);
create index if not exists registration_upload_links_camp_idx
  on public.registration_upload_links (camp_id, created_at desc);
create index if not exists registration_upload_links_camper_idx
  on public.registration_upload_links (camper_id);

alter table public.registration_upload_links enable row level security;
revoke all on table public.registration_upload_links from anon;

-- Staff may see that a link exists (and revoke it); the token itself is never stored.
drop policy if exists registration_upload_links_staff_select on public.registration_upload_links;
create policy registration_upload_links_staff_select on public.registration_upload_links
  for select to authenticated
  using (public.has_camp_role(camp_id, array['registrar', 'nurse']));

drop policy if exists registration_upload_links_registrar_update on public.registration_upload_links;
create policy registration_upload_links_registrar_update on public.registration_upload_links
  for update to authenticated
  using (public.has_camp_role(camp_id, array['registrar']))
  with check (public.has_camp_role(camp_id, array['registrar']));

drop trigger if exists audit_registration_upload_links on public.registration_upload_links;
create trigger audit_registration_upload_links after insert or update or delete on public.registration_upload_links
  for each row execute function public.record_audit();
