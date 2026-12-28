-- Trasteo · Arreglo: los visitantes sin sesión no podían LEER los comentarios
-- («permission denied for function is_app_admin»): la regla de lectura llamaba a is_app_admin(), que en este
-- proyecto no se puede ejecutar sin sesión. Se separa en dos reglas: sin sesión solo los visibles; con sesión,
-- los visibles y, si eres administrador, también los ocultos. No toca datos. Seguro de ejecutar varias veces.
begin;
drop policy if exists song_comments_read on public.song_comments;
drop policy if exists song_comments_read_anon on public.song_comments;
drop policy if exists song_comments_read_auth on public.song_comments;
create policy song_comments_read_anon on public.song_comments for select to anon
  using (hidden = false);
create policy song_comments_read_auth on public.song_comments for select to authenticated
  using (hidden = false or public.is_app_admin());
commit;
