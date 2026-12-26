-- Trasteo · Segunda pasada del arreglo «record "new" has no field "content"» al subir una canción.
-- Revisa TODAS las funciones de disparador de la tabla songs (no solo check_song_submission) y cambia
-- cualquier lectura de new.content / new."content" por raw_content (o content si la fila lo tiene).
-- Conserva el resto de cada función. No cambia datos. Seguro de ejecutar varias veces.
-- En «Messages» verás qué funciones se han corregido.
begin;
do $d$
declare f record; def text; fixed text; n int := 0;
begin
  for f in select distinct p.oid, p.proname
             from pg_trigger t join pg_proc p on p.oid = t.tgfoid
            where t.tgrelid = 'public.songs'::regclass and not t.tgisinternal loop
    def := pg_get_functiondef(f.oid);
    fixed := regexp_replace(def, '\mnew\s*\.\s*"?content"?(?![a-z_])', '(coalesce(to_jsonb(new)->>''raw_content'', to_jsonb(new)->>''content''))', 'gi');
    if fixed <> def then
      execute fixed; n := n + 1;
      raise notice 'Corregida: %', f.proname;
    else
      raise notice 'Sin cambios: %', f.proname;
    end if;
  end loop;
  raise notice 'Funciones corregidas: %', n;
end $d$;
commit;
