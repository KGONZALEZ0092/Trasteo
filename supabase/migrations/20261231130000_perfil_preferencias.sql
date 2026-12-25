-- Trasteo · Guardar los ajustes de la app en la cuenta (para tenerlos en todos tus dispositivos).
-- La tabla profiles no tenía la columna «preferences», así que al entrar salía el aviso
-- «No se pudieron guardar tus ajustes en tu cuenta». Esto la añade y asegura que cada usuario
-- solo puede leer y escribir SU propio perfil. No borra ni cambia datos. Seguro de ejecutar varias veces.
begin;
alter table public.profiles add column if not exists preferences jsonb;
alter table public.profiles enable row level security;
grant select, insert, update on public.profiles to authenticated;
drop policy if exists profiles_own_select on public.profiles;
create policy profiles_own_select on public.profiles for select to authenticated using (id = auth.uid());
drop policy if exists profiles_own_insert on public.profiles;
create policy profiles_own_insert on public.profiles for insert to authenticated with check (id = auth.uid());
drop policy if exists profiles_own_update on public.profiles;
create policy profiles_own_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
commit;
