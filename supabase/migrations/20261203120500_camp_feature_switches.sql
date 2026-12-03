-- Per-camp feature switches. A key that is missing means the feature is on, so
-- every camp keeps what it has today. Keys: bunk_notes, canteen, camper_photos.
alter table public.camps
  add column if not exists features jsonb not null default '{}'::jsonb;

comment on column public.camps.features is
  'Feature switches set in Camp settings: bunk_notes, canteen, camper_photos. Missing key = on.';

-- Camp Hope said no to all three for Summer 2027 (Dec 2 call). Only sets the
-- keys still missing, so a director's later choice in Camp settings is kept.
update public.camps
   set features = '{"bunk_notes": false, "canteen": false, "camper_photos": false}'::jsonb || features
 where id = '52613766-4748-43b3-be34-9aeef50a2a91';
