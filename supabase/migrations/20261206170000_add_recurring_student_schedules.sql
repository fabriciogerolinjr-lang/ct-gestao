create table public.recurring_student_schedules (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  student_id uuid not null,
  weekday smallint not null check (weekday between 1 and 5),
  starts_at time not null,
  created_by uuid references public.profiles(user_id) on delete set null,
  created_at timestamptz not null default now(),
  constraint recurring_student_schedules_student_fk
    foreign key (organization_id, student_id)
    references public.students(organization_id, id) on delete cascade,
  constraint recurring_student_schedules_unique
    unique (organization_id, student_id, weekday, starts_at)
);
create index recurring_student_schedules_org_day_time_idx
  on public.recurring_student_schedules (organization_id, weekday, starts_at);
alter table public.recurring_student_schedules enable row level security;
create policy recurring_student_schedules_admin_all
  on public.recurring_student_schedules
  for all to authenticated
  using (private.is_org_admin(organization_id))
  with check (private.is_org_admin(organization_id));
grant select, insert, update, delete on public.recurring_student_schedules to authenticated;
comment on table public.recurring_student_schedules is 'Horários semanais recorrentes dos alunos por dia da semana.';