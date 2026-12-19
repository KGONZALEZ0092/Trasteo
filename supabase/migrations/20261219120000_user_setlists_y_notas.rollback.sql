-- Deshace H8. ⚠️ Borra las setlists y notas guardadas en la nube (las copias locales de cada dispositivo no se tocan).
begin;
drop table if exists public.user_setlists;
drop table if exists public.user_song_notes;
commit;
