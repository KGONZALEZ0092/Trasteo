-- Trasteo · Canciones «revisadas».
-- La etiqueta «sin revisar» sale en canciones aportadas que aún no tienen votos positivos. Con esta columna:
--   · las canciones oficiales (cargadas desde SQL, sin autor de la app: submitted_by_id vacío) cuentan como revisadas;
--   · el administrador puede marcar cualquier canción como revisada (o quitarle la marca) desde la app.
-- Seguro de ejecutar varias veces.
begin;
alter table public.songs add column if not exists reviewed boolean not null default false;
update public.songs set reviewed = true where submitted_by_id is null and reviewed = false;

create or replace function public.admin_set_song_reviewed(p_song_id text, p_reviewed boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_app_admin() then raise exception 'Solo administradores' using errcode = '42501'; end if;
  update public.songs set reviewed = p_reviewed where id::text = p_song_id;
  if not found then raise exception 'Canción no encontrada'; end if;
  insert into public.moderation_log (admin_id, action, song_id, note) values (auth.uid(), case when p_reviewed then 'revisada' else 'sin revisar' end, p_song_id, null);
end $$;
revoke all on function public.admin_set_song_reviewed(text, boolean) from public, anon;
grant execute on function public.admin_set_song_reviewed(text, boolean) to authenticated;
commit;
