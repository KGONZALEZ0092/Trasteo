-- Simulación mínima de Supabase para probar migraciones en un PostgreSQL local (NO ejecutar en Supabase).
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;
create schema auth;
create table auth.users (id uuid primary key, email text);
-- Igual que Supabase: auth.uid() sale del «sub» del JWT de la petición.
create function auth.uid() returns uuid language sql stable as
$$ select nullif(current_setting('request.jwt.claims', true)::json ->> 'sub', '')::uuid $$;
grant usage on schema auth, public to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated;
-- Supabase concede por defecto todo a anon/authenticated en tablas nuevas de public: se reproduce para comprobar que la migración lo retira.
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
