-- Staff feedback from the "Feedback" button, and on/off switches for the
-- messages the system sends on its own.
--
-- Additive and idempotent: every statement can run twice.

-- 1. Feedback reports -----------------------------------------------------------
create table if not exists public.feedback_reports (
  id          uuid primary key default gen_random_uuid(),
  camp_id     uuid not null references public.camps(id) on delete cascade,
  user_id     uuid not null default auth.uid(),
  page_url    text,
  message     text not null check (char_length(message) between 1 and 5000),
  user_agent  text,
  created_at  timestamptz not null default now(),
  status      text not null default 'new'
);

create index if not exists feedback_reports_camp_idx
  on public.feedback_reports (camp_id, created_at desc);

comment on table public.feedback_reports is
  'What staff typed into the Feedback button: something broken or a change they want. Camper Roster is alerted on each one.';

alter table public.feedback_reports enable row level security;
revoke all on table public.feedback_reports from anon;
grant select, insert on table public.feedback_reports to authenticated;
grant all on table public.feedback_reports to service_role;

-- Any signed-in member of the camp can send feedback, only as themselves.
drop policy if exists feedback_reports_member_insert on public.feedback_reports;
create policy feedback_reports_member_insert on public.feedback_reports
  for insert to authenticated
  with check (public.is_camp_member(camp_id) and user_id = auth.uid());

-- The camp's directors can read it.
drop policy if exists feedback_reports_director_select on public.feedback_reports;
create policy feedback_reports_director_select on public.feedback_reports
  for select to authenticated
  using (public.is_camp_director(camp_id));

-- 2. Automatic message switches -------------------------------------------------
alter table public.camps
  add column if not exists automatic_message_settings jsonb not null default '{}'::jsonb;

comment on column public.camps.automatic_message_settings is
  'On/off per automatic message, e.g. {"form_confirmation": false}. A missing key means on.';
