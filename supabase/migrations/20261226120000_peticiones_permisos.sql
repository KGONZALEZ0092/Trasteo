-- Trasteo · Peticiones de canciones: permisos para pedir y votar.
--
-- Arregla «No se pudo enviar la petición». Solo AÑADE columnas que falten, permisos y reglas; no borra nada.
-- Se puede ejecutar varias veces.
--   · Cualquiera (también sin cuenta) puede VER las peticiones y sus votos.
--   · Con cuenta: pedir una canción (a tu nombre) y poner o quitar TU voto.
--   · Nadie puede editar ni borrar peticiones de otros desde la app.
begin;

alter table public.song_requests add column if not exists requested_by uuid default auth.uid();
alter table public.song_requests add column if not exists requester_name text;
alter table public.song_requests add column if not exists created_at timestamptz not null default now();
alter table public.song_requests alter column requested_by set default auth.uid();

alter table public.song_requests enable row level security;
alter table public.song_request_votes enable row level security;

grant select on public.song_requests, public.song_request_votes to anon, authenticated;
grant insert on public.song_requests to authenticated;
grant insert, delete on public.song_request_votes to authenticated;
grant select on public.song_requests_ranked to anon, authenticated;
do $$ begin
  -- Secuencias de los id (si los id son serial/identity).
  execute (select string_agg(format('grant usage on sequence %s to authenticated', s), '; ')
           from (select pg_get_serial_sequence('public.' || t, 'id') s from unnest(array['song_requests','song_request_votes']) t) x where s is not null);
exception when others then null; end $$;

drop policy if exists trasteo_req_select on public.song_requests;
create policy trasteo_req_select on public.song_requests for select using (true);
drop policy if exists trasteo_req_insert on public.song_requests;
create policy trasteo_req_insert on public.song_requests for insert to authenticated
  with check (requested_by = auth.uid() and length(trim(title)) between 1 and 120 and length(trim(coalesce(artist, ''))) <= 120);

drop policy if exists trasteo_reqvote_select on public.song_request_votes;
create policy trasteo_reqvote_select on public.song_request_votes for select using (true);
drop policy if exists trasteo_reqvote_insert on public.song_request_votes;
create policy trasteo_reqvote_insert on public.song_request_votes for insert to authenticated with check (user_id = auth.uid());
drop policy if exists trasteo_reqvote_delete on public.song_request_votes;
create policy trasteo_reqvote_delete on public.song_request_votes for delete to authenticated using (user_id = auth.uid());

commit;

-- Si aún falla, ejecuta esto y manda el resultado (muestra las columnas obligatorias y los disparadores):
-- select column_name, is_nullable, column_default from information_schema.columns where table_schema='public' and table_name='song_requests';
-- select tgname, pg_get_triggerdef(oid) from pg_trigger where tgrelid='public.song_requests'::regclass and not tgisinternal;
