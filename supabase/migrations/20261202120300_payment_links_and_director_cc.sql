-- Payment links for families without a portal login, and CC on director alerts.
--
-- Families who register through an admin-built form have no portal account,
-- so Stripe used to send them back to /portal, a page they cannot open. Each
-- invoice now carries an unguessable token behind a public /pay/<token> page
-- that shows only that household's invoice and a pay button. The token is two
-- random UUIDs (244 random bits); it is never derived from the invoice id.
--
-- Additive and idempotent: every statement can run twice.

alter table public.family_invoices
  add column if not exists pay_token text not null
  default (replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''));

create unique index if not exists family_invoices_pay_token_key
  on public.family_invoices (pay_token);

comment on column public.family_invoices.pay_token is
  'Secret for the public /pay/<token> page. Whoever holds it can see this one invoice and pay it, nothing else.';

-- Extra addresses copied on the new-form-submission alert, besides director_email.
alter table public.camps
  add column if not exists director_cc_emails text[];

comment on column public.camps.director_cc_emails is
  'Copied (CC) on the director alert for each new form submission. Null or empty means only director_email gets it.';

-- How a family pays by check, shown on the pay page and in the confirmation
-- email when online payment is off. Null falls back to a generic line.
alter table public.camps
  add column if not exists check_payment_instructions text;

comment on column public.camps.check_payment_instructions is
  'Plain-text check instructions (payee, mailing address, deadline) shown to families when online tuition payment is not available.';
