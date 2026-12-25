-- Trasteo · Corrige los 4 errores «Security Definer View» del Security Advisor sin cambiar lo que ve la app,
-- y hace que las canciones OCULTAS dejen de poder leerse desde la API (antes solo las filtraba la app).
--
-- · song_scores, song_requests_ranked y community_points pasan a «security_invoker»: respetan las reglas (RLS) de
--   quien consulta. Todas las tablas que leen ya son de lectura pública, así que los datos no cambian.
-- · weekly_challenge_ranking lee el progreso semanal de cada usuario (privado). Su cálculo se mueve a un esquema
--   interno («private», que la API no expone) y la vista pública solo muestra el resultado agregado, como hasta ahora.
-- Seguro de ejecutar varias veces. Deshacer: 20261228120000_vistas_seguras.rollback.sql
begin;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

create or replace view private.weekly_challenge_ranking_src as
 select p.week, p.user_id,
    coalesce(us.display_name, 'Músico'::text) as display_name,
    us.founder_number,
    count(*)::integer as tasks,
    (count(*) * 50 + case when count(*) >= 3 then 100 else 0 end)::integer as points,
    max(p.done_at) as last_done
   from public.weekly_challenge_progress p
     left join public.user_scores us on us.user_id = p.user_id
  group by p.week, p.user_id, us.display_name, us.founder_number;
revoke all on private.weekly_challenge_ranking_src from public;
grant select on private.weekly_challenge_ranking_src to anon, authenticated;

create or replace view public.weekly_challenge_ranking with (security_invoker = true) as
 select week, user_id, display_name, founder_number, tasks, points, last_done from private.weekly_challenge_ranking_src;

alter view public.song_scores set (security_invoker = true);
alter view public.song_requests_ranked set (security_invoker = true);
alter view public.community_points set (security_invoker = true);
grant select on public.song_scores, public.song_requests_ranked, public.community_points, public.weekly_challenge_ranking to anon, authenticated;
-- Lo que leen las vistas (todo ello ya es de lectura pública por sus reglas RLS):
grant select on public.songs, public.song_votes, public.song_requests, public.song_request_votes, public.user_scores to anon, authenticated;

-- Canciones ocultas: solo las ve el administrador (regla songs_admin_read, ya existente).
drop policy if exists songs_public_read on public.songs;
create policy songs_public_read on public.songs for select to anon, authenticated using (hidden is not true);

commit;
