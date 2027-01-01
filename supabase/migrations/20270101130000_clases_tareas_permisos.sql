-- Trasteo · Permisos completos de Clases (tareas, alumnos y tareas hechas).
--
-- Problema: tras poder crear clases, «Enviar a la clase» daba «No se pudo crear la tarea»: las reglas de
-- `class_assignments` no dejaban al profesor añadir tareas. Este script deja las reglas de todo el sistema
-- de clases coherentes. Se puede ejecutar más de una vez y no borra datos.
--
--   · Profesor de la clase: crea, ve y borra las tareas de SUS clases; ve a sus alumnos y quién hizo cada tarea.
--   · Alumno: ve las clases a las que se unió y sus tareas; marca y desmarca SOLO sus propias tareas hechas;
--     puede salir de una clase.
--   · Nadie ve ni toca clases ajenas.
-- Las comprobaciones usan dos funciones internas (security definer) para no entrar en bucle entre tablas.

begin;

create or replace function public.trasteo_is_class_teacher(p_class uuid) returns boolean
  language sql stable security definer set search_path = public as
  $$ select exists (select 1 from public.classes c where c.id = p_class and c.teacher_id = auth.uid()) $$;
create or replace function public.trasteo_is_class_member(p_class uuid) returns boolean
  language sql stable security definer set search_path = public as
  $$ select exists (select 1 from public.class_members m where m.class_id = p_class and m.user_id = auth.uid()) $$;
revoke all on function public.trasteo_is_class_teacher(uuid) from public;
revoke all on function public.trasteo_is_class_member(uuid) from public;
grant execute on function public.trasteo_is_class_teacher(uuid) to authenticated;
grant execute on function public.trasteo_is_class_member(uuid) to authenticated;

-- Clases: el alumno ve las clases a las que se unió.
drop policy if exists "classes_select_member" on public.classes;
create policy "classes_select_member" on public.classes
  for select to authenticated using (public.trasteo_is_class_member(id));

-- Alumnos
alter table public.class_members enable row level security;
grant select, delete on public.class_members to authenticated;
drop policy if exists "class_members_select_self_or_teacher" on public.class_members;
create policy "class_members_select_self_or_teacher" on public.class_members
  for select to authenticated using (user_id = auth.uid() or public.trasteo_is_class_teacher(class_id));
drop policy if exists "class_members_delete_self_or_teacher" on public.class_members;
create policy "class_members_delete_self_or_teacher" on public.class_members
  for delete to authenticated using (user_id = auth.uid() or public.trasteo_is_class_teacher(class_id));

-- Tareas
alter table public.class_assignments enable row level security;
grant select, insert, update, delete on public.class_assignments to authenticated;
drop policy if exists "class_assignments_select_class" on public.class_assignments;
create policy "class_assignments_select_class" on public.class_assignments
  for select to authenticated using (public.trasteo_is_class_teacher(class_id) or public.trasteo_is_class_member(class_id));
drop policy if exists "class_assignments_insert_teacher" on public.class_assignments;
create policy "class_assignments_insert_teacher" on public.class_assignments
  for insert to authenticated with check (public.trasteo_is_class_teacher(class_id));
drop policy if exists "class_assignments_update_teacher" on public.class_assignments;
create policy "class_assignments_update_teacher" on public.class_assignments
  for update to authenticated using (public.trasteo_is_class_teacher(class_id)) with check (public.trasteo_is_class_teacher(class_id));
drop policy if exists "class_assignments_delete_teacher" on public.class_assignments;
create policy "class_assignments_delete_teacher" on public.class_assignments
  for delete to authenticated using (public.trasteo_is_class_teacher(class_id));

-- Tareas hechas
alter table public.class_assignment_done enable row level security;
grant select, insert, delete on public.class_assignment_done to authenticated;
drop policy if exists "class_done_select_self_or_teacher" on public.class_assignment_done;
create policy "class_done_select_self_or_teacher" on public.class_assignment_done
  for select to authenticated using (
    user_id = auth.uid()
    or exists (select 1 from public.class_assignments a where a.id = assignment_id and public.trasteo_is_class_teacher(a.class_id)));
drop policy if exists "class_done_insert_self_member" on public.class_assignment_done;
create policy "class_done_insert_self_member" on public.class_assignment_done
  for insert to authenticated with check (
    user_id = auth.uid()
    and exists (select 1 from public.class_assignments a where a.id = assignment_id and public.trasteo_is_class_member(a.class_id)));
drop policy if exists "class_done_delete_self" on public.class_assignment_done;
create policy "class_done_delete_self" on public.class_assignment_done
  for delete to authenticated using (user_id = auth.uid());

commit;

-- Comprobación (solo lectura): columnas, restricciones y reglas de las tablas de clases.
select 'COLUMNA' as tipo, table_name as tabla, column_name || ' ' || data_type || case when is_nullable = 'NO' then ' NOT NULL' else '' end as detalle
  from information_schema.columns where table_schema = 'public' and table_name in ('class_assignments', 'class_assignment_done')
union all
select 'RESTRICCION', conrelid::regclass::text, conname || ': ' || pg_get_constraintdef(oid)
  from pg_constraint where conrelid in ('public.class_assignments'::regclass, 'public.class_assignment_done'::regclass)
union all
select 'POLITICA', tablename, policyname || ' (' || cmd || ', ' || permissive || ')'
  from pg_policies where schemaname = 'public' and tablename in ('classes', 'class_members', 'class_assignments', 'class_assignment_done');
