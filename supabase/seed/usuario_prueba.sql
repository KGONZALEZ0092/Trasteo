-- Trasteo · Crea una cuenta de PRUEBA ya confirmada: prueba@trasteo.app / contraseña «prueba».
-- Ejecutar en Supabase › SQL Editor. Si la cuenta ya existe, no hace nada.
-- Es una contraseña muy fácil: no la hagas administradora y bórrala antes de abrir la app al público
-- (Authentication › Users › prueba@trasteo.app › Delete user).
do $$
declare uid uuid := gen_random_uuid();
begin
  if exists (select 1 from auth.users where email = 'prueba@trasteo.app') then
    raise notice 'La cuenta prueba@trasteo.app ya existe';
    return;
  end if;
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                          confirmation_token, email_change, email_change_token_new, recovery_token)
  values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', 'prueba@trasteo.app',
          extensions.crypt('prueba', extensions.gen_salt('bf')), now(),
          '{"provider":"email","providers":["email"]}', '{"artist_name":"Prueba"}', now(), now(), '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), uid, uid::text,
          jsonb_build_object('sub', uid::text, 'email', 'prueba@trasteo.app', 'email_verified', true),
          'email', now(), now(), now());
  raise notice 'Cuenta creada: prueba@trasteo.app';
end $$;
