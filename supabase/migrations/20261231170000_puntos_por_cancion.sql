-- Trasteo · Cada canción subida con cuenta suma 20 puntos en community_points (ranking y perfil).
-- Es la misma vista que ya había, con «+ 20 por canción» en points. Cuenta también las canciones ya subidas.
-- El valor 20 debe coincidir con SONG_POINTS (app/src/features/progress/songInvite.ts).
-- Seguro de ejecutar varias veces. Deshacer: 20261231170000_puntos_por_cancion.rollback.sql
create or replace view public.community_points with (security_invoker = true) as
with s as (
  select so.submitted_by_id as uid, max(so.submitted_by) as author_name, count(distinct so.id) as songs,
         coalesce(sum(v.value), 0::bigint)::integer as vote_sum
    from public.songs so left join public.song_votes v on v.song_id = so.id::text
   where so.submitted_by_id is not null
   group by so.submitted_by_id
), w as (
  select user_id as uid, coalesce(sum(points), 0::bigint)::integer as weekly_points
    from public.weekly_challenge_ranking group by user_id
), rq as (
  select fulfilled_by as uid, sum(30 + 5 * (votes - 1))::integer as request_points
    from public.song_requests_ranked where fulfilled_by is not null group by fulfilled_by
)
select coalesce(us.user_id, s.uid) as user_id,
       coalesce(us.display_name, s.author_name) as display_name,
       coalesce(s.songs, 0::bigint)::integer as songs,
       coalesce(s.vote_sum, 0) as vote_sum,
       greatest(0, coalesce(s.vote_sum, 0) * 10) + coalesce(us.daily_points, 0) + coalesce(w.weekly_points, 0)
         + coalesce(rq.request_points, 0) + 20 * coalesce(s.songs, 0::bigint)::integer as points,
       coalesce(us.daily_points, 0) as daily_points,
       coalesce(us.daily_streak, 0) as daily_streak,
       coalesce(us.best_daily_streak, 0) as best_daily_streak,
       us.founder_number,
       coalesce(w.weekly_points, 0) as weekly_points,
       coalesce(rq.request_points, 0) as request_points
  from public.user_scores us
  full join s on s.uid = us.user_id
  left join w on w.uid = coalesce(us.user_id, s.uid)
  left join rq on rq.uid = coalesce(us.user_id, s.uid);
