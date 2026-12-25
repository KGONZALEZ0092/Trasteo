-- Deshace 20261225120000_estadisticas_uso.sql (borra los contadores).
begin;
drop function if exists public.track_usage(jsonb);
drop table if exists public.usage_daily;
commit;
