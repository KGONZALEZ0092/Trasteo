-- Trasteo · Borra la cuenta de PRUEBA (prueba@trasteo.app) antes del lanzamiento.
-- Sus datos privados (favoritos, setlists, notas…) se borran en cascada. Si no existe, no hace nada.
do $$
declare v uuid;
begin
  select id into v from auth.users where email = 'prueba@trasteo.app';
  if v is null then raise notice 'No existe la cuenta de prueba.'; return; end if;
  delete from public.app_admins where user_id = v;
  delete from auth.users where id = v;
  raise notice 'Cuenta de prueba borrada.';
end $$;
