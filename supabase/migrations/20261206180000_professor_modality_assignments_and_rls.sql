-- Assign each professor to one modality and each student to a professor per modality.
alter table public.professor_settings
  add column if not exists modality text;
alter table public.professor_settings add column if not exists email text;

alter table public.professor_settings
  add constraint professor_settings_modality_check
  check (modality is null or modality in ('pilates','musculacao'));

create unique index if not exists professor_settings_one_active_per_modality
  on public.professor_settings (organization_id, modality)
  where active = true and modality is not null;

create table if not exists public.student_professor_assignments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  student_id uuid not null,
  professor_id uuid not null,
  modality text not null check (modality in ('pilates','musculacao')),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  constraint student_professor_assignments_student_fk
    foreign key (organization_id, student_id)
    references public.students(organization_id, id) on delete cascade,
  constraint student_professor_assignments_professor_fk
    foreign key (organization_id, professor_id)
    references public.professor_settings(organization_id, id) on delete cascade,
  constraint student_professor_assignments_unique
    unique (organization_id, student_id, modality)
);


create or replace function private.validate_student_professor_assignment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $assignment$
declare
  v_student_modality text;
  v_professor_modality text;
begin
  select s.modality into v_student_modality
  from public.students s
  where s.id = new.student_id and s.organization_id = new.organization_id;

  select ps.modality into v_professor_modality
  from public.professor_settings ps
  where ps.id = new.professor_id
    and ps.organization_id = new.organization_id
    and ps.active = true;

  if v_professor_modality is null or v_professor_modality <> new.modality then
    raise exception 'Professor modality does not match assignment modality';
  end if;
  if v_student_modality is null or v_student_modality not in (new.modality, 'ambos') then
    raise exception 'Student modality does not match assignment modality';
  end if;
  return new;
end;
$assignment$;

drop trigger if exists validate_student_professor_assignment on public.student_professor_assignments;
create trigger validate_student_professor_assignment
before insert or update on public.student_professor_assignments
for each row execute function private.validate_student_professor_assignment();

create index if not exists student_professor_assignments_professor_idx
  on public.student_professor_assignments (organization_id, professor_id);

alter table public.student_professor_assignments enable row level security;

create policy student_professor_assignments_admin_all
  on public.student_professor_assignments for all
  using (private.is_org_admin(organization_id))
  with check (private.is_org_admin(organization_id));

create or replace function private.is_student_assigned_to_current_professor(
  p_organization_id uuid,
  p_student_id uuid,
  p_modality text default null
) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.student_professor_assignments a
    join public.professor_settings ps
      on ps.id = a.professor_id
     and ps.organization_id = a.organization_id
    where a.organization_id = p_organization_id
      and a.student_id = p_student_id
      and ps.professor_user_id = (select auth.uid())
      and ps.active = true
      and ps.modality = a.modality
      and (p_modality is null or a.modality = p_modality)
      and private.has_org_role(p_organization_id, array['professor'])
  );
$$;

create policy student_professor_assignments_professor_read
  on public.student_professor_assignments for select
  using (
    exists (
      select 1 from public.professor_settings ps
      where ps.id = student_professor_assignments.professor_id
        and ps.organization_id = student_professor_assignments.organization_id
        and ps.professor_user_id = (select auth.uid())
        and ps.active = true
    )
  );

drop policy if exists students_professor_read_assigned on public.students;
create policy students_professor_read_assigned
  on public.students for select
  using (
    private.is_student_assigned_to_current_professor(organization_id, id)
    or (assigned_professor_id is not null and exists (
      select 1 from public.professor_settings ps
      where ps.id = students.assigned_professor_id
        and ps.organization_id = students.organization_id
        and ps.professor_user_id = (select auth.uid())
        and ps.active = true
    ))
  );

create policy recurring_schedules_professor_read
  on public.recurring_student_schedules for select
  using (private.is_student_assigned_to_current_professor(organization_id, student_id));

create policy recurring_schedules_professor_insert
  on public.recurring_student_schedules for insert
  with check (
    created_by = (select auth.uid())
    and private.is_student_assigned_to_current_professor(organization_id, student_id)
  );

create policy recurring_schedules_professor_delete
  on public.recurring_student_schedules for delete
  using (private.is_student_assigned_to_current_professor(organization_id, student_id));

-- Assessments may be viewed and maintained only for students assigned to this professor.
drop policy if exists student_assessments_select_authorized on public.student_assessments;
create policy student_assessments_select_authorized
  on public.student_assessments for select
  using (
    private.has_org_role(organization_id, array['owner','admin'])
    or private.is_student_assigned_to_current_professor(organization_id, student_id)
  );

drop policy if exists student_assessments_insert_authorized on public.student_assessments;
create policy student_assessments_insert_authorized
  on public.student_assessments for insert
  with check (
    created_by = auth.uid() and updated_by = auth.uid()
    and (
      private.has_org_role(organization_id, array['owner','admin'])
      or private.is_student_assigned_to_current_professor(organization_id, student_id)
    )
  );

drop policy if exists student_assessments_update_authorized on public.student_assessments;
create policy student_assessments_update_authorized
  on public.student_assessments for update
  using (
    private.has_org_role(organization_id, array['owner','admin'])
    or private.is_student_assigned_to_current_professor(organization_id, student_id)
  )
  with check (
    updated_by = auth.uid()
    and (
      private.has_org_role(organization_id, array['owner','admin'])
      or private.is_student_assigned_to_current_professor(organization_id, student_id)
    )
  );

drop policy if exists makeups_professor_read on public.makeup_credits;
create policy makeups_professor_read
  on public.makeup_credits for select
  using (private.is_student_assigned_to_current_professor(organization_id, student_id));

-- Replacements are tied to the professor's own user account and the assigned student.
drop policy if exists schedule_makeups_professor_read on public.schedule_makeups;
create policy schedule_makeups_professor_read
  on public.schedule_makeups for select
  using (
    professor_user_id = (select auth.uid())
    and private.is_student_assigned_to_current_professor(organization_id, student_id)
  );

drop policy if exists schedule_makeups_professor_insert on public.schedule_makeups;
create policy schedule_makeups_professor_insert
  on public.schedule_makeups for insert
  with check (
    professor_user_id = (select auth.uid())
    and created_by = (select auth.uid())
    and private.is_student_assigned_to_current_professor(organization_id, student_id)
  );

drop policy if exists schedule_makeups_professor_delete on public.schedule_makeups;
create policy schedule_makeups_professor_delete
  on public.schedule_makeups for delete
  using (
    professor_user_id = (select auth.uid())
    and private.is_student_assigned_to_current_professor(organization_id, student_id)
  );

-- Session bookings must belong to both the logged-in professor and their assigned student.
drop policy if exists bookings_professor_read_own on public.bookings;
create policy bookings_professor_read_own
  on public.bookings for select
  using (
    exists (
      select 1
      from public.class_sessions s
      join public.professor_settings ps
        on ps.id = s.professor_id and ps.organization_id = s.organization_id
      where s.id = bookings.session_id
        and s.organization_id = bookings.organization_id
        and ps.professor_user_id = (select auth.uid())
        and ps.active = true
    )
    and private.is_student_assigned_to_current_professor(organization_id, student_id)
  );

drop policy if exists bookings_professor_insert_own on public.bookings;
create policy bookings_professor_insert_own
  on public.bookings for insert
  with check (
    created_by = (select auth.uid())
    and exists (
      select 1
      from public.class_sessions s
      join public.professor_settings ps
        on ps.id = s.professor_id and ps.organization_id = s.organization_id
      where s.id = bookings.session_id
        and s.organization_id = bookings.organization_id
        and ps.professor_user_id = (select auth.uid())
        and ps.active = true
    )
    and private.is_student_assigned_to_current_professor(organization_id, student_id)
  );

drop policy if exists bookings_professor_update_own on public.bookings;
create policy bookings_professor_update_own
  on public.bookings for update
  using (
    exists (
      select 1
      from public.class_sessions s
      join public.professor_settings ps
        on ps.id = s.professor_id and ps.organization_id = s.organization_id
      where s.id = bookings.session_id
        and s.organization_id = bookings.organization_id
        and ps.professor_user_id = (select auth.uid())
        and ps.active = true
    )
    and private.is_student_assigned_to_current_professor(organization_id, student_id)
  )
  with check (
    exists (
      select 1
      from public.class_sessions s
      join public.professor_settings ps
        on ps.id = s.professor_id and ps.organization_id = s.organization_id
      where s.id = bookings.session_id
        and s.organization_id = bookings.organization_id
        and ps.professor_user_id = (select auth.uid())
        and ps.active = true
    )
    and private.is_student_assigned_to_current_professor(organization_id, student_id)
  );
