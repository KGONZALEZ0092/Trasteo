# Registro de cambios

## [Fase 0] · 19/12/2026 · Auditoría (sin cambios en la app)
- Añadido `docs/fase-0/`: informe de auditoría, propuesta de arquitectura, riesgos y plan de trabajo.
- Añadido `tools/qa/smoke-v2.js`: prueba de humo automatizada (escritorio y móvil) de la app actual.
- Comprobaciones de solo lectura en el Supabase de producción: las tablas `user_setlists`, `user_song_notes` y `custom_songs` no existen (la sincronización de setlists y notas no funciona).
- `index.html`, `sw.js` y `manifest.json` no se han modificado.
