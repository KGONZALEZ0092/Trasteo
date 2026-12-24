-- Trasteo · Administración y moderación.
--
-- Crea el papel de administrador y lo que necesita el «Panel de administración» de la app:
--   · public.app_admins: quién es administrador. Solo se da de alta desde el SQL Editor (nunca desde la app).
--   · public.is_app_admin(): ¿la sesión actual es de un administrador?
--   · Los administradores pueden LEER las denuncias (song_reports) y las canciones ocultas.
--   · Ocultar o mostrar una canción y cerrar una denuncia se hace con funciones del servidor que comprueban
--     que quien llama es administrador (la app no puede tocar otras columnas ni otras filas).
--   · public.moderation_log: registro de cada acción (qué, quién y cuándo), por si hay que demostrarlo.
-- Es aditivo e idempotente: no cambia ni borra datos existentes; se puede ejecutar dos veces.
--
-- Para hacerte administrador (después de ejecutar este archivo), cambia el correo y ejecuta:
--   insert into public.app_admins (user_id) select id from auth.users where email = 'TU_CORREO' on conflict do nothing;

begin;

create table if not exists public.app_admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.app_admins enable row level security;
drop policy if exists app_admins_self_read on public.app_admins;
create policy app_admins_self_read on public.app_admins for select to authenticated using (user_id = auth.uid());
revoke insert, update, delete on public.app_admins from anon, authenticated;

create or replace function public.is_app_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.app_admins where user_id = auth.uid());
$$;
revoke all on function public.is_app_admin() from public, anon;
grant execute on function public.is_app_admin() to authenticated;

-- Estado de cada denuncia.
alter table public.song_reports add column if not exists resolved_at timestamptz;
alter table public.song_reports add column if not exists resolution  text;
alter table public.song_reports add column if not exists resolved_by uuid;

-- Lectura para administradores (se suma a las políticas que ya existan).
drop policy if exists song_reports_admin_read on public.song_reports;
create policy song_reports_admin_read on public.song_reports for select to authenticated using (public.is_app_admin());
drop policy if exists songs_admin_read on public.songs;
create policy songs_admin_read on public.songs for select to authenticated using (public.is_app_admin());

create table if not exists public.moderation_log (
  id         bigserial primary key,
  at         timestamptz not null default now(),
  admin_id   uuid not null,
  action     text not null,
  song_id    text,
  report_id  text,
  note       text
);
alter table public.moderation_log enable row level security;
drop policy if exists moderation_log_admin_read on public.moderation_log;
create policy moderation_log_admin_read on public.moderation_log for select to authenticated using (public.is_app_admin());
revoke insert, update, delete on public.moderation_log from anon, authenticated;

-- Ocultar (true) o volver a mostrar (false) una canción.
create or replace function public.admin_set_song_hidden(p_song_id text, p_hidden boolean, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_app_admin() then raise exception 'Solo administradores' using errcode = '42501'; end if;
  update public.songs set hidden = p_hidden where id::text = p_song_id;
  if not found then raise exception 'Canción no encontrada'; end if;
  insert into public.moderation_log (admin_id, action, song_id, note) values (auth.uid(), case when p_hidden then 'ocultar' else 'mostrar' end, p_song_id, p_note);
end $$;

-- Cerrar una denuncia: 'ocultada' (se retiró la canción) o 'descartada'.
create or replace function public.admin_resolve_report(p_report_id text, p_resolution text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_app_admin() then raise exception 'Solo administradores' using errcode = '42501'; end if;
  if p_resolution not in ('ocultada', 'descartada') then raise exception 'Resolución no válida'; end if;
  update public.song_reports set resolved_at = now(), resolution = p_resolution, resolved_by = auth.uid() where id::text = p_report_id;
  if not found then raise exception 'Denuncia no encontrada'; end if;
  insert into public.moderation_log (admin_id, action, report_id, note) values (auth.uid(), 'denuncia ' || p_resolution, p_report_id, null);
end $$;

revoke all on function public.admin_set_song_hidden(text, boolean, text) from public, anon;
revoke all on function public.admin_resolve_report(text, text) from public, anon;
grant execute on function public.admin_set_song_hidden(text, boolean, text) to authenticated;
grant execute on function public.admin_resolve_report(text, text) to authenticated;

commit;
