-- Deshace 20261227120000_admin_borrar_canciones.sql (la papelera se borra: restaura antes lo que quieras conservar).
begin;
drop function if exists public.admin_restore_song(text);
drop function if exists public.admin_delete_song(text, text);
drop table if exists public.songs_trash;
commit;
