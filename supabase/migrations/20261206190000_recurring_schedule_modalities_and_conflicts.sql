-- Add an explicit modality to each recurring schedule. Keep ambiguous legacy rows null for review.
alter table public.recurring_student_schedules
  add column if not exists modality text;

alter table public.recurring_student_schedules
  drop constraint if exists recurring_student_schedules_modality_check;
alter table public.recurring_student_schedules
  add constraint recurring_student_schedules_modality_check
  check (modality is null or modality in ('pilates','musculacao'));

-- Backfill only when the student's modality identifies exactly one valid schedule type.
update public.recurring_student_schedules r
set modality = s.modality
from public.students s
where s.id = r.student_id
  and s.organization_id = r.organization_id
  and s.modality in ('pilates','musculacao')
  and r.modality is null;

drop policy if exists recurring_schedules_professor_read on public.recurring_student_schedules;
create policy recurring_schedules_professor_read
  on public.recurring_student_schedules for select
  using (private.is_student_assigned_to_current_professor(organization_id, student_id, modality));

drop policy if exists recurring_schedules_professor_insert on public.recurring_student_schedules;
create policy recurring_schedules_professor_insert
  on public.recurring_student_schedules for insert
  with check (
    created_by = (select auth.uid())
    and modality in ('pilates','musculacao')
    and private.is_student_assigned_to_current_professor(organization_id, student_id, modality)
    and exists (
      select 1 from public.professor_settings ps
      where ps.organization_id = recurring_student_schedules.organization_id
        and ps.professor_user_id = (select auth.uid())
        and ps.active = true and ps.modality = recurring_student_schedules.modality
    )
  );

drop policy if exists recurring_schedules_professor_delete on public.recurring_student_schedules;
create policy recurring_schedules_professor_delete
  on public.recurring_student_schedules for delete
  using (
    modality in ('pilates','musculacao')
    and private.is_student_assigned_to_current_professor(organization_id, student_id, modality)
  );

create or replace function public.find_student_schedule_conflict(
  p_organization_id uuid,
  p_student_id uuid,
  p_weekday integer,
  p_starts_at time,
  p_modality text
) returns table(conflict_modality text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_allowed boolean := false;
begin
  if p_modality not in ('pilates','musculacao') then
    raise exception 'Invalid modality';
  end if;

  if private.has_org_role(p_organization_id, array['owner','admin']) then
    v_allowed := true;
  elsif private.has_org_role(p_organization_id, array['professor']) then
    select exists (
      select 1 from public.professor_settings ps
      where ps.organization_id = p_organization_id
        and ps.professor_user_id = (select auth.uid())
        and ps.active = true and ps.modality = p_modality
    ) and private.is_student_assigned_to_current_professor(p_organization_id,p_student_id,p_modality)
    into v_allowed;
  end if;

  if not v_allowed then
    raise exception 'Not authorized to check this schedule';
  end if;

  return query
    select coalesce(r.modality,'modalidade não identificada')
    from public.recurring_student_schedules r
    where r.organization_id = p_organization_id
      and r.student_id = p_student_id
      and r.weekday = p_weekday
      and r.starts_at = p_starts_at
      and r.modality is distinct from p_modality
    limit 1;
end;
$$;

revoke all on function public.find_student_schedule_conflict(uuid,uuid,integer,time,text) from public;
grant execute on function public.find_student_schedule_conflict(uuid,uuid,integer,time,text) to authenticated;
