-- Trasteo · El administrador puede ELIMINAR canciones (además de ocultarlas).
-- No se pierde nada: la canción completa se guarda en una papelera (songs_trash) y se puede restaurar.
-- Solo administradores (is_app_admin). Seguro de ejecutar varias veces.
begin;

create table if not exists public.songs_trash (
  song_id    text primary key,
  data       jsonb not null,              -- la fila completa tal como estaba
  deps       jsonb not null default '[]', -- filas de otras tablas que apuntaban a la canción (votos, favoritos…)
  deleted_by uuid references auth.users (id) on delete set null,
  deleted_at timestamptz not null default now(),
  note       text
);
alter table public.songs_trash add column if not exists deps jsonb not null default '[]';
alter table public.songs_trash enable row level security;
revoke all on public.songs_trash from anon, authenticated;
grant select on public.songs_trash to authenticated;
drop policy if exists songs_trash_admin_read on public.songs_trash;
create policy songs_trash_admin_read on public.songs_trash for select to authenticated using (public.is_app_admin());

-- Eliminar: guarda la canción y todo lo que apunta a ella (claves foráneas) en la papelera, y lo borra.
create or replace function public.admin_delete_song(p_song_id text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare r jsonb; deps jsonb := '[]'; fk record; rows jsonb;
begin
  if not public.is_app_admin() then raise exception 'Solo administradores' using errcode = '42501'; end if;
  select to_jsonb(s) into r from public.songs s where s.id::text = p_song_id;
  if r is null then raise exception 'Canción no encontrada'; end if;
  for fk in
    select c.conrelid::regclass::text as tbl, a.attname as col
    from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f' and c.confrelid = 'public.songs'::regclass and array_length(c.conkey, 1) = 1
  loop
    execute format('select coalesce(jsonb_agg(to_jsonb(t)), ''[]'') from %s t where t.%I::text = $1', fk.tbl, fk.col) into rows using p_song_id;
    if jsonb_array_length(rows) > 0 then
      deps := deps || jsonb_build_array(jsonb_build_object('table', fk.tbl, 'rows', rows));
      execute format('delete from %s where %I::text = $1', fk.tbl, fk.col) using p_song_id;
    end if;
  end loop;
  insert into public.songs_trash (song_id, data, deps, deleted_by, note) values (p_song_id, r, deps, auth.uid(), p_note)
    on conflict (song_id) do update set data = excluded.data, deps = excluded.deps, deleted_by = excluded.deleted_by, deleted_at = now(), note = excluded.note;
  delete from public.songs where id::text = p_song_id;
  insert into public.moderation_log (admin_id, action, song_id, note) values (auth.uid(), 'eliminar', p_song_id, p_note);
end $$;

-- Restaurar desde la papelera: la canción (mismo id) y lo que colgaba de ella.
create or replace function public.admin_restore_song(p_song_id text)
returns void language plpgsql security definer set search_path = public as $$
declare t record; d jsonb;
begin
  if not public.is_app_admin() then raise exception 'Solo administradores' using errcode = '42501'; end if;
  select data, deps into t from public.songs_trash where song_id = p_song_id;
  if t.data is null then raise exception 'No está en la papelera'; end if;
  insert into public.songs select * from jsonb_populate_record(null::public.songs, t.data);
  for d in select * from jsonb_array_elements(t.deps) loop
    execute format('insert into %s select * from jsonb_populate_recordset(null::%s, $1) on conflict do nothing', d->>'table', d->>'table') using d->'rows';
  end loop;
  delete from public.songs_trash where song_id = p_song_id;
  insert into public.moderation_log (admin_id, action, song_id, note) values (auth.uid(), 'restaurar', p_song_id, null);
end $$;

revoke all on function public.admin_delete_song(text, text) from public, anon;
revoke all on function public.admin_restore_song(text) from public, anon;
grant execute on function public.admin_delete_song(text, text) to authenticated;
grant execute on function public.admin_restore_song(text) to authenticated;
commit;
