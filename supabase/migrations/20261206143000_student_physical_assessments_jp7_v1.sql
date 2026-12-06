-- Complete physical assessment foundation with Jackson & Pollock 7-site protocol.
create table if not exists public.student_assessments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  student_id uuid not null,
  professor_id uuid not null,
  assessment_date date not null default current_date,
  assessment_type text not null default 'initial' check (assessment_type in ('initial','reassessment','specific')),
  age_years smallint,
  equation_sex text check (equation_sex in ('male','female')),
  weight_kg numeric(6,2), height_cm numeric(6,2), bmi numeric(6,2),
  circumferences jsonb not null default '{}'::jsonb,
  jackson_pollock_7 jsonb not null default '{}'::jsonb,
  sum_of_skinfolds_mm numeric(7,2), body_density numeric(9,6),
  body_fat_percent numeric(6,2), fat_mass_kg numeric(7,2), fat_free_mass_kg numeric(7,2),
  body_composition_method text not null default 'jackson_pollock_7',
  other_body_composition jsonb not null default '{}'::jsonb,
  physical_tests jsonb not null default '[]'::jsonb,
  postural_functional_notes text, strengths_notes text, difficulties_notes text,
  recommendations text, next_goals text, next_assessment_date date, general_notes text,
  status text not null default 'draft' check (status in ('draft','completed')),
  calculation_version text not null default 'JP7-Siri-1',
  created_by uuid not null references auth.users(id),
  updated_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  constraint student_assessments_student_org_fk foreign key (organization_id, student_id) references public.students(organization_id,id) on delete cascade,
  constraint student_assessments_professor_org_fk foreign key (organization_id, professor_id) references public.professor_settings(organization_id,id),
  constraint student_assessments_json_objects check (
    jsonb_typeof(circumferences) = 'object' and jsonb_typeof(jackson_pollock_7) = 'object'
    and jsonb_typeof(other_body_composition) = 'object' and jsonb_typeof(physical_tests) = 'array'
  )
);
create index if not exists student_assessments_student_date_idx on public.student_assessments (organization_id, student_id, assessment_date desc);
create index if not exists student_assessments_professor_date_idx on public.student_assessments (organization_id, professor_id, assessment_date desc);
alter table public.student_assessments enable row level security;
drop policy if exists student_assessments_select_authorized on public.student_assessments;
create policy student_assessments_select_authorized on public.student_assessments for select to authenticated using (
  private.has_org_role(organization_id, array['owner','admin'])
  or exists (select 1 from public.students s join public.professor_settings ps on ps.id=s.assigned_professor_id and ps.organization_id=s.organization_id
    where s.id=student_assessments.student_id and s.organization_id=student_assessments.organization_id
    and ps.id=student_assessments.professor_id and ps.professor_user_id=auth.uid())
);
drop policy if exists student_assessments_insert_authorized on public.student_assessments;
create policy student_assessments_insert_authorized on public.student_assessments for insert to authenticated with check (
  created_by=auth.uid() and updated_by=auth.uid() and (
    private.has_org_role(organization_id,array['owner','admin'])
    or exists (select 1 from public.students s join public.professor_settings ps on ps.id=s.assigned_professor_id and ps.organization_id=s.organization_id
      where s.id=student_assessments.student_id and s.organization_id=student_assessments.organization_id
      and ps.id=student_assessments.professor_id and ps.professor_user_id=auth.uid())
  )
);
drop policy if exists student_assessments_update_authorized on public.student_assessments;
create policy student_assessments_update_authorized on public.student_assessments for update to authenticated using (
  private.has_org_role(organization_id,array['owner','admin'])
  or exists (select 1 from public.students s join public.professor_settings ps on ps.id=s.assigned_professor_id and ps.organization_id=s.organization_id
    where s.id=student_assessments.student_id and s.organization_id=student_assessments.organization_id
    and ps.id=student_assessments.professor_id and ps.professor_user_id=auth.uid())
) with check (
  updated_by=auth.uid() and (
    private.has_org_role(organization_id,array['owner','admin'])
    or exists (select 1 from public.students s join public.professor_settings ps on ps.id=s.assigned_professor_id and ps.organization_id=s.organization_id
      where s.id=student_assessments.student_id and s.organization_id=student_assessments.organization_id
      and ps.id=student_assessments.professor_id and ps.professor_user_id=auth.uid())
  )
);
grant select,insert,update on public.student_assessments to authenticated;
