-- Allow professors to maintain only students assigned to their own modality.
drop policy if exists students_professor_update_assigned on public.students;
create policy students_professor_update_assigned
  on public.students for update
  using (private.is_student_assigned_to_current_professor(organization_id, id))
  with check (
    private.is_student_assigned_to_current_professor(organization_id, id)
    and exists (
      select 1
      from public.professor_settings ps
      join public.student_professor_assignments a
        on a.professor_id = ps.id
       and a.organization_id = ps.organization_id
      where ps.organization_id = students.organization_id
        and ps.professor_user_id = (select auth.uid())
        and ps.active = true
        and a.student_id = students.id
        and (students.modality = a.modality or students.modality = 'ambos')
    )
  );

-- Health/anamnesis notes are visible and editable only to the assigned professor
-- and organization administrators.
drop policy if exists health_notes_professor_read_assigned on public.student_health_notes;
create policy health_notes_professor_read_assigned
  on public.student_health_notes for select
  using (private.is_student_assigned_to_current_professor(organization_id, student_id));

drop policy if exists health_notes_professor_insert_assigned on public.student_health_notes;
create policy health_notes_professor_insert_assigned
  on public.student_health_notes for insert
  with check (
    updated_by = (select auth.uid())
    and private.is_student_assigned_to_current_professor(organization_id, student_id)
  );

drop policy if exists health_notes_professor_update_assigned on public.student_health_notes;
create policy health_notes_professor_update_assigned
  on public.student_health_notes for update
  using (private.is_student_assigned_to_current_professor(organization_id, student_id))
  with check (
    updated_by = (select auth.uid())
    and private.is_student_assigned_to_current_professor(organization_id, student_id)
  );
