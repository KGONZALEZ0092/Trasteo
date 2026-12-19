# Trasteo 3.0 · Fase 0 · Informe de auditoría

Fecha: 19/12/2026 · Código auditado: rama `main`, commit `2143231` ("Afinador en tiempo real, micro de Destreza y permiso de micrófono (#12)").
GitHub Pages publica este repositorio, así que este código es el que sirve https://kgonzalez0092.github.io/Trasteo/.

---

## 0. Cómo se ha hecho la auditoría y qué no se ha podido comprobar

| Método | Alcance |
|---|---|
| **[C] Revisión de código** | Lectura estructurada de `index.html` (15.074 líneas), `sw.js`, `manifest.json`, `sync_lacuerda_supabase.py`, workflow de GitHub Actions e `index1.html`. |
| **[H] Prueba de humo automatizada** | Chromium headless (Playwright) en **escritorio 1366×900** y **iPhone 13**. Supabase simulado con 3 canciones (una de ellas oculta y con HTML malicioso). Se abren todas las vistas y modales y se ejercitan los controles principales de la canción. Script reproducible: `tools/qa/smoke-v2.js`. |
| **[H] Comprobación de los 224 manejadores `onclick`** | Se verifica que cada función a la que llama un botón existe. |
| **[H] Prueba sin conexión** | Todas las peticiones de red cortadas. |

**Resultados medidos (no estimados):**
- Sintaxis JS válida (`node --check`).
- 224/224 manejadores `onclick` definidos → **no hay botones apuntando a funciones inexistentes**.
- 0 errores de JavaScript al abrir todas las vistas y modales, en escritorio y en móvil.
- La canción marcada `hidden` no se muestra y el HTML inyectado en título/letra no se ejecuta.
- Transposición correcta en la prueba (Bm G F#m D/F# → +1 → Cm Ab Gm Eb/G).
- **El sitio publicado es idéntico byte a byte al `index.html` del repositorio** (mismo SHA-1).
- **Supabase de producción, solo lectura con la clave publicable** (ver §4.1): el catálogo tiene 10 canciones; **3 tablas que usa la app no existen**.

**No verificado (y por qué):**
- **Comportamiento con sesión iniciada**: solo he probado como anónimo. No he creado cuentas ni escrito nada en producción.
- **Esquema, políticas RLS, funciones RPC y Edge Functions de Supabase**: **no están en el repositorio**. Las políticas no son legibles con la clave pública, así que la auditoría de seguridad del backend está **incompleta** (ver §6).
- **Micrófono, audio audible y sensación musical**: un navegador headless no tiene micrófono ni altavoces. Se ha comprobado que el código se ejecuta sin errores, no que suene bien o detecte bien. Requiere prueba manual en dispositivo real.
- **Stripe**: no se ha lanzado ningún pago.
- **Comportamiento de "Añadir a pantalla de inicio" en iOS/Android real.**

Leyenda de estado usada en todo el documento:
✅ Funciona · 🟡 Funciona parcialmente · ❌ No funciona · 🔧 Funciona pero necesita mejoras · 🏗️ Debe reconstruirse · ❔ No verificable sin dispositivo/red

---

## 1. Inventario técnico

| Archivo | Tamaño | Qué es |
|---|---|---|
| `index.html` | 1,16 MB · 15.074 líneas | **Toda la aplicación**: ~930 líneas de CSS, ~1.670 de HTML, ~12.400 de JavaScript en un único `<script>`. Incluye diccionarios de 10 idiomas, todas las herramientas y juegos. |
| `index1.html` | 414 KB | **Versión antigua de la app**, sigue publicada en `/index1.html` y conecta con Supabase. Nadie la enlaza. |
| `sw.js` | 3 KB | Service worker: caché de la página y librerías + recordatorio diario (Periodic Background Sync). |
| `manifest.json` + `icons/` | | PWA instalable (standalone, iconos 180/192/512 + maskable). |
| `sync_lacuerda_supabase.py` + workflow | 16 KB | Scraper de LaCuerda.net que escribe directamente en Postgres. **Se ejecuta automáticamente cada lunes**. |
| `requirements.txt` | | requests, beautifulsoup4, psycopg. |

**Dependencias en tiempo de ejecución (todas por CDN, sin versión fija ni SRI):**
`cdn.tailwindcss.com` (compilador Tailwind en el navegador, no apto para producción según el propio Tailwind) · `@supabase/supabase-js@2` (versión flotante: siempre la última 2.x) · Font Awesome 6.4.0 (CSS completo) · Google Fonts (Inter, JetBrains Mono, Merriweather, Syne) · Tesseract.js (carga bajo demanda para importar desde foto).

**Motor de audio actual:** síntesis pura con Web Audio API (osciladores + ruido filtrado). No usa samples, Tone.js ni SoundFonts. Planificador de 25 ms con lookahead para la banda; metrónomo y autoscroll con `setInterval`.

**Almacenamiento local:** 33 claves `trasteo_*` en `localStorage` (preferencias, favoritos, setlists, notas, puntuaciones, ajustes de juegos, caché de favoritas offline, etc.). **Deben migrarse sin pérdida.**

---

## 2. Inventario de pantallas

La app tiene **6 vistas** y **~22 modales/paneles**.

| # | Pantalla | Tipo |
|---|---|---|
| V1 | Listado / cancionero (inicio) | Vista |
| V2 | Canción (interpretación) | Vista |
| V3 | Afinador | Vista |
| V4 | Escalas, círculo de quintas, constructor de progresiones y Looper | Vista |
| V5 | Destreza en el Mástil (juego tipo "notas que caen") | Vista |
| V6 | Salto Rítmico (juego de patrones rítmicos) | Vista · PRO |
| M | ¿Qué puedo tocar? · Peticiones de canciones · Hoja de la barra inferior (móvil) · Bienvenida · Animación de intro · Animación de inicio de sesión · Tono para tu voz · Rincón de composición · Denunciar · Aprende (6 pestañas) · Trasteo PRO · Aviso a invitados · Perfil y ranking (3 pestañas) · Ajustes · Contacto · Cuenta · Compartir/importar · Setlist · Crear canción o versión · Detalle de acorde · Diccionario de acordes y arpegios · Toast/deshacer | Modales |

Navegación: cabecera con iconos (escritorio) + menú «Más» y **barra inferior** (móvil) + botón Atrás del navegador gestionado (`navBack`). Enlaces profundos: `?cancion=`, `?trasteo_share=`, `?pro=`.

---

## 3. Inventario funcional y clasificación

### 3.1 Descubrir canciones (V1)

| Funcionalidad | Estado | Evidencia / notas |
|---|---|---|
| Catálogo público desde Supabase (`songs`) | 🔧 | [H] Carga y lista. **Descarga el catálogo entero, con todas las letras, en una sola consulta sin paginar** (ver B2). |
| Búsqueda por título, artista, etiquetas y **letra** | ✅ | [H][C] Normaliza acentos. Marca coincidencias en la letra. |
| Búsqueda por voz | ❔ | [C] Web Speech API; solo en navegadores compatibles (Chrome/Android, Safari). |
| Pestañas Todas / Recientes / Setlists | ✅ | [H] |
| Filtro de favoritas | ✅ | [C] Límite de 100 favoritas en Free. |
| Filtro por etiquetas | ✅ | [C] |
| Filtros por tonalidad, dificultad, estilo | ❌ | No existen (solo etiquetas). Nuevo en Fase 2. |
| Barra «Descubrir», rutina del día, reto semanal | ✅ | [H] Se renderizan. |
| Historial (Recientes, contador de veces tocada) | ✅ | [C] Local (`trasteo_stats_v1`). |
| Versiones alternativas de una canción + votos | ✅ | [C] Tabla `song_versions` + votos. |
| Crear canción / nueva versión | 🔧 | [H] Abre y valida. Antispam básico. Límite de 3/día para invitados **solo en el navegador** (B9). |
| Importar «acordes encima de la letra» → formato `[Am]` | ✅ | [C] Con deshacer. |
| Importar desde foto (OCR Tesseract) | ❔ | [C] Carga Tesseract bajo demanda. Calidad no verificada. |
| Denunciar canción (`song_reports`) | ✅ | [C] |
| Peticiones de canciones + votos + "conseguida" | ✅ | [H][C] |
| «¿Qué puedo tocar?» (según los acordes que sabes) | ✅ | [H] |
| Detección de canciones sin revisar | 🟡 | [C] Heurística: "sin votos y aportada por usuario". |
| Sistema de reputación | 🟡 | Hay puntos de comunidad y número de fundador, no reputación por calidad. |
| Propuesta de correcciones a canciones ajenas | ❌ | Solo se puede crear una versión nueva. |

### 3.2 Tocar canciones (V2)

| Funcionalidad | Estado | Evidencia / notas |
|---|---|---|
| Visualización de letra con acordes | ✅ | [H] Acepta formato `[Am]` y acordes sobre la letra. |
| Transposición | ✅ | [H] Probada. |
| Cejilla | ✅ | [H] |
| Notación americana / latina (Do-Re-Mi) | ✅ | [C] Unificada en toda la app. |
| Modo zurdo | ✅ | [C] Diagramas espejados. |
| Versión fácil | 🔧 | [H] Se activa. Hay que revisar musicalmente la tabla de sustituciones: base de «Hazme esta canción más fácil». |
| Tamaño de letra, solo acordes | ✅ | [H] |
| Diagramas pulsables + hasta 3 posiciones por acorde | ✅ | [H] Guitarra, ukelele, bajo y piano. |
| Autoscroll + velocidad | 🔧 | [H] `setInterval` + `scrollBy(0,1)`: entrecortado en pantallas de alta frecuencia y sin detección del final de la canción. Reconstruir con `requestAnimationFrame`. |
| Metrónomo + compás + tap tempo | 🔧 | [H] `setInterval`: deriva a tempos altos o con la pantalla cargada. Reconstruir con reloj de audio. |
| **Banda** (12 estilos, pistas por instrumento, velocidad, letra que avanza) | 🔧 | [H] Arranca y para sin errores. Sonido sintetizado con osciladores: no cumple el objetivo de realismo del Pilar 4. Estilos Free: pop, rock, balada. |
| Modo Jam | ✅ | [C] |
| Entrenador de acordes de la canción (auto) | ✅ | [C] |
| Notas personales por canción (sincronizadas) | ✅ | [C] `user_song_notes`. |
| Copiar, compartir (enlace + código), favorita, añadir a setlist | ✅ | [C] |
| Imprimir | 🟡 | [C] `window.print()` con cabecera de impresión. No hay exportación PDF propia. |
| Tutorial de YouTube | ✅ | [C] Abre una búsqueda de YouTube; no incrusta vídeos. |
| Pantalla completa | 🟡 | [H] Es un modo visual interno; no usa la Fullscreen API. |
| Pantalla siempre encendida | ✅ | [C] Wake Lock API donde existe. |
| Modo Bolo (setlist en directo, anterior/siguiente) + manos libres (pedal/teclado) | ✅ | [C] |
| Modo escenario dedicado | 🟡 | El Modo Bolo y la pantalla completa cubren parte. |
| Afinaciones alternativas en la canción | ❌ | Solo existen en el afinador. |
| Funcionamiento offline | 🟡 | [H] Solo favoritas guardadas en el dispositivo. Sin conexión y sin favoritas, el usuario ve un mensaje técnico tras ~7 s (B4). |

### 3.3 Herramientas musicales

| Funcionalidad | Estado | Notas |
|---|---|---|
| Afinador en tiempo real (guitarra, ukelele, cromático, La de referencia, afinaciones alternativas, tocar cuerda) | ❔ ✅[H] | Abre sin errores. Precisión no medible sin micrófono. |
| Escalas sobre el mástil (4 instrumentos, drone, tocar escala) | ✅ | [H] |
| Círculo de quintas (mayor/menor, acordes de la familia, micro) | ✅ / ❔ | [H] |
| Constructor de progresiones con bucle y banda | ✅ | [C] Bucle con `setInterval` de 1,4 s. |
| Looper (capas, clic, deshacer, compases, exportar WAV, análisis de acordes en vivo, escalas sugeridas) | ❔ | [C] Requiere micrófono. |
| Diccionario de acordes y arpegios | ✅ | [H] |
| Tono para tu voz (asistente de cejilla) | ❔ | Requiere micrófono. |
| Rincón de composición (progresiones por estado de ánimo, transcribir) | ✅ / ❔ | [H] Abre; la transcripción requiere micrófono. |
| Apuntar lo que toco | ❔ | Requiere micrófono. |

### 3.4 Aprender y practicar

| Funcionalidad | Estado | Notas |
|---|---|---|
| Aprende → Camino (con test de nivel) | ✅ | [H] |
| Aprende → Teoría sobre el mástil | ✅ | [H] |
| Aprende → Ritmos (flamenco, latinos, pop, groove, jazz) | ✅ | [H] |
| Aprende → Cambios en un minuto (cronómetro y récords) | ✅ | [H] Embrión del entrenador de cambios. |
| Aprende → Oído (notas, intervalos, acordes) | ✅ | [H] |
| Aprende → Arpegios | ✅ | [H] |
| Destreza en el Mástil (juego con micrófono, latencia calibrable) | ✅[H] / ❔ | |
| Salto Rítmico (PRO; toque o palmas con micrófono) | ✅[H] / ❔ | |
| Rutina diaria de 10 min, historial de práctica, racha, logros con animación | ✅ | [C] |
| Recordatorio diario | 🟡 | Solo Chrome/Android con la app instalada (Periodic Sync); el sistema decide cuándo. |

### 3.5 Usuarios, comunidad y grupos

| Funcionalidad | Estado | Notas |
|---|---|---|
| Registro e inicio de sesión con email | ✅ | [C] Supabase Auth. |
| Google OAuth | ❔ | [C] Depende de la configuración del proyecto Supabase. |
| Recuperar contraseña | ❔ | [C] |
| **Eliminar cuenta** | ❌ | **Roto con la versión actual de supabase-js** (B1, comprobado). |
| Sincronización de favoritas y perfil | ✅ | [C] Fusión local + nube. |
| **Sincronización de setlists y notas** | ❌ | **Comprobado en producción**: las tablas `user_setlists` y `user_song_notes` no existen. Los errores se ignoran, así que el usuario cree que están en la nube y solo están en su dispositivo (B19). |
| Copia de seguridad (exportar/importar JSON) | ✅ | [H] |
| Perfil público, puntos, ranking semanal y global, número de fundador | ✅ | [C] Puntuaciones escritas desde el cliente (B10). |
| Reto semanal de la comunidad | ✅ | [C] RPC `complete_weekly_task`. |
| Setlists personales (reordenar, tono por canción, buscar) | ✅ | [C] |
| **Setlists de grupo** con código + **Modo Bolo sincronizado** (PRO) | 🔧 | [C] Sincronización por sondeo cada 15 s (no en tiempo real). |
| **Modo profesor / clases** (PRO): crear clase, unirse por código, tareas, completadas | ✅ | [C] |

### 3.6 PRO, publicidad y pagos

| Funcionalidad | Estado | Notas |
|---|---|---|
| Estado PRO leído de `user_subscriptions` (solo la escribe el webhook de Stripe) | ✅ | [C] Diseño correcto. |
| Checkout y portal de cliente de Stripe (Edge Functions `create-checkout`, `billing-portal`) | ❔ | **El código de las Edge Functions y del webhook no está en el repositorio.** `TRASTEO_TESTING = false`: los botones de pago son reales. Hay que confirmar si Stripe está en modo test o live (ver riesgos). |
| Bloqueo de cobro dentro de la app de Google Play (TWA) | ✅ | [C] Cumple la política de Play. |
| Funciones PRO hoy | — | Estilos de banda más allá de pop/rock/balada, setlists de grupo, clases, Salto Rítmico, más de 100 favoritas, sin anuncios. |
| Publicidad | 🏗️ | **Es un anuncio simulado y fijo** de "Cuerdas Elixir Nanoweb", una marca real sin acuerdo conocido (B8). No hay red publicitaria. |

### 3.7 PWA y offline

| Funcionalidad | Estado | Notas |
|---|---|---|
| Instalable (manifest, iconos, botón Instalar en Ajustes) | ✅ | [C] |
| Service worker | 🔧 | Precarga un archivo que no existe (`trasteo_fix.html`); nombre de caché fijo `v1`; las librerías CDN quedan congeladas en la primera versión descargada (B6). |
| Canciones offline | 🟡 | Solo favoritas, en `localStorage` (limitado a ~5 MB). |

### 3.8 Interfaz y accesibilidad

| Funcionalidad | Estado | Notas |
|---|---|---|
| Modo claro/oscuro + seguir el sistema | ✅ | |
| 5 temas de acento (ámbar, coral, océano, violeta, lima) | ✅ | Implementado con variables CSS: fácil de trasladar a Tailwind. |
| Escala de interfaz, tamaño de letra de canción, 3 familias tipográficas | ✅ | |
| Idiomas: ES completo, EN casi completo; PT, FR, DE, IT, ZH, JA, KO, AR parciales | 🟡 | Las lecciones largas siguen en español; lo que falta sale en inglés. El árabe no tiene maquetación RTL. |
| Responsive móvil / tablet / escritorio | ✅ | [H] Sin errores en iPhone 13 ni en 1366×900. |
| Accesibilidad | 🔧 | Muchos botones solo con icono; hay `title`/`aria-label` en parte. Pendiente de auditoría con lector de pantalla. |

### 3.9 Integraciones externas

Supabase (BD, Auth, RPC, Edge Functions) · Stripe (vía Edge Functions) · FormSubmit.co (formulario de contacto: el email del propietario está en el código) · YouTube (búsqueda) · Instagram (enlaces de perfil) · Tesseract.js (OCR) · Google Fonts · Font Awesome · Tailwind CDN · LaCuerda.net (scraper).

---

## 4. Supabase: lo que usa el frontend

**Tablas y vistas (23):** `songs`, `song_versions`, `song_votes`, `song_scores`, `song_reports`, `song_requests`, `song_requests_ranked`, `song_request_votes`, `profiles`, `user_favorites`, `user_song_notes`, `user_setlists`, `user_scores`, `user_subscriptions`, `custom_songs`, `community_points`, `weekly_challenge_ranking`, `shared_setlists`, `shared_setlist_members`, `classes`, `class_members`, `class_assignments`, `class_assignment_done`.

**RPC (5):** `claim_daily_checkin`, `complete_weekly_task`, `delete_user_account`, `join_class`, `join_shared_setlist`.

**Edge Functions (2 usadas + 1 implícita):** `create-checkout`, `billing-portal` y un webhook de Stripe que escribe `user_subscriptions`.

### 4.1 Comprobaciones en producción (anónimo, solo lectura, 19/12/2026)

| Tabla | Respuesta para un visitante sin sesión | Lectura |
|---|---|---|
| `songs` | 200 · **10 filas**, 0 con `hidden = true` visibles · catálogo completo = 36,8 KB | Lectura pública ✅ |
| `user_setlists`, `user_song_notes`, `custom_songs` | **404 · la tabla no existe** (PGRST205) | ❌ B19 |
| `song_versions`, `song_votes`, `song_reports`, `song_requests`, `song_request_votes`, `user_scores`, `user_subscriptions`, `shared_setlists`, `shared_setlist_members`, `classes`, `class_members`, `class_assignments`, `class_assignment_done` | 401 · `permission denied` (sin `GRANT` para `anon`) | Protegidas frente a anónimos ✅. Consecuencia: **los invitados no ven versiones alternativas ni peticiones** (B21) |
| `profiles`, `user_favorites`, `song_scores`, `song_requests_ranked`, `weekly_challenge_ranking` | 200 · 0 filas visibles | RLS activa o tabla vacía (no distinguible desde fuera) |
| `community_points` | 200 · 1 fila (id de usuario, puntos, racha, número de fundador) | Ranking público: correcto si es intencionado |

Las 10 canciones son de Estopa, todas cargadas por el scraper, y **el título incluye el nombre del artista** («Como Camarón Estopa», «Demonios Estopa»…) (B20).

**Clave en el frontend:** `sb_publishable_…`. Es la clave publicable, **pensada para estar en el cliente**: no es una fuga. No aparece ninguna `service_role`, clave secreta de Stripe ni `DATABASE_URL` en el código público. ✅

**El esquema, las políticas RLS, las RPC y las Edge Functions no están versionados en Git.** Es el mayor punto ciego de la auditoría y un riesgo operativo: si el proyecto de Supabase se pierde o se modifica, no hay forma de reconstruirlo.

---

## 5. Errores y problemas encontrados

Prioridad: 🔴 alta · 🟠 media · 🟡 baja. "Comprobado" significa que lo he reproducido; "deducido del código" significa que se desprende de la lectura del código pero no se ha podido ejecutar contra el sistema real.

| ID | Prioridad | Problema | Evidencia |
|---|---|---|---|
| **B1** | 🔴 | **"Eliminar cuenta" no elimina la cuenta.** `supabaseClient.rpc('delete_user_account').catch(...)`: en supabase-js 2.x actual el constructor de la consulta no tiene `.catch`, así que se lanza un `TypeError`. El `try/catch` lo oculta: borra favoritas, notas, setlists y perfil, pero **nunca llama a la RPC ni cierra la sesión**. El usuario de Auth sigue existiendo (problema de RGPD). | **Comprobado** con supabase-js 2.120.1, la versión que sirve hoy `@2` en la CDN: `typeof rpc().catch === 'undefined'`. |
| **B2** | 🟠 | **Catálogo sin paginar.** `select(... raw_content ...)` de toda la tabla en una sola petición. Supabase limita por defecto a 1.000 filas por petición: **si hay más de 1.000 canciones, las demás no aparecen y no se muestra ningún error**. Además, cada visita descarga todas las letras. | Deducido del código. **Hoy no ocurre** (10 canciones, 36,8 KB), pero ocurrirá en cuanto el catálogo crezca. |
| **B3** | 🟠 | **Las canciones ocultas se filtran en el navegador, no en el servidor.** El contenido moderado sigue siendo descargable por cualquiera a través de la API. | Deducido del código. En producción, anon no recibe ninguna fila oculta: o RLS ya las filtra o no hay ninguna. Hay que confirmarlo con el esquema. |
| **B4** | 🟠 | Sin conexión y sin favoritas guardadas, tras ~7 s el usuario ve: «No se pudo cargar public.songs: TypeError: Failed to fetch. Comprueba Data API, esquema public y política RLS SELECT para anon.» Es un mensaje para desarrolladores. | **Comprobado.** |
| **B5** | 🟠 | Si el SDK de Supabase no carga (CDN caída o bloqueada), el registro crea una "cuenta local" y **guarda la contraseña en claro en `localStorage`** (`trasteo_accounts_v1`). | Deducido del código. |
| **B6** | 🟡 | Service worker: precarga `trasteo_fix.html` (no existe), caché fija `v1` y librerías CDN servidas primero desde caché, así que nunca se actualizan. | Deducido del código. |
| **B7** | 🟡 | `index1.html` (versión antigua) sigue publicada y operativa contra la base de datos de producción. | Deducido del código. |
| **B8** | 🟠 | El anuncio es simulado y usa una marca comercial real. Contradice la norma «no simular funcionalidades» y supone un riesgo de marca. | Deducido del código. |
| **B9** | 🟠 | El límite de 3 canciones al día para invitados vive en `localStorage`: basta con borrarlo. Si RLS permite `insert` anónimo en `songs`, es una puerta al spam. `submitted_by_id` lo envía el cliente: se puede suplantar si RLS no exige `= auth.uid()`. | Deducido del código. |
| **B10** | 🟠 | Puntuaciones y récords (`user_scores`) se escriben con `upsert` desde el cliente: **los rankings son manipulables** salvo que haya validación en el servidor. | Deducido del código. |
| **B11** | 🟡 | El control PRO es solo del lado del cliente. Hoy es aceptable (las funciones PRO son locales), pero el contenido PRO futuro (samples, patrones) deberá protegerse en el servidor. | Deducido del código. |
| **B12** | 🟠 | Dependencias CDN sin versión fija ni integridad (SRI). B1 existe precisamente por la versión flotante de supabase-js. Riesgo de cadena de suministro. | **Comprobado** (B1). |
| **B13** | 🟡 | La validación de contraseña en el cliente exige 4 caracteres; Supabase exige 6 por defecto, así que el usuario recibe un error del servidor en inglés. | Deducido del código. |
| **B14** | 🔴 | **Scraper de LaCuerda.net**: copia letras (con derechos de autor) y acordes de un tercero, con un User-Agent de navegador falso, **cada lunes de forma automática**, escribiendo con credenciales directas de Postgres (se salta RLS). Riesgo legal incompatible con un producto comercial. | Deducido del código. |
| **B15** | 🟡 | El formulario de contacto depende de FormSubmit.co (tercero) y deja el email del propietario en el código. | Deducido del código. |
| **B16** | 🟠 | Stripe conectado con `TRASTEO_TESTING = false` mientras el plan dice «no implementar pagos reales todavía». Hay que confirmar el modo (test/live). | Deducido del código. |
| **B17** | 🟡 | Tailwind se compila en el navegador en cada visita (lento en móviles modestos; el propio Tailwind no lo recomienda en producción). 1,16 MB de HTML sin dividir. | Deducido del código. |
| **B19** | 🔴 | **La sincronización en la nube de setlists y notas no funciona**: las tablas `user_setlists`, `user_song_notes` (y `custom_songs`, usada al borrar la cuenta) no existen en producción. El código no comprueba el error. Si el usuario cambia de dispositivo o borra el navegador, pierde sus setlists y notas pensando que estaban guardados. | **Comprobado** (PGRST205). |
| **B20** | 🟡 | Los títulos del catálogo importado incluyen el artista («Paseo Estopa»): fallo del scraper. La app lo compensa en algunos sitios (búsqueda de YouTube) pero no en el listado. | **Comprobado.** |
| **B21** | 🟡 | Los invitados no tienen permiso de lectura en `song_versions` ni `song_requests`, así que no ven versiones alternativas ni peticiones; la app lo ignora sin avisar. Puede ser intencionado: decisión tuya. | **Comprobado** (42501). |
| **B22** | 🟡 | (Encontrado en la Fase 1.) La vista de canción no reconoce acordes como `[Bm7b5]`, `[C°]`, `[F#m7(b5)]` o `[Am(add9)]`: se muestran como texto con corchetes, sin diagrama ni transposición. | **Comprobado** con las pruebas de equivalencia (`app/tests/songLayout.test.ts`). |
| **B18** | 🟡 | Temporizadores con `setInterval` para metrónomo, autoscroll y bucles: deriva y tirones con el móvil cargado o en segundo plano. | Deducido del código. |

**Lo que está bien** (para conservarlo): escapado de HTML disciplinado (153 usos de `escapeHtml`; la prueba de inyección no se ejecutó), estado PRO decidido por el servidor, respeto de la política de cobro de Google Play, fusión local/nube cuidadosa, diseño visual muy cuidado y coherente, y gran amplitud funcional.

---

## 6. Auditoría de Supabase pendiente: qué necesito

Para cerrar la Fase 0 necesito **una** de estas opciones:

1. **Exportación del esquema** (sin datos): `supabase db dump --schema-only` o, desde el SQL Editor, el resultado de:
   ```sql
   select schemaname, tablename, policyname, cmd, roles, qual, with_check from pg_policies where schemaname in ('public','storage') order by 1,2;
   select table_name, column_name, data_type, is_nullable, column_default from information_schema.columns where table_schema='public' order by table_name, ordinal_position;
   select routine_name, security_type, routine_definition from information_schema.routines where routine_schema='public';
   ```
2. El código de las Edge Functions (`create-checkout`, `billing-portal`, webhook de Stripe).
3. ~~Acceso de red de solo lectura~~ → hecho (§4.1).

Comprobaciones previstas por tabla: ¿anon puede `insert`/`update`/`delete`? ¿Las filas propias exigen `user_id = auth.uid()` en `using` **y** en `with check`? ¿`songs` filtra `hidden` en la política? ¿`user_subscriptions` solo la escribe `service_role`? ¿Las RPC `security definer` validan `auth.uid()` y fijan `search_path`?
