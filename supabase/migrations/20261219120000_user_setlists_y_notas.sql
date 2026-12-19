-- Trasteo · H8 · Tablas para sincronizar setlists personales y notas de canciones.
--
-- Contexto (auditoría Fase 0, B19): la app las usa, pero no existen en producción, así que la sincronización
-- en la nube de setlists y notas no funciona y el error se ignora.
--
-- ⚠️ ORDEN OBLIGATORIO: publicar ANTES el parche de index.html que conserva «songMeta» (transposición por canción
-- en cada setlist). Con la app sin parchear, al existir esta tabla la sincronización sustituiría las setlists
-- locales por las de la nube y se perderían esas transposiciones. Ver docs/fase-1/h8-setlists-notas.md.
--
-- Formato: exactamente el que envía y lee la app actual (index.html, syncAllUserDataFromCloud,
-- syncNoteToCloud, syncSetlistToCloud, deleteSetlistFromCloud). Es idempotente: se puede ejecutar dos veces.

begin;

-- ---------- Notas personales por canción ----------
create table if not exists public.user_song_notes (
  user_id    uuid        not null references auth.users (id) on delete cascade,
  song_id    text        not null check (char_length(song_id) between 1 and 200),
  content    text        not null default '' check (char_length(content) <= 50000),
  updated_at timestamptz not null default now(),
  primary key (user_id, song_id)          -- la app hace upsert con onConflict 'user_id,song_id'
);

-- ---------- Setlists personales ----------
create table if not exists public.user_setlists (
  id         text        primary key check (char_length(id) between 1 and 100),   -- 'sl-<timestamp>' (upsert onConflict 'id')
  user_id    uuid        not null references auth.users (id) on delete cascade,
  name       text        not null check (char_length(name) between 1 and 200),
  song_ids   jsonb       not null default '[]'::jsonb
             check (jsonb_typeof(song_ids) = 'array' and jsonb_array_length(song_ids) <= 2000),
  song_meta  jsonb       not null default '{}'::jsonb check (jsonb_typeof(song_meta) = 'object'),  -- { "<songId>": { "transpose": n } }
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists user_setlists_user_id_idx on public.user_setlists (user_id);

-- ---------- Seguridad: cada usuario solo ve y modifica lo suyo ----------
alter table public.user_song_notes enable row level security;
alter table public.user_setlists  enable row level security;

drop policy if exists "notas: leer las propias"     on public.user_song_notes;
drop policy if exists "notas: crear las propias"    on public.user_song_notes;
drop policy if exists "notas: editar las propias"   on public.user_song_notes;
drop policy if exists "notas: borrar las propias"   on public.user_song_notes;
create policy "notas: leer las propias"   on public.user_song_notes for select to authenticated using ((select auth.uid()) = user_id);
create policy "notas: crear las propias"  on public.user_song_notes for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "notas: editar las propias" on public.user_song_notes for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "notas: borrar las propias" on public.user_song_notes for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "setlists: leer las propias"   on public.user_setlists;
drop policy if exists "setlists: crear las propias"  on public.user_setlists;
drop policy if exists "setlists: editar las propias" on public.user_setlists;
drop policy if exists "setlists: borrar las propias" on public.user_setlists;
create policy "setlists: leer las propias"   on public.user_setlists for select to authenticated using ((select auth.uid()) = user_id);
create policy "setlists: crear las propias"  on public.user_setlists for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "setlists: editar las propias" on public.user_setlists for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "setlists: borrar las propias" on public.user_setlists for delete to authenticated using ((select auth.uid()) = user_id);

-- Los visitantes sin sesión no tienen ningún acceso (igual que el resto de tablas privadas del proyecto).
revoke all on public.user_song_notes from anon;
revoke all on public.user_setlists  from anon;
grant select, insert, update, delete on public.user_song_notes to authenticated;
grant select, insert, update, delete on public.user_setlists  to authenticated;

commit;
