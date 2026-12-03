-- Answers that raise a flag for leadership review (Camp Hope, Dec 2 call).
--
-- form_fields.flag_when marks a question: when the answer matches, the
-- submission is stored with that flag and staff see it on Current Intake and
-- Director Home until someone marks it reviewed. Acceptance is unchanged.
--
--   {"op":"eq","value":"Yes"}        one answer (yes/no, or a checked checkbox)
--   {"op":"in","values":["ADHD",..]} any of these chosen options
--   {"op":"any"}                     any real answer to a text question
--
-- Additive and idempotent: every statement can run twice.

alter table public.form_fields
  add column if not exists flag_when jsonb,
  add column if not exists flag_label text;

comment on column public.form_fields.flag_when is
  'When an answer to this question needs leadership review: {"op":"eq","value":..} | {"op":"in","values":[..]} | {"op":"any"}. Null means never.';
comment on column public.form_fields.flag_label is
  'Short reason shown to staff when the flag is raised, e.g. "Prescription medication".';

alter table public.form_submissions
  add column if not exists flags jsonb not null default '[]'::jsonb,
  add column if not exists flags_reviewed_by uuid,
  add column if not exists flags_reviewed_at timestamptz;

comment on column public.form_submissions.flags is
  'Flags this submission raised: [{field_key, label, answer, camper_index?, camper_name?, registration_id?}].';
comment on column public.form_submissions.flags_reviewed_by is
  'auth user id of the staff member who marked the flags reviewed.';
comment on column public.form_submissions.flags_reviewed_at is
  'When the flags were marked reviewed. Null with flags present means waiting for review.';

create index if not exists form_submissions_flags_unreviewed_idx
  on public.form_submissions (camp_id)
  where flags_reviewed_at is null and flags <> '[]'::jsonb;

-- Camp Hope: flag questions that already ask about prescription or daily
-- medication, allergies, special needs or an aide in school. On 2026-12-03
-- none of its forms asked these (the only near match is the medical and health
-- waiver, which is excluded), so this changes nothing today; it covers any such
-- question added before this migration is applied. Only where flag_when is
-- still null, so a choice made in the builder is never overwritten.
update public.form_fields ff
   set flag_when = case
         when ff.field_type = 'checkbox' then '{"op":"eq","value":"Yes"}'::jsonb
         when ff.field_type in ('radio', 'select') then '{"op":"eq","value":"Yes"}'::jsonb
         else '{"op":"any"}'::jsonb
       end,
       flag_label = coalesce(ff.flag_label, case
         when (ff.field_key || ' ' || ff.label) ~* '(prescri|medicat)' then 'Prescription medication'
         when (ff.field_key || ' ' || ff.label) ~* 'allerg' then 'Allergies'
         when (ff.field_key || ' ' || ff.label) ~* '(^|[^a-z])aides?([^a-z]|$)' then 'Aide in school'
         else 'Special needs'
       end)
 where ff.camp_id = '52613766-4748-43b3-be34-9aeef50a2a91'
   and ff.flag_when is null
   and ff.field_type in ('text', 'textarea', 'checkbox', 'radio', 'select')
   and (ff.field_key || ' ' || ff.label) ~* '(prescri|medicat|allerg|special.?needs?|adhd|(^|[^a-z])aides?([^a-z]|$))'
   and (ff.field_key || ' ' || ff.label) !~* 'waiver'
   -- A yes/no question is flagged on "Yes", so it must offer "Yes".
   and (ff.field_type not in ('radio', 'select') or ff.options @> '["Yes"]'::jsonb);
