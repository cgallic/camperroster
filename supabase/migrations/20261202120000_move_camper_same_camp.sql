-- move_camper_to_cabin checked the caller's role on the cabin's camp but never
-- checked that the registration belongs to that same camp. Since accounts can
-- belong to several camps (camp switcher, Dec 2026), a director of two camps
-- could place one camp's camper in the other camp's cabin. The app route
-- already checks both; this makes the function refuse it too.
create or replace function public.move_camper_to_cabin(p_registration_id uuid, p_cabin_id uuid, p_override boolean default false)
returns void
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_cabin  record;
  v_camper record;
begin
  select * into v_cabin from public.cabins where id = p_cabin_id for update;
  if not found then
    raise exception 'Cabin % not found', p_cabin_id;
  end if;

  if not public.has_camp_role(v_cabin.camp_id, array['registrar']) then
    raise exception 'Not authorised to move campers for this camp' using errcode = '42501';
  end if;

  select c.* into v_camper
    from public.registrations r
    join public.campers c on c.id = r.camper_id
   where r.id = p_registration_id
     and r.camp_id = v_cabin.camp_id;

  if not found then
    raise exception 'Registration % not found in this camp', p_registration_id;
  end if;

  if v_camper.gender is distinct from v_cabin.gender
     or v_camper.grade_entering not between v_cabin.min_grade and v_cabin.max_grade then
    raise exception 'Camper does not match this cabin''s gender or grade band' using errcode = '23514';
  end if;

  if not p_override and public.cabin_camper_count(p_cabin_id) >= v_cabin.capacity then
    raise exception 'Cabin % is at capacity', v_cabin.name using errcode = '23514';
  end if;

  delete from public.cabin_assignments where registration_id = p_registration_id;

  insert into public.cabin_assignments (camp_id, cabin_id, registration_id, occupant_role)
  values (v_cabin.camp_id, p_cabin_id, p_registration_id, 'camper');
end;
$function$;
