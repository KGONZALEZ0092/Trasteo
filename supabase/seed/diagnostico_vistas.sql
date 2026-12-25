-- Trasteo · SOLO LECTURA. No cambia nada.
-- Muestra cómo están definidas las 4 vistas que marca el Security Advisor ("Security Definer View")
-- y las políticas de las tablas que usan, para poder corregirlas sin romper los rankings.
select 'VISTA' as tipo, c.relname as nombre, coalesce(array_to_string(c.reloptions, ','), '') as opciones,
       pg_get_viewdef(c.oid, true) as definicion
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname in ('song_scores', 'weekly_challenge_ranking', 'community_points', 'song_requests_ranked')
union all
select 'POLITICA', tablename || ' · ' || policyname, cmd || ' ' || array_to_string(roles, ','), coalesce(qual, '') || ' | ' || coalesce(with_check, '')
from pg_policies
where schemaname = 'public' and tablename in ('song_votes', 'song_requests', 'song_request_votes', 'profiles', 'user_scores', 'weekly_challenge_entries', 'weekly_challenges', 'songs')
order by 1 desc, 2;
