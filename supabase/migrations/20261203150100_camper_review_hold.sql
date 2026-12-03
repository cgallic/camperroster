-- Hold a camper for leadership review when their registration raised a flagged
-- answer (Camp Hope, Dec 2 call: "talk through it before accepting them").
--
-- registrations.review_status is null for a camper who was never held, which
-- is every camper today. Public intake writes 'needs_review' instead of placing
-- a flagged camper in a cabin; Current Intake then records 'accepted' (placed
-- in a cabin then) or 'not_accepted' (registrations.status is set to
-- 'not_accepted' too). Per camp, camps.features.hold_flagged_campers = false
-- turns holding off; a missing key means on.
--
-- Additive and idempotent: every statement can run twice.

alter table public.registrations
  add column if not exists review_status text,
  add column if not exists review_decided_by uuid,
  add column if not exists review_decided_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conname = 'registrations_review_status_check'
       and conrelid = 'public.registrations'::regclass
  ) then
    alter table public.registrations
      add constraint registrations_review_status_check
      check (review_status is null or review_status in ('needs_review', 'accepted', 'not_accepted'));
  end if;
end $$;

comment on column public.registrations.review_status is
  'Leadership review of a camper held for flagged answers: needs_review, accepted or not_accepted. Null = never held.';
comment on column public.registrations.review_decided_by is
  'auth user id of the staff member who accepted or did not accept the held camper.';
comment on column public.registrations.review_decided_at is
  'When the held camper was accepted or not accepted.';

create index if not exists registrations_needs_review_idx
  on public.registrations (camp_id)
  where review_status = 'needs_review';
