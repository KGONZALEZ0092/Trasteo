-- Deshace 20261228120000_vistas_seguras.sql (vuelve al estado anterior, con los avisos del Security Advisor).
begin;
drop policy if exists songs_public_read on public.songs;
create policy songs_public_read on public.songs for select to anon, authenticated using (true);
alter view public.song_scores set (security_invoker = false);
alter view public.song_requests_ranked set (security_invoker = false);
create or replace view public.weekly_challenge_ranking with (security_invoker = false) as
 select p.week, p.user_id, coalesce(us.display_name, 'Músico'::text) as display_name, us.founder_number,
    count(*)::integer as tasks, (count(*) * 50 + case when count(*) >= 3 then 100 else 0 end)::integer as points, max(p.done_at) as last_done
   from public.weekly_challenge_progress p left join public.user_scores us on us.user_id = p.user_id
  group by p.week, p.user_id, us.display_name, us.founder_number;
alter view public.community_points set (security_invoker = false);
drop view if exists private.weekly_challenge_ranking_src;
commit;
