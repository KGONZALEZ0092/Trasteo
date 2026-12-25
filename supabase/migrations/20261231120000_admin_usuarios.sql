-- Trasteo · Pestaña «Usuarios» del Panel de administración.
-- Función de solo lectura que resume las cuentas registradas: totales, altas recientes y los últimos registros.
-- Solo la puede usar un administrador (is_app_admin). El correo se devuelve enmascarado (a***@gmail.com).
-- No cambia ningún dato. Seguro de ejecutar varias veces.
begin;
create or replace function public.admin_user_stats(p_limit int default 50)
returns json language plpgsql stable security definer set search_path = public, auth as $$
declare r json;
begin
  if not public.is_app_admin() then raise exception 'Solo administradores' using errcode = '42501'; end if;
  select json_build_object(
    'total',     (select count(*) from auth.users where deleted_at is null),
    'confirmed', (select count(*) from auth.users where deleted_at is null and email_confirmed_at is not null),
    'today',     (select count(*) from auth.users where deleted_at is null and created_at >= date_trunc('day', now())),
    'week',      (select count(*) from auth.users where deleted_at is null and created_at >= now() - interval '7 days'),
    'month',     (select count(*) from auth.users where deleted_at is null and created_at >= now() - interval '30 days'),
    'active7',   (select count(*) from auth.users where deleted_at is null and last_sign_in_at >= now() - interval '7 days'),
    'recent', coalesce((select json_agg(x order by x.created_at desc) from (
        select u.created_at, u.last_sign_in_at,
               u.email_confirmed_at is not null as confirmed,
               coalesce(u.raw_app_meta_data->>'provider', 'email') as provider,
               coalesce(nullif(us.display_name, ''), nullif(u.raw_user_meta_data->>'full_name', ''), nullif(u.raw_user_meta_data->>'name', ''), nullif(u.raw_user_meta_data->>'display_name', ''), 'Músico') as name,
               case when u.email is null then null
                    else left(split_part(u.email, '@', 1), 1) || '***@' || split_part(u.email, '@', 2) end as email
          from auth.users u
          left join public.user_scores us on us.user_id = u.id
         where u.deleted_at is null
         order by u.created_at desc
         limit greatest(1, least(coalesce(p_limit, 50), 500))) x), '[]'::json)
  ) into r;
  return r;
end $$;
revoke all on function public.admin_user_stats(int) from public, anon;
grant execute on function public.admin_user_stats(int) to authenticated;
commit;
