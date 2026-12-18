-- Per-camper billing (2026-12-18): $3 per registered camper after the first 25
-- of each camp year, reported to a Stripe meter by /api/billing/report-usage.
-- One row per camp per camp year holds how many campers Stripe already knows
-- about, so each camper is billed once. Written only by the service role.

create table if not exists public.billing_usage_reports (
  camp_id uuid not null references public.camps(id) on delete cascade,
  camp_year integer not null,
  billed_campers integer not null default 0 check (billed_campers >= 0),
  updated_at timestamptz not null default now(),
  primary key (camp_id, camp_year)
);

alter table public.billing_usage_reports enable row level security;
revoke all on public.billing_usage_reports from anon, authenticated;
