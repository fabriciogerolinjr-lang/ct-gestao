alter table public.student_assessments alter column professor_id drop not null;
alter table public.student_assessments drop constraint if exists student_assessments_professor_org_fk;
alter table public.student_assessments add constraint student_assessments_professor_org_fk foreign key (organization_id, professor_id) references public.professor_settings(organization_id,id);
