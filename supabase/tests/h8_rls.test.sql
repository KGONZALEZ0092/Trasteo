-- Pruebas de la migración H8 (ejecutar sobre supabase_shim.sql + la migración, en un PostgreSQL de pruebas).
-- Cada bloque termina con ROLLBACK o comprueba con ASSERT; cualquier fallo detiene el script (ON_ERROR_STOP).
\set ON_ERROR_STOP 1
\set ana  '''11111111-1111-1111-1111-111111111111'''
\set beto '''22222222-2222-2222-2222-222222222222'''
insert into auth.users values (:ana, 'ana@example.test'), (:beto, 'beto@example.test');

create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  if uid is null then perform set_config('role', 'anon', true); perform set_config('request.jwt.claims', '', true);
  else perform set_config('role', 'authenticated', true); perform set_config('request.jwt.claims', json_build_object('sub', uid)::text, true); end if;
end $$;

\echo '1. Ana guarda notas y setlists con el formato exacto de la app (upsert)'
begin;
select pg_temp.as_user(:ana);
insert into user_song_notes (user_id, song_id, content, updated_at) values (:ana, '12', 'Rasgueo abajo-arriba', now())
  on conflict (user_id, song_id) do update set content = excluded.content, updated_at = excluded.updated_at;
insert into user_song_notes (user_id, song_id, content) values (:ana, '12', 'Nota cambiada')
  on conflict (user_id, song_id) do update set content = excluded.content;
insert into user_setlists (id, user_id, name, song_ids, updated_at) values ('sl-1734600000000', :ana, 'Bolo sábado', '[12, "demo-1", 7]', now())
  on conflict (id) do update set name = excluded.name, song_ids = excluded.song_ids;
insert into user_setlists (id, user_id, name, song_ids, song_meta) values ('sl-1734600000000', :ana, 'Bolo sábado', '[12, 7]', '{"12": {"transpose": -2}}')
  on conflict (id) do update set song_ids = excluded.song_ids, song_meta = excluded.song_meta;
do $$ begin
  assert (select content from user_song_notes where song_id = '12') = 'Nota cambiada', 'la nota no se actualizó';
  assert (select song_ids from user_setlists) = '[12, 7]'::jsonb, 'song_ids incorrecto';
  assert (select song_meta -> '12' ->> 'transpose' from user_setlists) = '-2', 'song_meta incorrecto';
end $$;
commit;

\echo '2. Beto no ve nada de Ana'
begin; select pg_temp.as_user(:beto);
do $$ begin
  assert (select count(*) from user_song_notes) = 0, 'Beto ve notas ajenas';
  assert (select count(*) from user_setlists) = 0, 'Beto ve setlists ajenas';
end $$;
rollback;

\echo '3. Beto no puede modificar ni borrar lo de Ana (las filas siguen intactas)'
begin; select pg_temp.as_user(:beto);
update user_setlists set name = 'pirateada' where id = 'sl-1734600000000';
delete from user_setlists where id = 'sl-1734600000000';
delete from user_song_notes where user_id = :ana;
select pg_temp.as_user(:ana);
do $$ begin
  assert (select name from user_setlists where id = 'sl-1734600000000') = 'Bolo sábado', 'Beto modificó o borró la setlist de Ana';
  assert (select count(*) from user_song_notes) = 1, 'Beto borró notas de Ana';
end $$;
rollback;

\echo '4. Beto no puede crear filas a nombre de Ana'
begin; select pg_temp.as_user(:beto);
do $$ begin
  begin insert into user_song_notes (user_id, song_id, content) values ('11111111-1111-1111-1111-111111111111', '9', 'x');
        raise exception 'FALLO: insertó una nota a nombre de otro';
  exception when insufficient_privilege then null; end;
end $$;
rollback;

\echo '5. Beto no puede apropiarse de la setlist de Ana reutilizando su id (upsert con el mismo id)'
begin; select pg_temp.as_user(:beto);
do $$ begin
  begin insert into user_setlists (id, user_id, name) values ('sl-1734600000000', '22222222-2222-2222-2222-222222222222', 'mía')
          on conflict (id) do update set name = excluded.name, user_id = excluded.user_id;
        raise exception 'FALLO: sobrescribió la setlist de otro';
  exception when insufficient_privilege then null; end;
end $$;
rollback;

\echo '6. Ana no puede regalar su setlist a Beto (cambiar user_id)'
begin; select pg_temp.as_user(:ana);
do $$ begin
  begin update user_setlists set user_id = '22222222-2222-2222-2222-222222222222';
        raise exception 'FALLO: cambió el propietario';
  exception when insufficient_privilege then null; end;
end $$;
rollback;

\echo '7. Un visitante sin sesión no tiene ningún permiso'
begin; select pg_temp.as_user(null);
do $$ begin
  begin perform 1 from user_song_notes; raise exception 'FALLO: anon puede leer notas'; exception when insufficient_privilege then null; end;
  begin perform 1 from user_setlists;  raise exception 'FALLO: anon puede leer setlists'; exception when insufficient_privilege then null; end;
end $$;
rollback;

\echo '8. Validaciones de formato'
begin; select pg_temp.as_user(:ana);
do $$ begin
  begin insert into user_setlists (id, user_id, name, song_ids) values ('sl-x', '11111111-1111-1111-1111-111111111111', 'x', '{"no":"array"}');
        raise exception 'FALLO: aceptó song_ids que no es un array';
  exception when check_violation then null; end;
  begin insert into user_setlists (id, user_id, name) values ('sl-y', '11111111-1111-1111-1111-111111111111', '');
        raise exception 'FALLO: aceptó un nombre vacío';
  exception when check_violation then null; end;
end $$;
rollback;

\echo '9. Ana borra su nota y su setlist (como deleteSetlistFromCloud / syncNoteToCloud)'
begin; select pg_temp.as_user(:ana);
delete from user_song_notes where user_id = :ana and song_id = '12';
delete from user_setlists where user_id = :ana and id = 'sl-1734600000000';
do $$ begin assert (select count(*) from user_setlists) + (select count(*) from user_song_notes) = 0, 'no se borró'; end $$;
rollback;

\echo '10. Al eliminar la cuenta, se borran sus datos en cascada'
begin;
delete from auth.users where id = :ana;
do $$ begin assert (select count(*) from user_setlists) + (select count(*) from user_song_notes) = 0, 'quedaron datos huérfanos'; end $$;
rollback;

\echo 'TODAS LAS PRUEBAS H8 SUPERADAS'
