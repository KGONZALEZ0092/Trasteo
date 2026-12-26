-- Trasteo · Arregla «No se pudo publicar: record "new" has no field "content"» al subir una canción.
-- El disparador de comprobación de envíos (check_song_submission), creado directamente en Supabase,
-- lee NEW.content, pero la tabla songs guarda la letra en «raw_content» (song_versions sí usa «content»).
-- Esto reescribe la función conservando TODAS sus comprobaciones y solo cambia cómo lee la letra:
-- toma raw_content si existe y, si no, content. Así vale para songs y para song_versions.
-- No cambia datos. Seguro de ejecutar varias veces.
begin;
do $d$
declare f record; def text; fixed text;
begin
  for f in select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname = 'check_song_submission' loop
    def := pg_get_functiondef(f.oid);
    fixed := regexp_replace(def, '\mnew\s*\.\s*content\M', '(coalesce(to_jsonb(new)->>''raw_content'', to_jsonb(new)->>''content''))', 'gi');
    if fixed <> def then
      execute fixed;
      raise notice 'check_song_submission corregida';
    else
      raise notice 'check_song_submission no usaba new.content: sin cambios';
    end if;
  end loop;
end $d$;
commit;
