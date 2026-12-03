-- Saved custom reports (Camp Hope call, Dec 2 2026).
--
-- Justin and Peter build their own lists from any question on the forms
-- ("every boy under 5th grade with a food allergy") and save them as named
-- templates the kitchen, nurses and cabin leads can reopen. A template is only
-- a definition (population, columns, filters, sort) in jsonb; the rows are
-- worked out from live data every time it runs, so nothing here copies
-- anybody's answers.
--
-- Additive and idempotent. Access matches the Reports page: directors and
-- registrars of the camp. Three starter templates are seeded for Camp Hope.

create table if not exists public.report_templates (
  id          uuid primary key default gen_random_uuid(),
  camp_id     uuid not null references public.camps(id) on delete cascade,
  name        text not null check (char_length(btrim(name)) between 1 and 120),
  definition  jsonb not null default '{}'::jsonb check (jsonb_typeof(definition) = 'object'),
  created_by  uuid default auth.uid() references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (camp_id, name)
);

create index if not exists report_templates_created_by_idx on public.report_templates (created_by);

create or replace function public.touch_report_templates_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists report_templates_touch_updated_at on public.report_templates;
create trigger report_templates_touch_updated_at
  before update on public.report_templates
  for each row execute function public.touch_report_templates_updated_at();

alter table public.report_templates enable row level security;
revoke all on table public.report_templates from anon;

-- has_camp_role always admits the camp's director.
drop policy if exists report_templates_select on public.report_templates;
create policy report_templates_select on public.report_templates
  for select to authenticated
  using (public.has_camp_role(camp_id, array['registrar']));

drop policy if exists report_templates_write on public.report_templates;
create policy report_templates_write on public.report_templates
  for all to authenticated
  using (public.has_camp_role(camp_id, array['registrar']))
  with check (public.has_camp_role(camp_id, array['registrar']));

drop trigger if exists audit_report_templates on public.report_templates;
create trigger audit_report_templates after insert or update or delete on public.report_templates
  for each row execute function public.record_audit();

-- Starter templates for Camp Hope. They use the built-in health fields, so
-- they work before any form question is added. Re-running changes nothing.
insert into public.report_templates (camp_id, name, definition, created_by)
select c.id, t.name, t.definition, null
  from public.camps c
 cross join (values
   ('Food allergies (kitchen)',
    '{"population":"campers",
      "columns":["b:fullName","b:cabin","b:grade","b:allergyDetails","b:dietaryRestrictions","b:hasEpipen","b:epipenLocation"],
      "filters":[{"field":"b:hasAllergies","op":"yes"}],
      "sortBy":"b:fullName"}'::jsonb),
   ('Prescription medications (nurses)',
    '{"population":"campers",
      "columns":["b:fullName","b:cabin","b:grade","b:medicationDetails","b:medicalConditions","b:guardianName","b:guardianPhone","b:physicianName","b:physicianPhone"],
      "filters":[{"field":"b:hasMedications","op":"yes"}],
      "sortBy":"b:fullName"}'::jsonb),
   ('Allergies by cabin',
    '{"population":"campers",
      "columns":["b:cabin","b:fullName","b:grade","b:allergyDetails","b:hasEpipen","b:epipenLocation"],
      "filters":[{"field":"b:hasAllergies","op":"yes"}],
      "sortBy":"b:cabin"}'::jsonb)
 ) as t(name, definition)
 where c.id = '52613766-4748-43b3-be34-9aeef50a2a91'
on conflict (camp_id, name) do nothing;
