-- Trasteo · Tareas libres en Clases (el profesor escribe la tarea con sus palabras).
--
-- La app guarda estas tareas con kind = 'free'. Si la tabla tenía una restricción que solo admitía
-- 'song', 'rhythm' y 'mastil', se sustituye por otra que también admite 'free'. Se puede ejecutar más
-- de una vez y no borra datos.

do $$
declare r record;
begin
  for r in select conname from pg_constraint
           where conrelid = 'public.class_assignments'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%kind%'
  loop
    execute format('alter table public.class_assignments drop constraint %I', r.conname);
  end loop;
  alter table public.class_assignments add constraint class_assignments_kind_check
    check (kind in ('song', 'rhythm', 'mastil', 'free'));
end $$;
