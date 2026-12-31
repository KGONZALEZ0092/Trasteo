-- Trasteo · Subir canciones y versiones SIN cuenta (autor «Anónimo»).
--
-- · Las canciones nuevas ya se podían subir sin cuenta (política songs_public_insert). Este archivo la ajusta para
--   que nadie pueda firmar una canción en nombre de otro usuario: submitted_by_id solo puede ser vacío (invitado)
--   o el propio usuario.
-- · Las VERSIONES de una canción existente (song_versions) no tenían permisos para invitados: ni para leerlas ni
--   para publicarlas. Se añaden, con la misma regla de autor.
-- No borra ni cambia datos. Seguro de ejecutar varias veces. Al final, deshacer.
begin;

-- Canciones: invitado = sin autor; usuario = él mismo.
drop policy if exists songs_public_insert on public.songs;
create policy songs_public_insert on public.songs for insert to anon, authenticated
  with check (submitted_by_id is null or submitted_by_id = auth.uid());

-- Versiones públicas.
alter table public.song_versions enable row level security;
grant select, insert on public.song_versions to anon, authenticated;
do $$
declare seq text := pg_get_serial_sequence('public.song_versions', 'id');
begin
  if seq is not null then execute format('grant usage on sequence %s to anon, authenticated', seq); end if;
end $$;
drop policy if exists song_versions_public_read on public.song_versions;
create policy song_versions_public_read on public.song_versions for select to anon, authenticated using (true);
drop policy if exists song_versions_public_insert on public.song_versions;
create policy song_versions_public_insert on public.song_versions for insert to anon, authenticated
  with check (submitted_by_id is null or submitted_by_id = auth.uid());

commit;

-- ── DESHACER (solo si hiciera falta) ──
-- begin;
-- drop policy if exists song_versions_public_insert on public.song_versions;
-- drop policy if exists song_versions_public_read on public.song_versions;
-- revoke insert on public.song_versions from anon;
-- drop policy if exists songs_public_insert on public.songs;
-- create policy songs_public_insert on public.songs for insert to anon, authenticated with check (true);
-- commit;
