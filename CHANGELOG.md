# Registro de cambios

## [Fase 1 · bloques 1-2] · 19/12/2026 · Base de Trasteo 3.0 (la app publicada no cambia)
- Nuevo proyecto `app/` (Vite, React, TypeScript, Tailwind 3.4, Vitest) con los estilos de la app actual copiados literalmente.
- Núcleo musical trasladado a TypeScript (`app/src/music/`): transposición, notación, acordes, digitaciones, versión fácil, formatos de canción y modelo de línea de canción.
- Pruebas de equivalencia que comparan cada función con la original de `index.html` (24 pruebas; también verificado con el catálogo real).
- Integración continua: `.github/workflows/app-ci.yml`.
- Detectado B22: la vista de canción no reconoce acordes como `[Bm7b5]` o `[C°]` (documentado; corrección prevista en la Fase 2).

## [Fase 0] · 19/12/2026 · Auditoría (sin cambios en la app)
- Añadido `docs/fase-0/`: informe de auditoría, propuesta de arquitectura, riesgos y plan de trabajo.
- Añadido `tools/qa/smoke-v2.js`: prueba de humo automatizada (escritorio y móvil) de la app actual.
- Comprobaciones de solo lectura en el Supabase de producción: las tablas `user_setlists`, `user_song_notes` y `custom_songs` no existen (la sincronización de setlists y notas no funciona).
- `index.html`, `sw.js` y `manifest.json` no se han modificado.
