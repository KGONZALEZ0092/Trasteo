# tools/qa · Pruebas de regresión de la app actual

`smoke-v2.js` abre `index.html` en Chromium (escritorio 1366×900 e iPhone 13) con Supabase **simulado**
(3 canciones, una oculta y con HTML malicioso) y comprueba:

- que las 224 funciones llamadas desde `onclick` (`handlers.txt`) existen;
- que el catálogo carga y que la canción oculta no se muestra ni ejecuta HTML;
- que se abren sin errores todas las vistas, los modales y los controles principales de la canción;
- que no hay errores de JavaScript en la consola.

No prueba el audio audible, el micrófono ni el Supabase real.

```bash
npm i --no-save playwright @supabase/supabase-js@2
node tools/qa/smoke-v2.js
```

Para regenerar `handlers.txt` después de cambiar el HTML:

```bash
grep -o 'onclick="[a-zA-Z]*(' index.html | sed 's/onclick="//;s/($//' | sort -u > tools/qa/handlers.txt
```

## v3-settings.js · Ajustes de la v3 frente a la app actual

Compara el modal de Ajustes de `app/` con el de `index.html` (medidas, colores, claro/oscuro, escritorio e
iPhone 13) y comprueba que las preferencias pasan de una versión a otra en los dos sentidos. Como el CDN de
Tailwind no es accesible en el entorno de pruebas, primero se genera el CSS de `index.html` con el Tailwind 3
local y la misma configuración de colores:

```bash
(cd app && npm run build)
npm i --no-save playwright @supabase/supabase-js@2 @fortawesome/fontawesome-free@6.4.0
# tailwind.config.cjs: content ['index.html'] y colors.amber → rgb(var(--ac-N) / <alpha-value>)
(cd app && npx tailwindcss -c /ruta/tailwind.config.cjs -i /ruta/in.css -o /ruta/legacy-tw.css)
LEGACY_TW_CSS=/ruta/legacy-tw.css OUT=/ruta/capturas node tools/qa/v3-settings.js
```

## v3-songs.js · Lista y canción de la v3 frente a la app actual

Con Supabase simulado, compara el orden de la lista y de una búsqueda, y el texto de 4 canciones línea a línea
(acordes y letra) en 7 estados seguidos. No necesita el CSS de Tailwind.

```bash
(cd app && npm run build)
OUT=/ruta/capturas node tools/qa/v3-songs.js
```

## v3-songs.js y v3-setlists.js · Lista, canción, setlists y Modo Bolo

Comparan la v3 (`app/dist`) con `index.html` en escritorio e iPhone 13, con Supabase simulado (`lib.js`
sirve ambas versiones en `http://app.local`). `v3-songs.js`: orden de la lista y texto de las canciones en
7 estados. `v3-setlists.js`: diagramas, setlists en los dos sentidos, tono por setlist, Modo Bolo y auto-scroll.
`v3-nav.js`: barra inferior y cabecera (puente con la app actual), compartir, notas, etiquetas, copiar y denunciar.
`v3-auth.js`: cuenta e inicio de sesión con Supabase simulado en memoria (`supa-mock.js`): entrar, fusión con la nube,
sesión compartida con la app actual, cerrar sesión, eliminar cuenta y aviso si faltan las tablas de H8.
`v3-contrib.js`: subir canciones y versiones (las filas enviadas se comparan con las de la app actual), importador y votos.
`v3-requests.js`: peticiones de canciones, racha diaria y barra de inicio, comparadas con la app actual.
`v3-tuner.js`: afinador con un micrófono simulado (Chromium lee un WAV generado como entrada de audio). Se sirve en
`https://app.local` porque sin contexto seguro no hay micrófono, y bloquea los service workers.
`v3-scales.js`: escalas, círculo de quintas y constructor. Compara el SVG, los textos y las notas que suenan (captura
`v3-learn.js`: Aprende (Camino, Teoría y Oído). Compara la pantalla, los avisos, las notas que suenan y lo guardado con la app actual en 60 pasos (el oído con el mismo azar en las dos apps), la insignia, el ejercicio con micrófono simulado (una nota y un acorde) y la navegación. Tarda unos 15 minutos; `ONLY=1` hace solo la comparación en escritorio.
`v3-dictionary.js`: diccionario de acordes y arpegios. Compara los SVG, los textos, la selección y las notas que suenan con la app actual en 25 pasos y tres combinaciones de ajustes, y comprueba cómo se abre y se cierra (cabecera, «Útiles», botón «Acordes» de la canción, `?vista=diccionario`).
los osciladores de Web Audio en las dos apps); «Oír acorde» con un acorde simulado por el micrófono.

```bash
(cd app && npm run build) && node tools/qa/v3-setlists.js
```

## v3-rhythms.js · Ritmos, Cambios en un minuto y recordatorio diario

Compara con la app actual (escritorio e iPhone 13) la pestaña «Ritmos» (6 estilos, demostración: notas,
golpes, casillas iluminadas y mano), los botones de práctica, «Cambios en un minuto» en modo Toque con el reloj
del navegador simulado, el modo micrófono con un micrófono simulado que alterna Do y Sol (tarda unos 2 minutos;
`SKIP_MIC=1` lo omite), la falta de permiso de micrófono y el recordatorio diario de Ajustes.

```bash
(cd app && npm run build) && node tools/qa/v3-rhythms.js
```

## legacy-mic.js · Salto con micrófono y sensibilidad (app actual)
Micrófono simulado con rasgueos de guitarra, palmas y silencio: un golpe por cada uno, con el mismo retraso. Comprueba
también que el selector de sensibilidad de Ajustes amplifica la entrada y lo comparte con la v3.

```
node tools/qa/legacy-mic.js
```

## v3-panels.js · «Tu rutina de hoy» y «Reto semanal»
Escritorio e iPhone 13 con el reloj fijado (`page.clock`) en semanas con retos distintos. Compara el texto de los dos
paneles con la app actual, lo que guarda la v3, el tercer día de rutina, los enlaces a la app actual y el ocultado al buscar.

```
(cd app && npm run build) && node tools/qa/v3-panels.js
```

## v3-playable.js · «¿Qué puedo tocar?» y «Mi tono»
Escritorio e iPhone 13, en https://app.local con micrófono simulado (WAV). Compara con la app actual el texto de
«¿Qué puedo tocar?» paso a paso, la recomendación de «Mi tono» y su «Aplicar», y la medición de la tesitura.

```
(cd app && npm run build) && node tools/qa/v3-playable.js
```

## v3-pro-test.js · PRO de pruebas desde Ajustes
Escritorio e iPhone 13. Sin marca, el interruptor de la app actual abre el pago y la v3 no muestra el interruptor; con
`?modo-pruebas=1` las dos apps activan y desactivan el PRO y lo comparten; `?modo-pruebas=0` quita la marca.

```
(cd app && npm run build) && node tools/qa/v3-pro-test.js
```

## v3-guitar-audio.js · Guitarra con muestras reales (Ritmos, «Cómo tocarla»)
Escritorio e iPhone 13. Graba lo que llega a la salida del contexto de audio y, con el registro de notas de la
guitarra (`window.__trasteoGuitar`), comprueba con un cromagrama que en cada tramo de acorde se oyen sus notas, que
no satura, que cambiar de pestaña corta lo programado y que las muestras se descargan una vez. Repite todo sin
muestras (descarga bloqueada) para la guitarra sintetizada.

```
(cd app && npm run build) && node tools/qa/v3-guitar-audio.js
```

## v3-feedback.js · Velocidad en el Modo Bolo, modo oscuro, cuerdas de Ritmos y «Cómo tocarla»
Escritorio e iPhone 13 con Supabase simulado. Comprueba la fila de velocidad de la barra flotante del Modo Bolo
(y mide que el auto-scroll va más rápido o más despacio), la tarjeta «Cómo tocarla» (sugerencia general sin
etiqueta, #Rumba → rumba, #bolero al momento, «Escuchar con sus acordes» con la guitarra grabada (notas leídas del registro de la
guitarra), «Ver en Ritmos» y «Ver en el diccionario» con la ficha a la vista, plegado recordado) y el
contraste del modo oscuro (ningún texto por debajo de 3:1) con etiquetas de colores.

```
(cd app && npm run build) && OUT=/ruta/capturas node tools/qa/v3-feedback.js
```

## site-switch.js · Web publicada con la v3 en la raíz

Monta la web como en GitHub Pages (v3 en `/Trasteo/`, app anterior en `/Trasteo/clasica/`) y la sirve con un servidor real para probar el service worker:

```bash
(cd app && TRASTEO_BASE=/Trasteo/ VITE_CLASSIC_PATH=/Trasteo/clasica/ npx vite build --outDir /ruta/distroot)
APP_DIST=/ruta/distroot node tools/deploy/build-site.mjs /ruta/site
SITE=/ruta/site node tools/qa/site-switch.js
```

## chord-detector.js · Detector de acordes en Chromium

Genera WAV con rasgueos de la guitarra real de la app (`chord-wav.ts`, necesita ffmpeg) y los usa como micrófono de Chromium: `start()`, `calibrateNoiseFloor()`, `evaluateTargetChord()` en `requestAnimationFrame` y `stop()` con el AnalyserNode real.

```bash
node tools/qa/chord-detector.js
```

## v3-mastil.js · Mástil en la v3 comparado con la clásica

Escritorio e iPhone 13. Pantalla igual que la clásica en 9 pasos (estilo, dificultad, BPM, modo, tónica y escalas), ajustes guardados con la misma forma, partida con teclado (cuenta atrás, puntos, pausa, récord que la clásica lee, reinicio), entradas (cabecera, Juegos › Mástil) y «Volver». Con micrófono simulado (`chord-wav.ts --seq`, necesita ffmpeg), desde la canción «Cinco Acordes» (G D Em C Am, estilo pop): cada acorde del juego marca su carril una vez y los de fuera nunca otro carril; cuenta aparte las repeticiones del acorde que sigue sonando (máximo 2). Necesita `app/dist` con la base por defecto (`npx vite build`). `ONLYMIC=1` hace solo la parte del micrófono.

```bash
node tools/qa/v3-mastil.js
```

## legacy-mastil-mic.js · Mástil (app clásica) con el detector de acordes

Micrófono simulado con 14 rasgueos de guitarra real (`chord-wav.ts --seq`, necesita ffmpeg). Acordes del juego G D Em C Am; también suenan A, E y Dm. Cada acorde del juego debe marcar su carril una vez, los de fuera nunca otro carril, y el fallo por nota pasada espera a la decisión del micrófono. Imprime la comparación con el método anterior (sin `window.TrasteoChord`) sobre el mismo audio.

```bash
node tools/qa/legacy-mastil-mic.js
```

`chord-detector.js` (raíz) es generado: tras cambiar `app/src/audio/ChordDetector.ts`, ejecuta `node tools/legacy/build-chord-detector.mjs`.
