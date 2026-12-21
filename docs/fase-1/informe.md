# Trasteo 3.0 · Fase 1 · Informe de progreso

Estado: **en curso**. Bloques 1, 2 y 3 de 12 del plan, más el arreglo H8 ([03-riesgos-y-plan.md §4](../fase-0/03-riesgos-y-plan.md)).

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

## Bloque 3 · Capa de datos ✅

**Decisión de arquitectura: compatibilidad total del almacenamiento local en lugar de migración.**
La app actual (`/Trasteo/`) y la v3 (`/Trasteo/v3/`) están en el mismo dominio y **comparten `localStorage`**. La v3 lee y escribe las mismas claves `trasteo_*` con el mismo formato. Así no hay migración ni riesgo de pérdida, y el usuario puede ir y volver entre versiones. Además: nunca se borra una clave, un dato corrupto no rompe la app, y al escribir se conservan los campos que la v3 no conoce. Única diferencia deliberada: `isProMode` guardado en el dispositivo se ignora, porque el PRO lo decide el servidor.

**Cambios** (`app/src/data/`)

| Archivo | Contenido |
|---|---|
| `config.ts`, `supabase.ts` | Cliente de Supabase con **versión fija** (2.120.1; corrige el origen de B1/B12) y la clave publicable. |
| `result.ts` | Tipo `Result`: **ningún error del servidor se oculta** (B19). Distingue «sin conexión» de «fallo del servidor». |
| `songs.ts` | Catálogo **por páginas de 1.000** (corrige B2), filtro de ocultas también en el servidor (B3), reintento sin columnas opcionales como la app actual, versiones públicas y puntuaciones (también paginadas). Si faltan permisos para versiones (B21), carga igual y devuelve un aviso. |
| `localStore.ts` | Lectura/escritura compatible de usuario, preferencias, favoritas, setlists, notas, estadísticas y versión fácil. |
| `userData.ts` | Favoritas, notas y setlists en la nube (formato H8, con `song_meta`), y la fusión nube/local que conserva lo local. |

Pospuesto al bloque 12 (PWA y offline), con justificación: **IndexedDB** para canciones sin conexión. Hasta entonces la v3 no tiene pantallas que lo necesiten, y meterlo ahora sería añadir una dependencia sin uso.

**Pruebas del bloque 3** (`tests/data.test.ts`, con el cliente real de supabase-js contra un PostgREST simulado en memoria)
- Equivalencia: `mapSongRow` da exactamente lo mismo que `mapSupabaseSongRow` + `ensureSongVersions` de `index.html`.
- 2.345 canciones → 3 peticiones (`offset` 0/1000/2000), ordenadas, sin las 24 ocultas.
- Base de datos sin columnas opcionales → reintenta sin ellas.
- Invitado sin permiso para versiones → carga las canciones y avisa (`42501`).
- Tabla inexistente (situación real de hoy) → error `PGRST205` devuelto, no ocultado.
- Setlists con `song_meta`, notas (borrado al vaciar) y favoritas (unión local + nube).
- Almacenamiento: lectura del formato actual, conservación de campos ajenos y de otros usuarios, datos corruptos y almacenamiento bloqueado sin errores ni borrados.
- **Supabase real, solo lectura** (`tests/live.test.ts`, `TRASTEO_LIVE=1`): con páginas de 3 se obtienen las mismas 10 canciones que en una sola petición; el filtro de ocultas funciona en el servidor real; como visitante, `song_versions` devuelve `42501` y se informa como aviso.

## Bloque 4 · Interfaz base, Ajustes e idiomas ✅ (parcial: cabecera completa, barra inferior y menú «Más» van con el bloque 5)
**Objetivo:** primera pantalla real de la v3 con el mismo aspecto que la actual, y la infraestructura común (idiomas, avisos, ventanas, tema) que usarán las demás.

**Cambios**
- **Idiomas** (`src/i18n/`): los diccionarios de la app actual se extraen tal cual de `index.html` con `scripts/extract-i18n.mjs` (10 idiomas, 149 textos con clave y 1.149 frases traducidas por texto). Se traslada la lógica de `t()` y `uiTr()`, incluidas sus reglas de números y separadores. El español va incluido; los demás idiomas se descargan solo si se eligen.
- **Preferencias** (`src/state/prefs.tsx`): estado común que lee y escribe `trasteo_prefs_v1`, la misma clave que la app actual. Conserva los campos que la v3 no usa (p. ej. velocidad de auto-scroll), se sincroniza si la otra versión cambia algo en otra pestaña y avisa si el navegador no deja guardar.
- **Aspecto** (`src/ui/theme.ts`): traslado de `applyDarkMode`, `applyAccentTheme`, `applyUiScale` y `applyFontFamily`, con los mismos límites, clases y atributos; también idioma y dirección del texto (árabe de derecha a izquierda).
- **Componentes base:** `Modal` (cierra al pulsar fuera o con Escape y devuelve el foco), `Toggle` (mismas clases que los interruptores actuales) y `Toast` (mismo aviso flotante).
- **Ajustes** (`src/ui/settings/SettingsModal.tsx`): mismo marcado y clases que `#settings-modal`. Funciona: idioma, instrumento, notación, escala de la interfaz (A-/A+), letra de canciones, tipo de fuente, modo zurdos, modo oscuro, seguir el sistema, manos libres (con prueba de tecla o pedal) y tema de color, con los mismos avisos que la app actual.
- **No incluidos todavía** (se añadirán con la función correspondiente, para no dejar botones sin efecto): instalar como app (bloque 12), recordatorio diario (bloque 8), plan PRO (bloque 10), copia de seguridad (bloque 6), contacto (bloque 6) e «Invítame a un café» (bloque 6; hoy está oculto en la app actual).
- **Diferencia temporal:** en la app actual el engranaje de la cabecera solo se ve en escritorio y en el móvil se llega a Ajustes por el menú «Más». Hasta trasladar ese menú (bloque 5), en la v3 el engranaje se ve en todos los tamaños.
- Mejoras de accesibilidad sin cambio visual: la ventana se anuncia como diálogo, los interruptores llevan nombre y el botón de cerrar tiene etiqueta.

**Pruebas (resultados reales)**
| Prueba | Resultado |
|---|---|
| Equivalencia de `t()` y de la traducción por texto con las funciones originales, en los 10 idiomas (`tests/i18n.test.ts`) | ✅ 10/10 |
| Límites de escala y letra, «Seguir el sistema» y tabla de fuentes frente a `index.html` (`tests/theme.test.ts`) | ✅ 4/4; al cambiar un límite a propósito la prueba falla |
| Suite completa (`npm test`) y `npm run build` | ✅ 52 pruebas (3 opcionales omitidas); JS 246 KB (78 KB gzip) + idiomas aparte |
| **Navegador** (`tools/qa/v3-settings.js`, escritorio 1366×900 e iPhone 13): ancho, fondo, bordes, radio y relleno del panel, interruptores, desplegables y muestras de color de la v3 frente a la app actual, en claro y oscuro | ✅ idénticos en los 4 casos; 0 errores de JavaScript |
| Cambios hechos en la v3 (11 ajustes) leídos por la app actual | ✅ todos, y se conservan campos ajenos (`scrollSpeedMultiplier`, campos desconocidos) |
| Cambios hechos en la app actual (árabe, tema violeta, oscuro, seguir el sistema) leídos por la v3 | ✅ incluida la dirección de derecha a izquierda |

Nota: el CDN de Tailwind no es accesible desde el entorno de pruebas; para la comparación se generó el CSS de `index.html` con el Tailwind 3 local y la misma configuración de colores. Las fuentes de Google tampoco cargan allí, así que ambas versiones se compararon con la misma fuente de respaldo.

## Bloque 5 · Lista, canción, setlists, Modo Bolo y navegación 🟡 (tres partes publicadas)
**Hecho**
- **Lista** (`src/ui/list/ListView.tsx`, `src/features/library/`): catálogo desde Supabase (por páginas, sin ocultas), canción de prueba siempre disponible, búsqueda sin tildes en título, artista, etiquetas y letra (las coincidencias en la letra van al final, con la marca «En la letra»), favoritas (filtro y estrella, límite de 100 de la versión gratuita), pestañas Todas/Recientes, etiquetas, contador y marca «Sin revisar».
- **Canción** (`src/ui/song/SongView.tsx`): letra y acordes con el mismo marcado que la app actual, transposición, cejilla, versión fácil (con cejilla sugerida), notación, tamaño de letra, «Solo acordes», selector de versiones y favorita. En el móvil los controles se pliegan bajo «Controles», como en la actual.
- **Navegación:** al abrir una canción se añade al historial; el botón «Atrás» del móvil vuelve a la lista. Se guardan las estadísticas de uso (recientes) en la misma clave que la app actual.
- **Mejora (B4):** si el catálogo no carga, el aviso es comprensible y tiene botón «Reintentar», en lugar del mensaje técnico actual.

**Segunda parte (setlists, Modo Bolo y diagramas)**
- **Diagramas de acordes** (`src/music/diagram.ts`): traslado literal de `buildChordDiagramSvg` (guitarra, ukelele, bajo y piano; zurdos). Tira de acordes con «Ocultar/Mostrar», pestañas de instrumento y **ventana de acorde** (notas, diagrama, otras formas de tocarlo, «Golpe» y «Arpegio» con el mismo sintetizador de la app actual, `src/audio/synth.ts`).
- **Setlists** (`src/features/library/setlists.ts`, `src/ui/setlists/`): pestaña «Setlists» en la lista, crear y borrar (con «Deshacer»), añadir/quitar canciones desde la lista o desde la canción, ordenar, buscar dentro del setlist y **tono por canción** dentro del setlist. Misma clave y formato que la app actual (`trasteo_setlists_v1`): lo que crees en una versión aparece en la otra.
- **Modo Bolo:** barra con anterior/siguiente, posición y «Salir» (vuelve al setlist); empieza en pantalla completa y aplica el tono de cada canción en el setlist.
- **Pantalla completa** con la barra flotante (A-, A+, -½, +½, auto-scroll, Salir) y salida con Escape; **auto-scroll** con velocidad guardada (0,25x–3x); **pantalla siempre encendida** mientras se ve una canción (si el navegador lo permite); **manos libres** (flechas, Re Pág/Av Pág, espacio y teclas multimedia, como en la actual); enlace al **tutorial en YouTube**.
- Mejora: al comparar canciones de un setlist, la v3 trata siempre los ids como texto (la app actual mezcla número y texto en algunos sitios).
- **Setlists de grupo:** la v3 las muestra y permite tocarlas en Modo Bolo, pero no editarlas hasta el bloque 10 (avisa de que se editan en la app actual). Tampoco sincroniza el Modo Bolo entre integrantes (bloque 10).

**Tercera parte (navegación y herramientas de la canción)**
- **Barra inferior del móvil** (Canciones, Favoritos, Aprende, Afinador, Juegos, Útiles, Cuenta) con sus hojas de opciones, y **todos los botones de la cabecera** de la app actual (`src/ui/nav/`). Se oculta en pantalla completa y en Modo Bolo, como en la actual.
- **Puente con la app actual:** lo que la v3 aún no tiene (afinador, Aprende, juegos, escalas, diccionario, «¿Qué puedo tocar?», componer, perfil, cuenta, peticiones) abre la app actual directamente en esa pantalla con `?vista=…`. Para ello se añadieron a `index.html` 3 líneas que abren también perfil, cuenta, «¿Qué puedo tocar?», peticiones, componer y diccionario por dirección (antes solo afinador, escalas, juegos y Aprende). No cambia nada visible en la app actual. Ajustes se abre en la v3.
- El menú «Más» de la cabecera (`#header-more-menu`) **no se traslada**: en la app actual nunca llega a verse (en móvil lo oculta la barra inferior y en escritorio es `lg:hidden`); todas sus opciones están en la barra inferior y en la cabecera.
- **Compartir** canción y setlist con el mismo enlace y código que la actual (`src/features/song/share.ts`); el enlace apunta a la app actual, que es la que los importa.
- **Herramientas de la canción:** «Más» (versiones y **etiquetas propias**), **entrenador** de acordes (Siguiente / Auto 4s), **notas personales**, **copiar** e **imprimir**; **denunciar** (misma fila en `song_reports` que la actual, sin sesión).
- **Arreglo B23 (app actual, nuevo):** las etiquetas que se añaden a una canción del catálogo en la app actual se pierden al recargar (se guardan en una clave que se borra al arrancar). La v3 las guarda en `trasteo_base_song_meta_v1`, que la app actual ya sabe leer: las etiquetas añadidas en la v3 se conservan y también se ven en la actual.
- Pequeña mejora: el entrenador empieza por el primer acorde (en la actual el primer «Siguiente» salta al segundo).

**Pendiente en este bloque:** votar versiones y «+ Versión» (necesitan sesión: bloque 6), compartir setlist con el grupo (bloque 10), metrónomo y banda (bloque 11).
**Limitación temporal:** la v3 todavía no inicia sesión (bloque 6); las favoritas que marques en ella se guardan en el dispositivo y no se suben a tu cuenta.

**Pruebas (resultados reales)**
| Prueba | Resultado |
|---|---|
| Unitarias de lista y fila de acordes (`tests/library.test.ts`) | ✅ 11/11 (63 en total) |
| **Navegador** (`tools/qa/v3-songs.js`, escritorio e iPhone 13, Supabase simulado con 4 canciones, una oculta): orden de la lista y de una búsqueda | ✅ idénticos a la app actual |
| Texto de 4 canciones (de prueba, con corchetes, con acordes encima de la letra y tablatura, y con bemoles) línea a línea en 7 estados seguidos (base, +2 semitonos, cejilla 3, Do Re Mi, −5, solo acordes, fácil), además del tono y la cejilla mostrados | ✅ idénticos en los 56 casos; 0 errores de JavaScript |
| Prueba de que detecta fallos: se cambió a propósito la separación entre acordes | ✅ 8 casos fallaron; al restaurar, todo verde |
| Botón «Atrás» del navegador desde una canción | ✅ vuelve a la lista |
| Unitarias de diagramas (`tests/diagram.test.ts`: SVG idéntico a la app actual en 18 acordes × 4 instrumentos × 3 modos, diestro y zurdo) y de setlists (`tests/setlists.test.ts`) | ✅ 70 pasan en total (3 omitidas: necesitan el catálogo real en local) |
| **Navegador** (`tools/qa/v3-setlists.js`, escritorio e iPhone 13): tira de diagramas y ventana de acorde con SVG idéntico; setlist creada en la v3 guardada en el formato de la actual y leída por ella; setlist creada en la actual leída por la v3; abrir desde setlist con su tono da el mismo texto que la actual; Modo Bolo (pantalla completa, 1/2 → 2/2, flecha izquierda, Escape, «Salir» al setlist); auto-scroll avanza, se pausa y guarda 1,5x | ✅ 28/28; 0 errores de JavaScript |
| Prueba de que detecta fallos: se anuló a propósito el tono por canción del setlist | ✅ 6 comprobaciones fallaron; al restaurar, 28/28 |
| Repetición de `tools/qa/v3-songs.js` | ✅ 56/56 idénticos |
| Unitarias de compartir, copiar y etiquetas (`tests/share.test.ts`: token idéntico al de `encodeShareToken` y descodificable por la actual) | ✅ 5/5 (75 en total) |
| **Navegador** (`tools/qa/v3-nav.js`, escritorio e iPhone 13): barra inferior, hojas y cabecera; «Afinador», «Diccionario», «Aprende» y «Perfil» abren la app actual en esa pantalla; Ajustes abre los de la v3; copiar igual que la actual; nota y etiqueta de la v3 vistas por la actual; misma denuncia que la actual; la actual importa la canción y el setlist compartidos desde la v3; barra oculta en Modo Bolo | ✅ 31/31; 0 errores de JavaScript |
| Prueba de que detecta fallos: copiar sin transponer y etiquetas sin guardar | ✅ 4 comprobaciones fallaron; al restaurar, 31/31 |
| Regresión: `v3-setlists.js` 28/28, `v3-songs.js` 56/56, `v3-settings.js` idénticos (se corrigió la forma de abrir Ajustes en la prueba, que fallaba desde la primera parte del bloque), `smoke-v2.js` de la app actual sin errores | ✅ |

## Bloque 6 · Cuenta, inicio de sesión y aportaciones ✅ (tres partes publicadas; perfil y ranking pasan al bloque 9)
**Objetivo:** que la v3 tenga su propia ventana «Cuenta y Favoritos» y sincronice con la cuenta lo mismo que la app actual, sin perder nada de lo guardado en el dispositivo.

**Cambios:**
- `app/src/state/auth.tsx`: sesión de Supabase compartida con la app actual (misma clave en el navegador: si entras en una, estás dentro en la otra). Entrar con correo y contraseña, registrarse (mínimo 6 caracteres, como exige el servidor; la app actual pedía 4, B13), Google, recuperar contraseña, cerrar sesión, eliminar cuenta y estado PRO (`user_subscriptions`, con 3 días de gracia como la app actual).
- `app/src/data/account.ts`: perfil y preferencias (`profiles`), estado PRO y **eliminar cuenta con B1 corregido**: borra favoritas, notas, setlists, canciones propias y perfil del usuario y después **espera** a `delete_user_account`; si algo falla, lo dice en lugar de dar la cuenta por borrada.
- `app/src/state/library.tsx`: al entrar, la misma fusión que `syncAllUserDataFromCloud`: favoritas (las del dispositivo se suben), notas, setlists, etiquetas propias y ajustes. Después, cada cambio se sube (favoritas al momento, notas a los 600 ms, ajustes y etiquetas a los 800 ms). Botón «Sincronizar todo con la nube». Los fallos avisan una vez y lo del dispositivo se conserva (B19); si faltan las tablas de H8, avisa de que setlists y notas se quedan en el dispositivo.
- `app/src/ui/account/AuthModal.tsx`: la ventana «Cuenta y Favoritos» con el mismo aspecto que la actual, y el aviso de bienvenida. Se abre con el botón de cuenta de la cabecera (que pasa a ámbar con la sesión iniciada, como en la actual) y con «Cuenta» de la barra inferior; antes abrían la app actual.
- Con PRO activo no hay límite de 100 favoritas (como en la actual).

**Pendiente del bloque 6:** peticiones, perfil, ranking y puntos (siguen abriéndose en la app actual).

**Nota para Google:** si Supabase solo permite volver a `https://kgonzalez0092.github.io/Trasteo/`, entrar con Google desde la v3 volverá a la app actual (con la sesión iniciada). Para que vuelva a la v3 hay que añadir `https://kgonzalez0092.github.io/Trasteo/v3/` en Supabase → Authentication → URL Configuration → Redirect URLs.

| Prueba | Resultado |
|---|---|
| Unitarias (`tests/account.test.ts`): preferencias que se suben y se traen, estado PRO, eliminar cuenta (orden, tabla inexistente, fallos informados) y mensajes de error | ✅ 6/6 (81 en total) |
| **Navegador** (`tools/qa/v3-auth.js`, escritorio e iPhone 13, Supabase simulado en memoria con `tools/qa/supa-mock.js`): contraseña incorrecta, entrar, bienvenida, fusión de favoritas, notas, setlists, etiquetas y modo oscuro, subida de ajustes, quitar favorita, «Sincronizar», **la app actual reconoce la sesión de la v3**, cerrar sesión, eliminar cuenta sin tocar datos de otros, y aviso sin las tablas de H8 | ✅ 46/46; 0 errores de JavaScript |
| Prueba de que detecta fallos: no llamar a `delete_user_account` y no subir el cambio de favorita | ✅ 4 comprobaciones fallaron; al restaurar, 46/46 |
| Fallo encontrado durante la prueba: la v3 subía solo los ajustes cambiados alguna vez; ahora sube los valores en uso, como la actual | ✅ corregido |
| Regresión: `v3-nav.js` 31/31, `v3-setlists.js` 28/28, `v3-songs.js` 56/56 idénticos, `v3-settings.js` idénticos (claro y oscuro, escritorio y móvil), `smoke-v2.js` de la app actual sin errores | ✅ |

### Segunda parte · Subir canciones y versiones, y votos
**Cambios:**
- `app/src/ui/contrib/CreateSongModal.tsx`: ventana «Nueva canción o versión» con el mismo aspecto que la actual, abierta con el botón «+» de la lista y con «+ Versión» de la canción (que la rellena con la versión activa). Importador de acordes: «Pegar y convertir», «Convertir texto», pegado automático, «Desde foto» (`app/src/features/contrib/ocr.ts`, Tesseract.js descargado bajo demanda desde jsDelivr como en la actual) y «Deshacer»; título, artista y tono se rellenan solos. Al cerrar con texto avisa y ofrece «Volver».
- `app/src/data/contrib.ts`: mismas comprobaciones antispam (`validateSongSubmission`), misma dirección pública única, misma fila en `public.songs` (con el mismo reintento sin `submitted_by`) o en `song_versions` si la canción ya existe (tras confirmar). Sin cuenta: nombre opcional y máximo 3 subidas al día (`trasteo_uploads_v1`, compartido con la actual).
- Votos: pulgar arriba o abajo y marcador en la barra de versiones; repetir el voto lo quita. Con sesión se envía a `song_votes` como la actual (el voto cuenta para la canción). Sin sesión queda solo en pantalla, como en la actual.
- `app/src/features/progress/weekly.ts`: el reto semanal se marca al subir (en `trasteo_scores_v1`, sin tocar el resto de puntuaciones) y se envía con `complete_weekly_task` si hay sesión.
- **Mejoras pequeñas sobre la actual:** las etiquetas de una canción recién subida se guardan (en la actual se perdían al recargar); si falla la publicación de una versión, el aviso dice «Inténtalo más tarde» en lugar de «Revisa el script de moderación en Supabase», que es un mensaje para el desarrollador.
- **Aún no:** la recompensa por subir una canción pedida (llega con «Peticiones»).

| Prueba | Resultado |
|---|---|
| Unitarias (`tests/contrib.test.ts`): antispam, dirección pública, colocación de palabras de la foto, semanas ISO y reto de la semana **idénticos a las funciones de la app actual**; reto semanal sin perder otras puntuaciones; límite diario | ✅ 6/6 (87 en total) |
| **Navegador** (`tools/qa/v3-contrib.js`, escritorio e iPhone 13): «Convertir texto» da lo mismo que la actual; antispam con el mismo aviso; **la fila de `public.songs` y la de `song_versions` son idénticas a las que envía la actual** con los mismos datos; se abre la canción o la versión publicada; etiquetas y subidas del día guardadas; votos (sin cuenta solo en pantalla, con cuenta en `song_votes` y se borran al quitarlos); «+ Versión»; límite de 3 al día; con sesión, nombre e id de la cuenta; reto semanal | ✅ 54/54; 0 errores de JavaScript |
| Regresión: `v3-auth.js` 46/46, `v3-nav.js` 31/31 (se hizo exacto un selector «Crear» que el nuevo botón «Crear canción» volvía ambiguo), `v3-setlists.js` 28/28, `v3-songs.js` 56/56, `v3-settings.js` idénticos, `smoke-v2.js` sin errores | ✅ |
| Prueba de que detecta fallos: publicar sin normalizar los acordes y no enviar el voto | ✅ 4 comprobaciones fallaron; al restaurar, 54/54 (la primera vez no se detectaba el primer fallo porque la canción de prueba ya estaba normalizada: se cambió por una con acordes en notación latina) |

### Tercera parte · Peticiones, racha diaria y barra de inicio
**Cambios:**
- `app/src/ui/contrib/RequestsModal.tsx` y `app/src/data/requests.ts`: «Peticiones de canciones» como en la actual: pedir (con sesión; máximo 5 al día lo controla el servidor), votar con el corazón, pestañas «Pendientes» y «Conseguidas», «Tocar» y «La subo yo», que abre el editor con título y artista; al publicarla avisa del premio de +30 puntos. Si la canción ya está en el catálogo, la abre; si ya estaba pedida, suma tu voto. Se abre desde la barra de inicio y desde «Cuenta → Peticiones» del móvil.
- `app/src/features/progress/daily.ts`: **racha diaria**. La v3 no registraba la entrada de cada día, así que quien la usara perdía racha y puntos. Ahora, como la actual: sin sesión se calcula en el dispositivo; con sesión, `claim_daily_checkin` en el servidor; aviso «🔥 Racha de N días · +X puntos» y nueva comprobación al volver a la app otro día. Se guarda en `trasteo_scores_v1` sin tocar el resto.
- **Barra «¿Qué puedo tocar? / Peticiones»** en la pantalla principal. **Faltaba desde el bloque 5** y no lo había anotado. «¿Qué puedo tocar?» sigue abriéndose en la app actual.
- La v3 avisa si no puede guardar el voto de una petición; la actual lo daba por guardado aunque fallara.
- Al iniciar sesión, la racha se muestra dentro de la bienvenida (como `welcomePopupStreak` de la actual), para que su aviso no tape otros. Lo descubrió la regresión: el aviso de racha tapaba «Canción publicada» y el aviso de las tablas de H8 en `v3-contrib.js` y `v3-auth.js`; esas pruebas empiezan ahora con la racha de hoy ya contada (la racha se prueba en `v3-requests.js`).

**Cambio de orden en el plan (justificado):** el perfil, el ranking, los logros y los paneles «Tu rutina de hoy» y «Reto semanal» de la pantalla principal pasan al bloque 9. Muestran récords de los juegos y el progreso de las lecciones, que aún no están en la v3. Hasta entonces se abren en la app actual («Perfil y ranking»). **Faltan en la pantalla principal de la v3:** esos dos paneles y el anuncio (este último a la espera de tu decisión sobre el anuncio falso).

| Prueba | Resultado |
|---|---|
| Unitarias (`tests/progress.test.ts`): puntos de racha y `reqKey` idénticos a la actual; racha sin sesión (día siguiente, día saltado, mismo día), con servidor y con servidor caído | ✅ 5/5 (92 en total) |
| **Navegador** (`tools/qa/v3-requests.js`, escritorio e iPhone 13): racha sin cuenta igual que la actual y su aviso; barra de inicio con el mismo texto; lista de peticiones igual que la actual; «Conseguidas» y «Tocar»; pedir una que ya existe; sin cuenta pide iniciar sesión; con sesión la racha la da el servidor; **la fila de `song_requests` es idéntica a la de la actual**; voto al pedir una repetida; corazón; «La subo yo» y premio al publicar | ✅ 34/34; 0 errores de JavaScript |
| Prueba de que detecta fallos: puntos de racha con un punto de más y petición sin nombre | ✅ 6 comprobaciones fallaron; al restaurar, 34/34 |

## Bloque 7 · Herramientas musicales ✅ (tres partes: afinador; escalas y quintas; diccionario de acordes y arpegios)

Se hace en partes, como el bloque 6: **1) afinador**; 2) escalas, círculo de quintas y constructor de progresiones; 3) diccionario de acordes y arpegios. **El compositor pasa al bloque 11:** su botón «Escuchar» toca la progresión con la Banda (el motor de acompañamiento, unas 600 líneas), que llega en ese bloque; mientras, «Componer» se sigue abriendo en la app actual. Lo que aún no está en la v3 sigue abriéndose en la app actual.

### Primera parte · Afinador
**Cambios:**
- `app/src/features/tuner/pitch.ts`: traslado fiel del afinador de la actual, separado de la pantalla para poder probarlo: detector de tono McLeod (`detectPitchMPM`), las 11 afinaciones, cuerdas de guitarra y ukelele, La de referencia (415–466 Hz) y el seguimiento en tiempo real (mediana de 5 lecturas, la cuerda se mantiene hasta 4 lecturas seguidas de otra, verde que entra a ±4¢ y sale pasados ±7¢, atenuado al segundo de silencio y borrado a los 2,5 s).
- `app/src/ui/tools/TunerView.tsx`: pantalla «Afinador Neón» con el mismo aspecto: guitarra, ukelele y cromático, esfera con aguja, barra, cuerdas de referencia que suenan al pulsarlas, afinaciones alternativas y referencia. Guarda la afinación y la referencia en las mismas claves que la actual (`trasteo_tuning_v1`, `trasteo_tuner_ref_v1`), así que lo que cambies en una app lo ve la otra.
- `app/src/features/tuner/mic.ts` y `MicPermissionPopup.tsx`: permiso de micrófono como en la actual: explicación antes de pedirlo, «Ahora no» no vuelve a preguntar en la sesión, y si lo permites se enciende solo al entrar (`trasteo_mic_ok_v1`, compartida). El sonido se analiza en el dispositivo; no se graba ni se envía.
- Navegación: el botón de la cabecera, «Afinador» de la barra inferior y `?vista=afinador` abren ya el afinador de la v3, con su paso en el historial (Atrás vuelve a la lista). La barra inferior marca «Afinador» mientras está abierto.
- El anuncio simulado del afinador («Afinador de Pinza Snark ST-2») existe en el HTML de la actual pero **nunca se ve**: la actual solo enseña el anuncio de la lista. La v3 no lo incluye, así que se ve igual. *(Corregido: en el informe de la primera parte dije que lo había quitado a la espera de tu decisión; en realidad la actual ya lo tenía oculto.)*

**Límite de las pruebas:** el micrófono se ha probado con un micrófono simulado del navegador que «toca» notas generadas (con armónicos), no con una guitarra real. Falta probarlo en tu móvil con la guitarra; si notas que la aguja tiembla o tarda más que en la app actual, dímelo.

| Prueba | Resultado |
|---|---|
| Unitarias (`tests/tuner.test.ts`): el detector da **exactamente** lo mismo que el de la actual en 85 notas (41–1047 Hz, desafinadas entre −30 y +25¢), 84 señales con armónicos fuertes, silencio y ruido; las 11 afinaciones son las mismas; cuerdas, referencia y valores guardados inválidos; seguimiento: consejo «sube/baja», margen del verde, cambio de cuerda, cromático, silencio | ✅ 96/96 (188 en total) |
| Prueba de que detecta fallos (unitarias): umbral del detector al 80 % y margen del verde cambiados | ✅ falló; tuve que añadir las señales con armónicos fuertes porque al principio el cambio del umbral **no** se detectaba |
| **Navegador** (`tools/qa/v3-tuner.js`, escritorio e iPhone 13, micrófono simulado): 7 notas (La2 −20¢, La2 +2¢, Re3 +30¢, Mi4 −70¢, Sol4 en ukelele, La4 y Fa3 en cromático) se leen igual que en la actual (nota, consejo, cuerda resaltada, verde y frecuencia); notación Do Re Mi; apagar el micro; permiso («Ahora no», sin repetir en la sesión, botón Mic que lo recuerda); cuerdas de referencia en los tres modos; Drop D y La = 442 Hz compartidos en los dos sentidos; texto al pulsar una cuerda; botón de cabecera, barra inferior, `?vista=afinador`, «Volver» y Atrás del navegador | ✅ 43/43; 0 errores de JavaScript |
| Prueba de que detecta fallos (navegador): margen del verde, cambio de cuerda y rango de búsqueda alterados | ✅ 13 comprobaciones fallaron; al restaurar, 43/43 |
| Comparación visual (capturas, escritorio e iPhone 13, claro y oscuro) | ✅ igual; corregí un hueco de 14 px arriba (el del anuncio oculto de la actual) y que la barra inferior marcaba «Canciones» |
| Regresión | ✅ navegación 31/31 (ahora comprueba que «Afinador» abre el de la v3), canciones 56/56 idénticas, setlists 28/28, cuenta 46/46, subir canciones 54/54, peticiones 34/34, Ajustes idénticos y la app actual sin errores |

### Segunda parte · Escalas, círculo de quintas y constructor en bucle
**Cambios:**
- `app/src/music/scales.ts`: traslado fiel de escalas (5 tipos), el dibujo del mástil o teclado (guitarra, piano, ukelele y bajo), el círculo de quintas (dibujo, armaduras, relativas y acordes de la familia), los grados (`romanToChord`) y la detección de acordes de «Oír acorde» (cromagrama; confirma el acorde tras 8 lecturas iguales seguidas, como la actual).
- `app/src/ui/tools/ScalesView.tsx`: pantalla «Escalas y Quintas» con el mismo aspecto: tónica y tipo, instrumento, notas que suenan al pulsarlas, «Tocar» la escala, nota pedal («Drone»), círculo pulsable con modo mayor/menor (al pulsar una tonalidad cambia la escala a su pentatónica y suena el acorde), «Oír acorde» con el micrófono y el constructor en bucle de 4 acordes (casillas, acordes de la tonalidad, «Banda» cada 1,4 s, «Limpiar» con deshacer). Como en la actual, lo elegido se conserva al salir y volver mientras la app esté abierta.
- **Looper:** está dentro de esta pantalla en la actual y llega a la v3 con el bloque 9. Mientras, en su sitio hay un recuadro «Looper Pedal · Grabadora» con el botón «Abrir el looper (app actual)». Es la única diferencia visible.
- **Sonido de acordes como en la actual:** la app actual recuerda el último acorde abierto en la ventana de acorde (al empezar, Do) y, con guitarra, ese acorde suena con su digitación desde cualquier pantalla. La v3 no lo hacía; ahora sí (`playChordAudio` en `synth.ts`), también en el entrenador de la canción. Lo descubrió la prueba de sonido.
- «Oír acorde» avisa si no hay permiso de micrófono; la actual no decía nada.
- Navegación: botón de la cabecera (escritorio), «Útiles → Escalas y quintas» (móvil, que queda marcado) y `?vista=escalas`.

| Prueba | Resultado |
|---|---|
| Unitarias (`tests/scales.test.ts`): constantes iguales que la actual; `romanToChord` idéntico en 17 tonalidades (12 con sostenidos y 5 con bemoles) × 23 grados, en mayor y en menor (782 casos); notas de escalas, familias, relativas, cambio de modo, constructor y detección de acordes | ✅ 12/12 (200 en total) |
| **Navegador** (`tools/qa/v3-scales.js`, escritorio e iPhone 13): en 23 pasos (6 escalas e instrumentos, tocar, notas, 6 tonalidades del círculo, modos, familia y constructor) **el SVG, los textos y las notas que suenan** (frecuencia y momento, capturados de Web Audio) son iguales que en la actual, con el tema por defecto, con otro tema en oscuro y en Do Re Mi; «Banda»; «Limpiar» y «Deshacer»; nota pedal; «Oír acorde» con un micrófono simulado que toca un Do mayor; se conserva lo elegido; navegación; looper | ✅ 26/26; 0 errores de JavaScript |
| Prueba de que detecta fallos: trastes marcados, un acorde de la familia y el desplazamiento del constructor alterados | ✅ 6 comprobaciones de navegador y 2 unitarias fallaron; al restaurar, todo correcto |
| Comparación visual (capturas, escritorio e iPhone 13, claro y oscuro) | ✅ igual salvo el recuadro del looper |
| Regresión | ✅ afinador 43/43, navegación 31/31, canciones 56/56 idénticas, setlists 28/28, cuenta 46/46, subir canciones 54/54, peticiones 34/34, Ajustes idénticos y la app actual sin errores |

### Tercera parte · Diccionario de acordes y arpegios
**Cambios:**
- `app/src/music/arpeggioData.ts`: los 40 arpegios por ritmo y sus 6 categorías, **copiados literalmente** de `index.html` con un script (sin reescribirlos a mano).
- `app/src/music/arpeggios.ts`: traslado fiel de `prefRoot`, `getChordBassStrings`, `arpStepTargets`, la tablatura (`buildArpeggioTabHtml`, mismo HTML) y las notas de «Escuchar» (`playRhythmArpeggio`: el patrón dos veces y «Lento» a 1,6 veces el tiempo).
- `app/src/ui/tools/ChordExplorerModal.tsx`: ventana «Diccionario Panorámico de Acordes» con el mismo aspecto. Pestaña «Acordes»: diagrama, nombre y notas del acorde elegido, «Golpe» y «Arpegio», las formas de tocarlo con guitarra, y la cuadrícula de 24 acordes en guitarra, bajo, piano o ukelele con tamaños S/M/L. Pestaña «Arpegios por Ritmo»: acorde base, categorías, «Lento/Normal» y las tarjetas con mano derecha, tablatura y «Escuchar». Como en la actual, lo elegido se conserva al cerrar y volver a abrir mientras la app esté abierta.
- Se abre con el botón de la cabecera (escritorio), «Útiles → Diccionario de acordes» (móvil) y `?vista=diccionario` (la dirección vuelve a la de inicio, como en la actual). Se cierra con la X, con Escape o pulsando fuera.
- **Faltaba en la v3 desde el bloque 5:** el botón «Acordes» de los controles de la canción, que abre este diccionario. Ya está.
- `Modal.tsx`: margen exterior configurable (este diccionario usa el de la actual, más ancho en escritorio).
- El enlace de la pestaña «Arpegios» de Aprende al diccionario llegará con Aprende (bloque 8).

| Prueba | Resultado |
|---|---|
| Unitarias (`tests/arpeggios.test.ts`): los 40 arpegios y las categorías son idénticos a los de la actual; la lista de 24 acordes y los nombres preferidos; para 42 acordes × 40 arpegios, bajos, pasos, **tablatura (HTML idéntico)** y notas que suenan en normal y lento (3.360 casos) iguales que la actual | ✅ 3/3 (203 en total) |
| **Navegador** (`tools/qa/v3-dictionary.js`, escritorio e iPhone 13): en 25 pasos (elegir acordes y formas, «Golpe», «Arpegio», instrumentos, tamaños, pestaña de arpegios, acorde base, categorías, «Lento», «Escuchar») **los SVG, los textos, la selección y las 80 notas que suenan** (frecuencia y momento) son iguales que en la actual, con el tema por defecto, con violeta + oscuro + zurdos + Do Re Mi, y con océano y piano como instrumento; los 40 arpegios en «Todos»; abrir desde la cabecera, «Útiles», el botón «Acordes» de la canción y `?vista=diccionario`; cerrar con X, Escape y fuera; se conserva lo elegido | ✅ 25/25; 0 errores de JavaScript |
| Prueba de que detecta fallos: tiempo de «Lento» y separación de la cuadrícula S alterados | ✅ 1 unitaria y 6 comprobaciones de navegador fallaron; al restaurar, todo correcto |
| Comparación visual (capturas con el estilo real, escritorio e iPhone 13, claro y oscuro, las dos pestañas) | ✅ igual |
| Regresión | ✅ afinador 43/43, escalas 26/26, navegación 31/31 (ahora comprueba que la cabecera abre el diccionario de la v3), canciones 56/56 idénticas (ajusté la prueba: con el nuevo botón «Acordes» había dos botones con ese nombre), setlists 28/28, cuenta 46/46, subir canciones 54/54, peticiones 34/34, Ajustes sin errores y la app actual sin errores |

## Bloque 8 · Aprende ✅ (dos partes: Camino, Teoría y Oído; Ritmos, Cambios y recordatorio diario)

### Primera parte · Camino, lecciones de teoría y entrenador de oído
**Cambios:**
- `app/src/features/learn/learnData.ts`: las 9 lecciones (español e inglés), el camino de 6 niveles y 28 pasos, los niveles de inicio y los datos del entrenador de oído, **copiados literalmente** de `index.html` con `app/scripts/extract-learn.cjs`.
- `app/src/features/learn/learn.ts`: traslado fiel de la lógica: idioma de las lecciones, lección completada, mástil SVG de las lecciones, notas de «Escuchar…», camino (pasos superados, desbloqueo, nivel de inicio), entrenador de oído (preguntas, notas, respuestas, mejor racha, subir de nivel), historial de práctica y logros.
- `app/src/features/learn/micDetect.ts`: el ejercicio con micrófono de cada lección, igual que la actual: una nota por autocorrelación (5 lecturas seguidas) o un acorde por cromagrama frente a 10 acordes de control (3 lecturas seguidas). El sonido se analiza en el dispositivo.
- `app/src/ui/learn/LessonsModal.tsx`: ventana «Aprende» con el mismo aspecto y las mismas 6 pestañas.
  - **Camino:** «¿Cuál es tu nivel?», «Cambiar nivel», pasos bloqueados con su aviso; un paso de lección abre la lección y uno de oído abre el entrenador en su modo.
  - **Teoría:** lista con progreso; cada lección con su texto, mástil que suena al tocarlo, botones «Escuchar…» y progresiones, ejercicio con micrófono y la pregunta para quien no tiene la guitarra a mano.
  - **Oído:** intervalos, tipos de acorde y notas en la tonalidad; «Repetir», «Más despacio»; cada 10 aciertos seguidos sube de nivel; 5 seguidos superan el paso del camino y cuentan para el reto semanal (con sesión, se envía como en la actual).
  - **Arpegios:** cierra Aprende y abre el diccionario en «Arpegios», como la actual.
  - **Ritmos y Cambios** se abrían todavía en la app actual (ya en la v3 desde la segunda parte). Los pasos del camino que son juegos (Salto y Mástil) abren el juego en la app actual con su meta (bloque 9).
- `app/src/ui/badgeUnlock.ts`: la insignia desbloqueada a pantalla completa con confeti y sonido (p. ej. «Teoría básica» al acabar las 9 lecciones).
- `app/src/features/progress/usageMinutes.ts`: **faltaba en la v3:** la app actual guarda la fecha de alta y suma un minuto de uso por cada minuto con la app visible (cuenta para el perfil, el logro «Diez horas» y la gráfica de práctica). La v3 ya lo hace. El envío de los minutos al servidor llega con el perfil (bloque 9); mientras, la app actual los envía al abrirla.
- Navegación: cabecera, «Aprende» de la barra inferior (queda marcada mientras está abierta), «Juegos → Entrenador de oído» y `?vista=aprende[-pestaña]` abren la v3; «Atrás», la X, Escape y pulsar fuera la cierran.
- `index.html` (+2 líneas): nueva dirección `?vista=camino-N` para que la v3 abra en la app actual el paso N del camino cuando es un juego.
- El diccionario (`ChordExplorerModal`) puede abrirse en una pestaña concreta.

| Prueba | Resultado |
|---|---|
| Unitarias (`tests/learn.test.ts`, `tests/learnMic.test.ts`): datos idénticos; lecciones en español, inglés y otro idioma; mástil SVG de las 9 lecciones en dos notaciones y zurdos; notas de «Escuchar»; lección completada y sus avisos; camino en 8 estados; 300 preguntas de oído (notas normales y despacio); respuestas, racha, subir de nivel e historial; logros; minutos de uso; detección de nota y cromagrama comparados con la actual con señales sintéticas | ✅ 14 nuevas (217 en total) |
| **Navegador** (`tools/qa/v3-learn.js`, escritorio e iPhone 13): en 60 pasos (nivel, camino, lecciones, mástil, «Escuchar», progresiones, pregunta, oído en los 3 modos con el mismo azar) **la pantalla, los avisos y las 152 notas que suenan** son iguales que en la actual, con el tema por defecto y con violeta + oscuro + zurdos + Do Re Mi; lo guardado es idéntico; insignia «Teoría básica»; micrófono simulado con una nota (Sol) y un acorde (Do) completa la lección igual; navegación y puentes con la app actual | ✅ 37/37; 0 errores de JavaScript |
| Prueba de que detecta fallos: tiempo de «Más despacio» y color de la respuesta fallada alterados | ✅ 1 unitaria y la comparación del navegador fallaron; al restaurar, todo correcto |
| Comparación visual (capturas con el estilo real, escritorio e iPhone 13, claro y oscuro: Camino, Teoría, una lección y Oído) | ✅ igual (el fondo difiere por los paneles de inicio del bloque 9) |

| Regresión | ✅ navegación 31/31 (ahora comprueba que «Aprende» abre el de la v3), canciones 56/56 idénticas, setlists 28/28, afinador 43/43, escalas 26/26, diccionario 25/25, cuenta 46/46, subir canciones 54/54, peticiones 34/34, Ajustes sin errores y la app actual sin errores |

**Diferencias con la actual:** ninguna visible en Aprende. Fuera de la ventana, el fondo de la pantalla principal aún no tiene los paneles «Tu rutina de hoy» y «Reto semanal» (bloque 9).

### Segunda parte · Ritmos, Cambios en un minuto y recordatorio diario
**Cambios:**
- `app/src/features/learn/rhythmData.ts`: los 6 estilos, los 42 ritmos y las 16 parejas de acordes, **copiados literalmente** de `index.html` con `app/scripts/extract-learn.cjs`.
- `app/src/features/learn/rhythms.ts`: traslado fiel de la demostración (qué golpe y qué cuerdas suenan en cada paso y cuándo), la rejilla de acentos, la mano animada, los niveles y la gráfica de «Cambios», el guardado de récords e historial y la rutina del día (solo datos; su panel llega con el bloque 9).
- `app/src/audio/synth.ts`: la percusión de los ritmos (caja, charles y golpe apagado) y el clic de la cuenta atrás, iguales que en la actual.
- `app/src/ui/learn/RhythmsTab.tsx`: pestaña **Ritmos**: estilos, tarjetas con compás, tempo y acordes, «Escuchar» (ilumina cada casilla y mueve la mano), consejo, y «Practicar (Salto)» / «Tocar (Mástil)», que abren esos juegos en la app actual con el ritmo elegido (los juegos llegan en el bloque 9).
- `app/src/ui/learn/ChangesTab.tsx`: pestaña **Cambios en un minuto**: modos «Me escucha» (micrófono) y «Toque», 16 parejas con su récord, diagramas que suenan, cuenta atrás con clic, contador, barra de tiempo, resultado con nivel, «Otra vez», «Cancelar», récord con aviso y gráfica de los últimos intentos. Sin permiso de micrófono pasa al modo «Toque», como la actual. Cambiar de pestaña o cerrar Aprende cancela el minuto y para la demostración.
- `app/src/features/progress/reminder.ts` y Ajustes: **recordatorio diario** con su interruptor y hora, en el mismo sitio que en la actual. Pide permiso de notificaciones, guarda en `trasteo_reminder_v1`, deja la copia para el service worker de la app (aviso en segundo plano) y, con la app abierta, avisa a la hora elegida si hoy aún no has practicado 5 minutos.
- `index.html` (+1 línea): nueva dirección `?vista=ritmo-salto-<id>` / `ritmo-mastil-<id>` para que la v3 abra esos juegos con el ritmo elegido.
- `tests/legacy.ts`: la app actual también se carga con la percusión y los temporizadores simulados para comparar la demostración.

| Prueba | Resultado |
|---|---|
| Unitarias (`tests/rhythms.test.ts`): datos idénticos; demostración de **los 42 ritmos** (más de 3.000 notas y golpes con su momento y volumen) y sus temporizadores iguales a `playRhythmDemo`; rejilla y mano de todos los ritmos con el mismo HTML; niveles y gráfica de «Cambios»; guardado de récord e historial; rutina del día; recordatorio (hora, cuándo avisa, copia para el service worker) | ✅ 9 nuevas (226 en total) |
| **Navegador** (`tools/qa/v3-rhythms.js`, escritorio e iPhone 13): Ritmos en los 6 estilos con dos combinaciones de ajustes; «Escuchar» de 3 ritmos con **las mismas notas y golpes, las mismas casillas iluminadas y la misma mano**; cambiar de pestaña para la demostración; «Practicar (Salto)» y «Tocar (Mástil)» abren el juego igual que en la actual; «Cambios» en modo Toque con reloj simulado (26 pasos: cuenta atrás con clics, 7 cambios, récord, «Otra vez», cancelar, cambiar de pestaña) con la misma pantalla, avisos y datos; micrófono simulado con Do y Sol alternando (**la actual cuenta 40 cambios y la v3 40**); sin micrófono, mismo aviso y modo Toque; recordatorio (activar, hora, desactivar) igual, también la copia para el service worker; navegación | ✅ 40/40; 0 errores de JavaScript |
| Prueba de que detecta fallos: volumen del rasgueo hacia arriba, clic de la cuenta atrás y aviso del recordatorio alterados | ✅ 1 unitaria y 4 comprobaciones del navegador fallaron; al restaurar, todo correcto. (El volumen solo lo detecta la prueba unitaria: la del navegador compara notas y momentos.) |
| Comparación visual (capturas con el estilo real, escritorio e iPhone 13, claro y oscuro: Ritmos, Cambios con récord y Cambios en marcha) | ✅ igual (el fondo difiere por los paneles de inicio del bloque 9) |
| Regresión | ✅ Aprende 37/37 (ahora comprueba que «Ritmos» se queda en la v3), navegación 31/31, canciones idénticas, setlists 28/28, afinador 43/43, escalas 26/26, diccionario 25/25, cuenta 46/46, subir canciones 54/54, peticiones 34/34, Ajustes sin errores (el recordatorio aparece en el mismo sitio y con el mismo aspecto) y la app actual sin errores |

**Diferencias con la actual:**
- En el móvil, al elegir un estilo de ritmo que estaba medio oculto, la fila de estilos se queda donde estaba; en la actual vuelve al principio y el estilo elegido deja de verse. Es un detalle de uso, no cambia el aspecto.
- Desde la v3, «Practicar (Salto)» y «Tocar (Mástil)» abren el juego en la app actual y su dirección muestra `?vista=salto` o `?vista=mastil`.
- La rutina del día («Tu rutina de hoy») se marca igual que en la actual, pero su panel llega con el bloque 9.

## Detector de acordes por micrófono para un juego tipo Guitar Hero (21/12/2026) ✅ (módulo; sin pantalla todavía)
Adelanto de la Fase 3 (reconocimiento musical) pedido por el usuario: `app/src/audio/ChordDetector.ts` y su ejemplo de integración. Resultados reales (ver CHANGELOG):
- Grabaciones originales de guitarra (Meta Steel Guitar, CC0, 3 intensidades, afinada y +20 cents, con y sin ruido): 16/16 rasgueos detectados en las 12 combinaciones, sin duplicados, momento del rasgueo con 17-33 ms de error, confirmación 133-250 ms después; 0 falsos positivos en 336 combinaciones «toco X, el juego espera Y»; 0 aciertos con ruido fuerte y palmas. Acorde correcto ≥ 0,85, margen sobre el rival ≥ 0,11.
- Chromium (AnalyserNode real, micrófono simulado): 64/64.
- No probado: micrófono y guitarra reales, móviles e iOS (latencia de entrada, desbloqueo). Hay que calibrar `latencyOffsetMs` en cada dispositivo.
- **En uso desde el 21/12/2026: «Destreza en el Mástil»** (el juego tipo Guitar Hero, en la app clásica) reconoce con él los acordes en modo acordes. `chord-detector.js` se genera desde el mismo `ChordDetector.ts` (`tools/legacy/build-chord-detector.mjs`, comprobado por `tests/legacyChordDetector.test.ts`). `tools/qa/legacy-mastil-mic.js` 9/9: 10/10 acordes del juego en su carril, los de fuera como fallo, 0 carriles equivocados (el método anterior: 5). Además, con micrófono, una nota ya no se da por fallada antes de que llegue la decisión del micrófono. Sin probar con guitarra real.

## v3 en la raíz: sustitución de la app actual (21/12/2026) ✅
Pedido por el usuario. La v3 pasa a `https://kgonzalez0092.github.io/Trasteo/`; la app anterior queda entera en `/Trasteo/clasica/` y la v3 la abre para lo que todavía no tiene (ver CHANGELOG). Se monta con `tools/deploy/build-site.mjs`; el flujo de Pages compila la v3 con `TRASTEO_BASE=/Trasteo/` y `VITE_CLASSIC_PATH=/Trasteo/clasica/`. Las pruebas de regresión siguen usando la disposición anterior (v3 en `/Trasteo/v3/`, app anterior en `/Trasteo/`).
- `tools/qa/site-switch.js` 36/36: raíz = v3 con manifiesto y service worker; `?vista=afinador` se queda en la v3 y `salto`, `mastil`, `cancion`, `ajustes`, `setlists` y `?pro=` van a la clásica; `/v3/` redirige; los 4 puentes nuevos; la clásica usa el manifiesto y el service worker de la raíz; «Volver a Trasteo»; favoritas compartidas; sin conexión funcionan las dos; un usuario con el service worker antiguo pasa a la v3 y se borra la copia antigua; sin errores de JavaScript.
- Pendiente por el usuario: añadir `https://kgonzalez0092.github.io/Trasteo/clasica/` a las Redirect URLs de Supabase (si no, Google y la recuperación de contraseña desde la clásica vuelven a la raíz, que reenvía a la clásica).

## Sonido de guitarra real en Ritmos, «Cómo tocarla» y arpegios (21/12/2026) ✅
- Muestras «Meta Steel Guitar» (Meta Open Sound, CC0 1.0, licencia leída en su repositorio): 60 notas, ≈ 770 KB,
  carga diferida. Motor `app/src/audio/guitar.ts` con cuerda real por nota, resonancia hasta volver a tocar la cuerda,
  apagado con ✕, humanización y guitarra sintetizada de respaldo sin conexión.
- Pruebas: `tests/guitar.test.ts`; `tools/qa/v3-guitar-audio.js` 39/39 (salida grabada: notas del acorde en cada
  tramo, sin saturar; mutación del desplazamiento de muestras: 6 fallos); v3-rhythms 44/44, v3-dictionary 25/25,
  v3-feedback 39/39. Sin probar en un altavoz real: lo valora el usuario.

## Micrófono en la app actual y Salto con guitarra (21/12/2026) ✅
- La sensibilidad del micrófono se aplica también en la app actual, donde siguen los juegos. Ajuste compartido con la v3.
- Salto «Palmas o guitarra»: detección de rasgueos por subida de energía. `tools/qa/legacy-mic.js` 13/13 (antes del cambio
  el rasgueo fuerte daba 4/16 y el flojo 2/16). Sin probar con guitarra real: lo confirma el usuario.

## Bloque 9: «Destreza en el Mástil» en la v3 (21/12/2026) ✅
- El juego tipo Guitar Hero ya es nativo en la v3 (ver CHANGELOG). Archivos: `app/src/features/games/{mastil,mastilMic,scores,songContext}.ts`,
  `app/src/ui/games/MastilView.tsx`; cambios en `App.tsx`, `SongView.tsx`, `DailyPanels.tsx`, `LessonsModal.tsx`, `RhythmsTab.tsx`, `nav/legacy.ts`, `audio/synth.ts`.
- Pruebas: `tests/mastil.test.ts` 9/9 contra el código de la clásica (mutación: 3 fallos); `tools/qa/v3-mastil.js` 55/55 en escritorio
  e iPhone 13 (mutación del detector: 4 fallos); capturas iguales a la clásica (controles con el mismo tamaño y posición; la zona de juego mide 6 px menos de alto en el móvil).
- Diferencias conscientes: sin el anuncio simulado; Salto, el ranking y las tareas de clases y grupos (`ct-style`) siguen en la clásica.
- Sin probar con una guitarra real. Visto en la prueba: un acorde que sigue sonando puede volver a dispararse una vez (igual en la clásica).

## Bloque 9, primera parte completa: rutina de hoy y reto semanal (21/12/2026) ✅
- Paneles de la lista trasladados con el mismo marcado y estado. `tools/qa/v3-panels.js` 106/106 en escritorio e iPhone 13,
  con el reloj fijado en tres semanas (retos con «subir», «rutina 3 días» y «oído»; lunes, jueves y domingo): mismo texto en
  las dos apps con 4 estados guardados, lo que se hace en la v3 lo lee igual la actual, el tercer día de rutina supera la
  prueba igual que la actual, Salto/Mástil/ranking se abren en la actual con el ritmo o estilo del reto, y los paneles se
  ocultan al buscar. Mutación (días que quedan y tarea de canción): 42 comprobaciones fallan.
- Puente: las pruebas de Salto y Mástil y el ranking siguen en la app actual hasta que se trasladen (resto del bloque 9).

## Bloque 9, primera entrega (21/12/2026) ✅
- «¿Qué puedo tocar?» nativo en la v3 y botón «Mi tono» en la canción, comparados con la app actual: `tools/qa/v3-playable.js`
  112/112 (escritorio e iPhone 13): texto de la ventana idéntico en 6 pasos y acordes guardados iguales; misma
  recomendación de tono en 12 combinaciones de tesitura y canción, y «Aplicar» deja la canción igual; con micrófono
  simulado (barrido Do3–Do5) las dos apps miden una tesitura a ±1 semitono, y con una nota fija dan el mismo aviso.
- Sensibilidad del micrófono (pedido del usuario): ganancia ×3 por defecto en la v3, ajustable en Ajustes. Unitarias: una
  cuerda a RMS 0,003 no se detecta sin ganancia y sí con ×3, en el mismo tono; el ruido de fondo sigue sin dar notas.
  Sin probar con una guitarra real: lo debe confirmar el usuario.
- PRO de pruebas con cinco toques (app actual y v3): `v3-pro-test.js` 32/32.

## PRO de pruebas desde Ajustes (21/12/2026) ✅
Pedido por el usuario («Permíteme activar el modo pro desde ajustes de momento»). El interruptor de Ajustes solo activa el PRO
sin pagar en dispositivos marcados con `?modo-pruebas=1`; en los demás sigue abriendo el pago. Así el resto de usuarios no
puede activarlo gratis desde Ajustes mientras Stripe sigue en modo real. Las dos apps comparten el estado.
- Pruebas: `tools/qa/v3-pro-test.js` 26/26; unitarias 237 pasan / 3 omitidas; smoke-v2 sin errores; v3-auth 46/46; v3-nav 31/31;
  v3-settings: claro idéntico, oscuro solo con los colores autorizados.
- Limitación: el PRO de pruebas es local de cada dispositivo (como en la app actual); hay que activarlo en cada móvil o navegador.

## Mejoras pedidas por el usuario (21/12/2026) ✅

**Objetivo.** Cuatro peticiones tras probar la v3: (1) en el Modo Bolo no se podía cambiar la velocidad del auto-scroll; (2) en modo oscuro algunos textos sobre fondo blanco no se leían, y todo se veía del mismo negro; (3) en «Ritmos» se oía la percusión pero no los acordes; (4) sugerir un ritmo y un arpegio según la etiqueta de la canción, dentro de la canción.

**Cambios.**
1. *Velocidad en el Modo Bolo.* El Modo Bolo abre la pantalla completa, que oculta la cabecera donde están «−»/«+». La barra flotante solo tenía letra, tono, play y salir (igual en la app actual). Ahora tiene una fila «Velocidad − 1.0x +» (0,25x a 3x, en pasos de 0,25, guardada en `trasteo_prefs_v1`). Archivo: `app/src/ui/song/SongView.tsx`.
2. *Modo oscuro.* Auditoría de contraste en 12 pantallas × 2 tamaños: había texto blanco sobre blanco (tarjetas de canción en escritorio, contraste 1:1), pasos bloqueados del camino ilegibles (1,04:1, también en la app actual), acordes en `amber-800` sobre negro (2,8:1), pestañas y celdas crema con texto blanco. `app/src/ui/styles/dark-theme.css` (nuevo, solo con `body.dark-mode`): capas `#0d0c0b / #171513 / #211e1b`, cabecera con degradado y borde del color de acento, tarjetas de canción con borde de color, etiquetas en 6 colores (`data-tone`, `app/src/ui/tagTone.ts`), tintes del color de acento y de color (verde, rosa, azul, violeta) para los fondos claros, y textos `*-700/800/900` en tonos claros. Resultado: 0 textos con contraste < 3:1 en las 24 capturas (antes: entre 4 y 32 por pantalla). El modo claro no cambia.
3. *Acordes en Ritmos.* Medido: con la respuesta de un altavoz de móvil (paso alto de 800 Hz, 24 dB/oct), la onda triangular dejaba los acordes entre −5 y +9 dB respecto a la percusión según el ritmo. `playPluckedString` (`app/src/audio/synth.ts`) sintetiza una cuerda pulsada (Karplus-Strong, sin samples ni licencias): los acordes quedan entre +15 y +31 dB, con el mismo volumen total (RMS ×0,9) y el mismo pico. Se usa en Ritmos y en «Cómo tocarla»; el resto de la app sigue con el sonido de la actual hasta la Fase 4.
4. *«Cómo tocarla».* `app/src/features/song/suggest.ts`: 37 reglas etiqueta → ritmo de Aprende + arpegio del diccionario (sin tildes ni mayúsculas, busca dentro de la etiqueta, la más concreta gana: «pop rock» → rock). `app/src/ui/song/SongSuggestions.tsx`: tarjeta en la columna de la canción con la rejilla del ritmo y la tablatura del arpegio, «Escuchar con sus acordes» (hasta 4 acordes de la canción), «Ver en Ritmos» y «Ver en el diccionario» (abren la ficha a la vista). Sin etiqueta de estilo: rasgueo universal + p-i-m-a, marcado como «sugerencia general». Se oculta en pantalla completa.

**Pruebas.** Unitarias: `tests/pluck.test.ts` (tono correcto de la cuerda y audibilidad en los 41 ritmos con acordes) y `tests/suggest.test.ts` (6 pruebas). Navegador: `tools/qa/v3-feedback.js` 38/38 en escritorio e iPhone 13 (velocidad medida: 87 px en 2 s a 2x frente a 22 px a 0,5x; tono real de las cuerdas por autocorrelación; navegación a las fichas; contraste). Comprobación de que detecta fallos: con «+» roto y las etiquetas ignoradas fallan 12 comprobaciones. `tools/qa/v3-rhythms.js` adaptada para medir el tono de la cuerda pulsada y compararlo con las notas de la app actual.

**Regresión.** 234 pruebas unitarias; v3-rhythms 39/39, v3-learn 37/37, v3-nav 31/31, v3-setlists 28/28, v3-tuner 43/43, v3-scales 26/26, v3-dictionary 25/25, v3-songs todo «igual», v3-auth 46/46, v3-contrib 54/54, v3-requests 34/34, smoke-v2 sin diálogos ni errores. v3-settings: modo claro idéntico a la app actual; en oscuro solo difieren los 6 colores del tema nuevo (fondo del panel y bordes), que es el cambio pedido. Encontrado y corregido durante las pruebas: la regla nueva del modo oscuro quitaba el color al botón central de la barra inferior (ahora lo comprueba v3-feedback, 39/39).

**Pruebas que fallaban por la fecha, no por la app.** El 21/12/2026 empieza una semana cuyo «Reto semanal» es «Sube una canción o versión»: al publicar, su aviso tapa al de «Versión publicada» o al del premio de la petición (la app actual hace lo mismo). v3-contrib y v3-requests registran ahora todos los avisos mostrados tras publicar en lugar de leer solo el último.

Comparación visual: `docs/fase-1/modo-oscuro-antes-ahora.png`.

**Diferencias con la app actual.** Las cuatro son cambios pedidos: la app actual sigue sin velocidad en el Bolo, con el modo oscuro anterior y con la onda triangular, porque será sustituida por la v3.

## Arreglo H8 · Tablas de setlists y notas (preparado, sin ejecutar en producción)
Ver [h8-setlists-notas.md](h8-setlists-notas.md). SQL con RLS probado en PostgreSQL (10/10). **Hallazgo:** crear las tablas sin más habría hecho perder la transposición por canción de las setlists (reproducido en el navegador). Por eso incluye un parche de 7 líneas en `index.html` que **debe publicarse antes** de ejecutar el SQL.

## Pruebas ejecutadas de los bloques 1 y 2 (resultados reales)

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
**B14 (scraper de LaCuerda): resuelto por decisión tuya (19/12/2026).** El workflow `Sincronizar canciones a Supabase` está desactivado en GitHub (ya no se ejecutará los lunes) y se han borrado `.github/workflows/sync_lacuerda.yml`, `sync_lacuerda_supabase.py` y `requirements.txt` (solo los usaba el scraper). Las 10 canciones que ya importó se quedan como están (decisión tuya, 19/12/2026). El secreto `DATABASE_URL` ya está borrado.

**Secreto `DATABASE_URL`: borrado por ti (19/12/2026).**

B1 (eliminar cuenta) y B19 (avisos de sincronización) están corregidos en la v3 (bloque 6); en la app actual siguen abiertos, igual que el resto, a la espera de tus decisiones. Ver [03-riesgos-y-plan.md §2-3](../fase-0/03-riesgos-y-plan.md).

## Bloqueos y decisiones pendientes
1. ✅ **Vista previa publicada (19/12/2026)** en https://kgonzalez0092.github.io/Trasteo/v3/ con `.github/workflows/pages.yml` (Pages con origen «GitHub Actions»). Comprobado en la web real: la app actual es idéntica a `main/index.html`, la v3 carga y Ajustes funciona (escritorio e iPhone 13, 0 errores); la documentación del repositorio ya no se publica.
2. **H8:** el parche de `index.html` ya está publicado (PR #13); falta ejecutar el SQL. Pasos en [h8-setlists-notas.md](h8-setlists-notas.md).

## Instrucciones para continuar
```bash
cd app
npm ci
npm test            # pruebas, incluidas las de equivalencia con ../index.html
npm run dev         # vista previa en http://localhost:5173/Trasteo/v3/
# Web publicada (v3 en la raíz y clásica en clasica/):
TRASTEO_BASE=/Trasteo/ VITE_CLASSIC_PATH=/Trasteo/clasica/ npm run build && node ../tools/deploy/build-site.mjs ../_site
npm run build
# Opcional, equivalencia con canciones reales:
TRASTEO_CATALOG_JSON=/ruta/catalogo.json npm test
```
**Siguiente:** bloque 9: juegos (Salto, Mástil y los demás), looper, «Mi tono», perfil, ranking, logros y los paneles de inicio «Tu rutina de hoy» y «Reto semanal».
