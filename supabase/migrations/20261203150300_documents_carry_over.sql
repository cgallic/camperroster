-- Documents carry over between seasons, and a document can be required only
-- when a form answer calls for it (Dec 2 call with Camp Hope).
--
-- * document_records.carried_over_from: a returning family pressed "Still
--   valid, keep it" on last year's file (an insurance card). The new record is
--   this season's and points at the same file; this column names the record it
--   came from, so staff see "Carried over from 2026".
-- * document_types.required_when: optional {field_key, op, value | values},
--   read with the same matcher as form_fields.flag_when. The type is required
--   for a camper only when their answer to that question matches. Null (the
--   default) keeps today's rule: required for every camper. No camp's current
--   requirements change here.
--
-- Additive and idempotent.

alter table public.document_records
  add column if not exists carried_over_from uuid references public.document_records(id) on delete set null;

comment on column public.document_records.carried_over_from is
  'The earlier season''s record this one keeps the file of, when a family chose to keep last year''s document.';

alter table public.document_types
  add column if not exists required_when jsonb;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'document_types_required_when_object_ck'
  ) then
    alter table public.document_types
      add constraint document_types_required_when_object_ck
      check (required_when is null or jsonb_typeof(required_when) = 'object');
  end if;
end $$;

comment on column public.document_types.required_when is
  'Optional {field_key, op, value|values} (op any, eq or in). Required for a camper only when their answer matches; null means every camper.';
