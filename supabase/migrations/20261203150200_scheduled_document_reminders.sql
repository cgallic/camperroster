-- Scheduled missing-documents reminders (Camp settings > Automatic messages).
--
-- 1. Two camp settings: send the reminder N days before the active season's
--    forms due date, and N days after it. Null means off, which is the default.
-- 2. A record of each reminder sent, one row per camp, season, reminder point
--    and household, so the daily run never sends the same reminder twice.
--
-- Additive and safe to run more than once.

-- 1. Settings ------------------------------------------------------------------
alter table public.camps
  add column if not exists document_reminder_days_before integer,
  add column if not exists document_reminder_days_after integer;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'camps_document_reminder_days_before_range'
  ) then
    alter table public.camps
      add constraint camps_document_reminder_days_before_range
      check (document_reminder_days_before is null or document_reminder_days_before between 1 and 60);
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'camps_document_reminder_days_after_range'
  ) then
    alter table public.camps
      add constraint camps_document_reminder_days_after_range
      check (document_reminder_days_after is null or document_reminder_days_after between 1 and 60);
  end if;
end $$;

comment on column public.camps.document_reminder_days_before is
  'Days before the active season''s forms due date to email households still missing required paperwork. Null = off.';
comment on column public.camps.document_reminder_days_after is
  'Days after the forms due date to email households still missing required paperwork. Null = off.';

-- 2. What was sent ---------------------------------------------------------------
create table if not exists public.document_reminder_sends (
  id                  uuid primary key default gen_random_uuid(),
  camp_id             uuid not null references public.camps(id) on delete cascade,
  season_id           uuid not null references public.seasons(id) on delete cascade,
  -- e.g. 'before:7:2027-06-01' or 'after:3:2027-06-01'
  reminder_key        text not null,
  -- families.id, or 'guardian:<id>' for a camper without a family
  household_key       text not null,
  outgoing_message_id uuid references public.outgoing_messages(id) on delete set null,
  created_at          timestamptz not null default now(),
  unique (camp_id, season_id, reminder_key, household_key)
);

comment on table public.document_reminder_sends is
  'One row per scheduled missing-documents reminder queued for a household. The unique key is what stops a second send.';

alter table public.document_reminder_sends enable row level security;
revoke all on table public.document_reminder_sends from anon;
grant select on table public.document_reminder_sends to authenticated;
grant all on table public.document_reminder_sends to service_role;

-- Staff of the camp can see what went out; only the scheduled run (service role) writes.
drop policy if exists document_reminder_sends_member_select on public.document_reminder_sends;
create policy document_reminder_sends_member_select on public.document_reminder_sends
  for select to authenticated
  using (public.is_camp_member(camp_id));
