-- Trasteo · Crear clases durante el lanzamiento gratuito.
--
-- Problema: al pulsar «Crear» en Perfil › Clases, Supabase rechazaba el alta. La política de la tabla
-- `classes` solo dejaba crear clases a cuentas PRO (o faltaba el permiso para usuarios registrados), y ahora
-- todo es gratis.
--
-- Qué hace (se puede ejecutar más de una vez, no borra datos):
--   · Da a los usuarios registrados permiso de lectura/alta/cambio/borrado sobre sus propias clases
--     (las políticas RLS siguen decidiendo qué filas).
--   · Añade una política para que cualquier usuario registrado cree una clase SOLO a su nombre
--     (teacher_id = su propio id). Nadie puede crear clases en nombre de otro.
--   · Deja que el profesor vea, renombre y borre sus propias clases.
-- No toca los alumnos (class_members) ni la función join_class.

begin;

alter table public.classes enable row level security;
grant select, insert, update, delete on public.classes to authenticated;

drop policy if exists "classes_insert_own_free" on public.classes;
create policy "classes_insert_own_free" on public.classes
  for insert to authenticated
  with check (teacher_id = auth.uid());

drop policy if exists "classes_select_own_teacher" on public.classes;
create policy "classes_select_own_teacher" on public.classes
  for select to authenticated
  using (teacher_id = auth.uid());

drop policy if exists "classes_update_own_teacher" on public.classes;
create policy "classes_update_own_teacher" on public.classes
  for update to authenticated
  using (teacher_id = auth.uid()) with check (teacher_id = auth.uid());

drop policy if exists "classes_delete_own_teacher" on public.classes;
create policy "classes_delete_own_teacher" on public.classes
  for delete to authenticated
  using (teacher_id = auth.uid());

commit;

-- Comprobación (solo lectura): lista las políticas y disparadores de la tabla de clases.
select 'POLITICA' as tipo, policyname as nombre, permissive, cmd, roles::text, qual, with_check
  from pg_policies where schemaname = 'public' and tablename = 'classes'
union all
select 'DISPARADOR', tgname, null, null, null, pg_get_triggerdef(t.oid), null
  from pg_trigger t join pg_class c on c.oid = t.tgrelid
  where c.relname = 'classes' and not t.tgisinternal;
