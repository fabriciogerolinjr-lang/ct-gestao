alter table public.students
  add column if not exists modality text;

alter table public.students
  add constraint students_modality_check
  check (modality is null or modality in ('pilates', 'musculacao', 'ambos'));

comment on column public.students.modality is
  'Modalidade contratada pelo aluno: pilates, musculacao ou ambos.';
