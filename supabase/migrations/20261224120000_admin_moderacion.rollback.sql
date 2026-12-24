-- Deshace 20261224120000_admin_moderacion.sql (las columnas de song_reports se conservan para no perder datos).
begin;
drop function if exists public.admin_resolve_report(text, text);
drop function if exists public.admin_set_song_hidden(text, boolean, text);
drop policy if exists songs_admin_read on public.songs;
drop policy if exists song_reports_admin_read on public.song_reports;
drop table if exists public.moderation_log;
drop function if exists public.is_app_admin();
drop table if exists public.app_admins;
commit;
