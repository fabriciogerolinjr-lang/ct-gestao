-- Professors can read their assigned students but must not edit core student records.
drop policy if exists students_professor_update_assigned on public.students;
