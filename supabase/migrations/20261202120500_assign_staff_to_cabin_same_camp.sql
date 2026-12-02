-- Seating a volunteer in a cabin, now that the cabin board calls it.
--
-- assign_staff_to_cabin checked the caller's role on the cabin's camp but never
-- that the volunteer belongs to that camp. Because it is SECURITY DEFINER, a
-- registrar of one camp could pass another camp's staff_application_id and
-- unseat that volunteer from their own camp's cabin. It now refuses a volunteer
-- from another camp, and one on file only as a past volunteer (2026 imports),
-- who has not applied for this season. Same signature, role check and grants.

create or replace function public.assign_staff_to_cabin(
  p_staff_application_id uuid,
  p_cabin_id uuid,
  p_occupant_role text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_cabin record;
  v_staff record;
begin
  if p_occupant_role not in ('teen_counselor', 'adult_sleep_in') then
    raise exception 'Occupant role must be teen_counselor or adult_sleep_in'
      using errcode = '23514';
  end if;

  select * into v_cabin from public.cabins where id = p_cabin_id;
  if not found then
    raise exception 'Cabin % not found', p_cabin_id;
  end if;

  if not public.has_camp_role(v_cabin.camp_id, array['registrar']) then
    raise exception 'Not authorised to seat volunteers for this camp'
      using errcode = '42501';
  end if;

  select id, camp_id, status into v_staff
    from public.staff_applications
   where id = p_staff_application_id;
  if not found or v_staff.camp_id is distinct from v_cabin.camp_id then
    raise exception 'That volunteer is not in this camp'
      using errcode = '23514';
  end if;
  if v_staff.status = 'past_volunteer' then
    raise exception 'Past volunteers must apply for this season before they can be seated'
      using errcode = '23514';
  end if;

  delete from public.cabin_assignments
   where staff_application_id = p_staff_application_id
     and camp_id = v_cabin.camp_id;

  insert into public.cabin_assignments (camp_id, cabin_id, staff_application_id, occupant_role)
  values (v_cabin.camp_id, p_cabin_id, p_staff_application_id, p_occupant_role);
end;
$$;

revoke execute on function public.assign_staff_to_cabin(uuid, uuid, text) from public, anon;
grant execute on function public.assign_staff_to_cabin(uuid, uuid, text) to authenticated;
