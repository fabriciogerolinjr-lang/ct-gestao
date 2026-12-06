-- Keep assignment access aligned with the student's current modality.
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
    join public.students s
      on s.id = a.student_id
     and s.organization_id = a.organization_id
    where a.organization_id = p_organization_id
      and a.student_id = p_student_id
      and ps.professor_user_id = (select auth.uid())
      and ps.active = true
      and ps.modality = a.modality
      and s.modality in (a.modality, 'ambos')
      and (p_modality is null or a.modality = p_modality)
      and private.has_org_role(p_organization_id, array['professor'])
  );
$$;

-- Legacy single-professor assignments remain valid only for a compatible modality.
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
        and (ps.modality is null or students.modality in (ps.modality, 'ambos'))
    ))
  );

-- A professor may create/update an assessment only under their own professor profile.
drop policy if exists student_assessments_insert_authorized on public.student_assessments;
create policy student_assessments_insert_authorized
  on public.student_assessments for insert
  with check (
    created_by = auth.uid() and updated_by = auth.uid()
    and (
      private.has_org_role(organization_id, array['owner','admin'])
      or (
        private.is_student_assigned_to_current_professor(organization_id, student_id)
        and exists (
          select 1 from public.professor_settings ps
          where ps.id = student_assessments.professor_id
            and ps.organization_id = student_assessments.organization_id
            and ps.professor_user_id = auth.uid()
            and ps.active = true
        )
      )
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
      or (
        private.is_student_assigned_to_current_professor(organization_id, student_id)
        and exists (
          select 1 from public.professor_settings ps
          where ps.id = student_assessments.professor_id
            and ps.organization_id = student_assessments.organization_id
            and ps.professor_user_id = auth.uid()
            and ps.active = true
        )
      )
    )
  );
