# Trasteo 3.0 · Fase 1 · Informe de progreso

Estado: **en curso**. Bloques 1 y 2 de 12 del plan ([03-riesgos-y-plan.md §4](../fase-0/03-riesgos-y-plan.md)).

## Objetivo de la fase
Nueva base tecnológica (TypeScript, React, Vite, Tailwind) con **paridad funcional** con la app actual. Sin funciones nuevas.
La app publicada (`index.html`) no se ha tocado.

## Bloque 1 · Esqueleto del proyecto ✅

**Cambios**
- Proyecto en `app/` con Vite 8, React 19, TypeScript 7 (modo estricto), Tailwind CSS 3.4 y Vitest 5.
- **Paridad visual por construcción:** la hoja de estilos de la app actual (928 líneas) y los 5 temas de acento se copian literalmente (`src/ui/styles/legacy.css`, `accent-themes.css`). Tailwind usa la misma configuración: la paleta `amber` apunta a las variables del tema y el modo oscuro va con la clase `.dark-mode`, como ahora.
- Se eligió **Tailwind 3.4 y no la 4** porque la app actual usa la 3 (CDN); la 4 cambia valores por defecto (bordes, anillos, sombras) y alteraría el aspecto.
- Vista previa técnica mínima: cabecera con la marca (mismo marcado y clases que la actual) y un enlace a la app actual. **No tiene ningún botón sin función.**
- Integración continua: `.github/workflows/app-ci.yml` ejecuta tipos, pruebas y compilación en cada envío que toque `app/` o `index.html`. No despliega nada.

**Dependencias añadidas** (versiones fijadas con `-E`): react, react-dom · vite, @vitejs/plugin-react, typescript, tailwindcss@3, postcss, autoprefixer, vitest, @types/* · acorn (solo pruebas, para leer las funciones de `index.html`).

## Bloque 2 · Núcleo musical en TypeScript ✅

**Cambios:** `app/src/music/`, TypeScript puro, sin React, audio ni DOM.

| Archivo | Contenido trasladado de `index.html` |
|---|---|
| `notes.ts` | normalizeRoot, parseChordSymbol, transposeChord, keyUsesFlats, spellPc, respellChord, formatChordDisplay, noteToFreq |
| `chords.ts` | getChordNotes, chordPitchClasses, chordQualityKey |
| `voicings.ts` | getChordVoicings (hasta 3 posiciones), getChordFretShape, voicingFreqs, ukuleleShape, bassShape y sus tablas |
| `easy.ts` | simplifyChord, easyScore, bestEasyCapo (versión fácil actual) |
| `songFormat.ts` | rawContentToBracketed (catálogo importado), convertChordsOverLyrics (importador), normalizeSongContent (notación unificada), importDetectKey, transposeTabLine |
| `songLayout.ts` | **Nuevo módulo, misma lógica:** la parte pura de `renderSongView` (secciones, letra, acordes colocados, acordes únicos, tonalidad de destino), separada del HTML |
| `text.ts` | normalizeTextForMatch, slugifyPublicPath, displaySongTitle |

Única diferencia de diseño: la notación (americana/latina) se pasa como parámetro en vez de leerse de una variable global.

## Pruebas ejecutadas (resultados reales)

| Prueba | Resultado |
|---|---|
| `npm run typecheck` (TS estricto) | ✅ sin errores |
| **Equivalencia con `index.html`** (`tests/equivalence.test.ts`): las funciones originales se extraen del HTML con un analizador de JavaScript y se ejecutan aisladas; se comparan sus resultados con los de la versión TS para ~1.000 acordes (23 raíces × 41 sufijos + bajos + casos raros), 16 desplazamientos, ambas notaciones y 11 canciones sintéticas | ✅ 17/17 |
| **Equivalencia con el catálogo real** (`tests/catalog.test.ts`, las 10 canciones de Supabase descargadas en local, no guardadas en Git) | ✅ 1/1 |
| Modelo de línea de canción (`tests/songLayout.test.ts`), incluida la comparación de la secuencia de acordes con la app actual en todas las combinaciones de transposición, versión fácil y bemoles | ✅ 7/7 |
| **Prueba de que las pruebas detectan errores:** se introdujeron a propósito dos fallos (transposición desplazada un semitono; «LAM» sin pasar a menor) | ✅ 3 pruebas fallaron como debían; al restaurar, todo verde |
| `npm run build` | ✅ JS 221 KB (69 KB gzip), CSS 42 KB (10 KB gzip) |
| Vista previa en Chromium (escritorio 1366×900 e iPhone 13) | ✅ 0 errores de JavaScript; fondo `#F7F4EE`, marca con Syne y la misma escala, el mismo brillo y la misma animación que la app actual |
| Regresión de la app actual (`tools/qa/smoke-v2.js`) | ✅ sin cambios (no se ha modificado `index.html`) |

## Errores encontrados en esta fase

- **B22 (app actual, prioridad baja):** la vista de canción solo reconoce acordes que encajan en `[A-G][#b]?(m|maj|min|dim|aug|sus|add)?[0-9]*(/X)?`. Acordes válidos como `[Bm7b5]`, `[C°]`, `[F#m7(b5)]` o `[Am(add9)]` aparecen como texto con sus corchetes, sin diagrama ni transposición. La versión TS reproduce el comportamiento (paridad) y una prueba lo documenta; **se corregirá en la Fase 2** con tu aprobación, porque cambia lo que ve el usuario.
- Observación (sin cambios): al transponer, `C#m` en tonalidad con bemoles se escribe `Gbm` / `Dbm` (es la ortografía de la app actual, a revisar en la Fase 2 junto con la simplificación).

## Errores pendientes (de la Fase 0, sin cambios)
B1 (eliminar cuenta), B19 (sincronización de setlists y notas), B14 (scraper) y el resto siguen abiertos a la espera de tus decisiones. Ver [03-riesgos-y-plan.md §2-3](../fase-0/03-riesgos-y-plan.md).

## Bloqueos y decisiones pendientes
1. **Publicación de la vista previa en `/Trasteo/v3/`:** GitHub Pages publica hoy la rama tal cual. Para publicar la versión compilada hay que pasar Pages a «GitHub Actions» y que ese mismo flujo publique también la app actual en la raíz. Es un cambio de configuración del repositorio que debes autorizar (y hacer tú en *Settings → Pages*).
2. **Bloque 3 (datos y Supabase):** puedo empezar la capa de datos y la migración de `localStorage`, pero las setlists y notas en la nube dependen de crear las tablas que faltan (H8).

## Instrucciones para continuar
```bash
cd app
npm ci
npm test            # pruebas, incluidas las de equivalencia con ../index.html
npm run dev         # vista previa en http://localhost:5173/Trasteo/v3/
npm run build
# Opcional, equivalencia con canciones reales:
TRASTEO_CATALOG_JSON=/ruta/catalogo.json npm test
```
**Siguiente bloque (3):** `src/data/`: cliente de Supabase con versión fija, repositorio de canciones con paginación, migración de las 33 claves `trasteo_*` de `localStorage` (sin borrarlas) e IndexedDB para el modo sin conexión.
