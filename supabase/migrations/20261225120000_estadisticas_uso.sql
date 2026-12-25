-- Trasteo · Estadísticas de uso anónimas (para el Panel de administración).
--
-- Solo contadores por día: «qué parte de la app se usó y cuántas veces». No se guarda ningún dato personal:
-- ni usuario, ni correo, ni identificador del dispositivo, ni IP. «Visitas» cuenta 1 por dispositivo y día
-- (lo decide el propio dispositivo), así que no permite seguir a nadie de un día a otro.
--   · public.usage_daily: (día, evento, clave) → número de veces. Clave = id de canción, pestaña…
--   · public.track_usage(eventos): suma uno a cada evento. La pueden llamar todos (también sin cuenta),
--     con límites de tamaño y formato. No permite leer nada.
--   · Solo los administradores (public.is_app_admin(), de 20261224120000_admin_moderacion.sql) leen la tabla.
-- Requiere haber ejecutado antes 20261224120000_admin_moderacion.sql. Aditivo e idempotente.

begin;

create table if not exists public.usage_daily (
  day   date   not null,
  event text   not null,
  key   text   not null default '',
  count bigint not null default 0,
  primary key (day, event, key)
);
alter table public.usage_daily enable row level security;
revoke all on public.usage_daily from anon, authenticated;
grant select on public.usage_daily to authenticated;
drop policy if exists usage_daily_admin_read on public.usage_daily;
create policy usage_daily_admin_read on public.usage_daily for select to authenticated using (public.is_app_admin());

-- p_events: [{"e":"song","k":"123"}, {"e":"tool","k":"tuner"}, …] (máximo 50 por llamada).
create or replace function public.track_usage(p_events jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare it jsonb; ev text; k text; n int := 0;
begin
  if jsonb_typeof(p_events) <> 'array' then return; end if;
  for it in select * from jsonb_array_elements(p_events) loop
    n := n + 1; exit when n > 50;
    ev := lower(coalesce(it ->> 'e', ''));
    k := left(coalesce(it ->> 'k', ''), 80);
    continue when ev !~ '^[a-z][a-z0-9_.-]{0,39}$';
    insert into public.usage_daily as u (day, event, key, count) values (current_date, ev, k, 1)
      on conflict (day, event, key) do update set count = u.count + 1;
  end loop;
end $$;
revoke all on function public.track_usage(jsonb) from public;
grant execute on function public.track_usage(jsonb) to anon, authenticated;

commit;
