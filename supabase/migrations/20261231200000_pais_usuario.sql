-- Trasteo · País del usuario (opcional) para los rankings por país.
--
-- Añade la columna country (código ISO de 2 letras, p. ej. 'ES', 'AR') a user_scores. Se puede leer como el resto
-- del ranking (lectura pública) y cada usuario solo la cambia en su propia fila (las políticas de user_scores no
-- cambian). Nada se borra; las filas existentes quedan sin país.
begin;
alter table public.user_scores add column if not exists country text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'user_scores_country_iso2') then
    alter table public.user_scores add constraint user_scores_country_iso2 check (country is null or country ~ '^[A-Z]{2}$');
  end if;
end $$;
create index if not exists user_scores_country_idx on public.user_scores (country);
commit;

-- Para deshacer:
-- begin;
-- drop index if exists public.user_scores_country_idx;
-- alter table public.user_scores drop constraint if exists user_scores_country_iso2;
-- alter table public.user_scores drop column if exists country;
-- commit;
