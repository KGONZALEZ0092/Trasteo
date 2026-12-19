# Trasteo 3.0 · Fase 0 · Propuesta de arquitectura

## 1. Principios

1. **Paridad antes que novedad.** La Fase 1 traslada lo que existe; no añade funciones.
2. **El aspecto no cambia.** Colores, temas de acento, tipografías (Inter, JetBrains Mono, Merriweather, Syne), modo oscuro y distribución se trasladan como *tokens* a Tailwind. Se validan con capturas comparadas contra la versión actual.
3. **La lógica musical es TypeScript puro**, sin React ni audio, y con pruebas unitarias. Es el activo más valioso del proyecto (transposición, notación, acordes, simplificación).
4. **Los datos de los usuarios no se pierden**: las 33 claves `trasteo_*` de `localStorage` se leen y migran en el primer arranque de la versión nueva.
5. **Pocas dependencias, y todas justificadas** (ver §4).
6. **El backend, versionado**: esquema, RLS, RPC y Edge Functions en Git.

## 2. Estrategia de migración: «estrangulamiento» progresivo

No se sustituye la app de golpe:

```
Hoy:            kgonzalez0092.github.io/Trasteo/          → index.html actual (sin cambios salvo hotfixes)
Fase 1:         kgonzalez0092.github.io/Trasteo/v3/       → app nueva en vista previa
Cuando haya paridad (matriz de paridad, §5 de 03-riesgos-y-plan.md al 100 %):
                kgonzalez0092.github.io/Trasteo/          → app nueva
                kgonzalez0092.github.io/Trasteo/clasica/  → app actual, accesible durante una temporada
```

- Ambas versiones comparten el mismo proyecto de Supabase: no hay migración de datos de servidor en la Fase 1.
- Los enlaces existentes (`?cancion=`, `?trasteo_share=`, `?pro=`) siguen funcionando en la nueva.
- El service worker nuevo sustituye limpiamente al antiguo (mismo *scope*, con nombre de caché versionado).

## 3. Estructura del código

```
/                         (repo)
├─ index.html             app actual (se congela; solo hotfixes autorizados)
├─ app/                   Trasteo 3.0 (Vite + React + TS)
│  ├─ index.html
│  ├─ src/
│  │  ├─ main.tsx, App.tsx, router.tsx
│  │  ├─ ui/              sistema de diseño: tokens (temas de acento), Button, Modal, Sheet, Toggle, Toast,
│  │  │                   BottomNav, Header… replicando las clases actuales
│  │  ├─ music/           TS puro + tests: chords.ts (parseo), transpose.ts, notation.ts (Do/C),
│  │  │                   keys.ts (detección de tonalidad), voicings/ (guitarra, ukelele, bajo, piano),
│  │  │                   scales.ts, simplify.ts («Hazme esta canción más fácil»), songFormat.ts
│  │  │                   (formato [Am] ⇄ acordes sobre la letra), progressions.ts
│  │  ├─ audio/           engine.ts (AudioContext único, desbloqueo en iOS), clock.ts (reloj de audio),
│  │  │                   synth/ (motor de osciladores actual, trasladado tal cual en la Fase 1),
│  │  │                   band/ (Fase 4: Tone.js, instrumentos con samples, patrones, mezclador)
│  │  ├─ mic/             AudioWorklet: detección de tono (YIN/MPM), cromagrama, palmas, latencia
│  │  ├─ data/            supabase.ts, repositorios por dominio (songs, setlists, favorites…),
│  │  │                   offline/ (IndexedDB), legacyMigration.ts (claves trasteo_*), sync.ts
│  │  ├─ features/        una carpeta por dominio, cada una con sus pantallas y su estado:
│  │  │   songs/  player/  setlists/  tuner/  scales/  looper/  games/  learn/  composer/
│  │  │   auth/  profile/  community/  requests/  classes/  pro/  settings/  progress/
│  │  ├─ i18n/            es.json, en.json, pt.json… (extraídos de los diccionarios actuales)
│  │  └─ pwa/             registro del service worker, instalación, recordatorios
│  └─ tests/              Vitest (unitarias) + Playwright (e2e, móvil y escritorio)
├─ supabase/
│  ├─ migrations/         esquema y RLS actuales exportados + cambios futuros (SQL versionado)
│  └─ functions/          create-checkout, billing-portal, stripe-webhook
├─ tools/qa/              pruebas de regresión de la app actual
└─ docs/                  documentación por fase + CHANGELOG
```

**Reglas de dependencia entre capas:** `music/` no importa nada del proyecto. `audio/` y `mic/` solo importan `music/`. `data/` no importa React. `features/` puede importarlo todo, pero no importa otras `features/` directamente (usa `data/` o `ui/`). Lo comprueba ESLint (`import/no-restricted-paths`).

**Estado:** Zustand (≈1 KB), un *store* por dominio. Nada de Redux.

**Rutas** (React Router): `/`, `/cancion/:slug`, `/afinador`, `/escalas`, `/juegos/destreza`, `/juegos/salto`, `/aprende/:tab`, `/setlists/:id`, `/bolo/:id`… En GitHub Pages se usa la técnica del `404.html` para las rutas profundas; los parámetros antiguos `?cancion=` se redirigen.

## 4. Dependencias propuestas

| Paquete | Para qué | Fase |
|---|---|---|
| react, react-dom | Interfaz | 1 |
| react-router | Rutas y botón Atrás | 1 |
| typescript, vite | Lenguaje y compilación | 1 |
| tailwindcss | Estilos compilados (sustituye al CDN) | 1 |
| @supabase/supabase-js (**versión fija**) | Backend | 1 |
| zustand | Estado | 1 |
| idb | IndexedDB para canciones offline | 1 |
| vite-plugin-pwa (Workbox) | Service worker con versión y precarga | 1 |
| vitest, @testing-library/react, playwright | Pruebas | 1 |
| Font Awesome (subconjunto autoalojado) | Mismos iconos, sin CDN | 1 |
| tone | Transporte, secuenciación e instrumentos con samples | 4 (carga diferida) |
| tesseract.js | OCR (ya se usa; pasa a carga diferida empaquetada) | 1 |

Descartados expresamente: librerías de componentes (MUI, Chakra…), porque cambiarían el aspecto; Redux; frameworks de servidor (Next.js), porque no hacen falta para una PWA estática en GitHub Pages.

## 5. Motor de audio (diseño para la Fase 4)

- **Un único `AudioContext`** creado al primer gesto del usuario (obligatorio en iOS) y compartido por metrónomo, banda, afinador y juegos.
- **Reloj de audio** (`Tone.Transport`) para metrónomo, autoscroll sincronizado, banda y bucles. Se elimina `setInterval` para todo lo musical.
- **Instrumentos como *plugins*:** interfaz `Instrument { load(): Promise; trigger(note, time, velocity); }` con implementaciones `SynthInstrument` (la actual, como alternativa ligera y sin descargas) y `SampledInstrument` (Tone.Sampler con muestras multivelocidad). Añadir una biblioteca nueva consiste en un manifiesto JSON y sus archivos.
- **Carga progresiva:** primero un paquete mínimo (pocas notas por instrumento, OGG/AAC a 96–128 kbps, ≈1–3 MB por instrumento) y después capas de mayor calidad para PRO o wifi. Las muestras se cachean con el service worker.
- **Generador de acompañamiento:** canción → (acordes + compás + tempo + secciones) → estilo → patrones por instrumento (batería, bajo, armonía) con variaciones y *fills* → eventos programados. Si no hay compás, tempo o estructura, el usuario los indica a mano.
- **Bibliotecas de sonido candidatas** (las licencias **se verificarán una por una** antes de usar nada, y se documentarán en `docs/licencias-audio.md`): Salamander Grand Piano (piano, CC-BY), VCSL – Versilian Community Sample Library (CC0, varios instrumentos y percusión), FluidR3_GM / GeneralUser GS (SoundFonts GM), kits de batería con licencia CC0/CC-BY. Sin licencia verificada no entra ningún sample.

## 6. Datos, sincronización y offline

- Repositorios con caché: catálogo **paginado** (índice ligero con título, artista, tono y etiquetas; la letra se descarga al abrir la canción y se cachea).
- Canciones offline en IndexedDB (sin el límite de ~5 MB de `localStorage`): favoritas, setlists marcados y las últimas abiertas.
- Cola de escrituras offline (favoritas, notas, setlists) que se envía al recuperar la conexión.
- Setlists de grupo: pasar del sondeo cada 15 s a **Supabase Realtime** en la Fase 5 (en la Fase 1 se mantiene el sondeo para no cambiar el comportamiento).

## 7. Supabase y seguridad (objetivo)

- Esquema, RLS y funciones en `supabase/migrations`, revisados por PR.
- `songs`: lectura pública solo de filas `hidden = false`; `insert` solo para usuarios autenticados (o anónimos con límite **en el servidor**); `update`/`delete` solo para el autor o un moderador. Las correcciones a canciones ajenas se proponen como `song_versions` o `song_corrections`, nunca como edición directa.
- Puntuaciones y rankings: se escriben a través de RPC que validan rangos y frecuencia, no con `upsert` libre.
- Suscripciones: solo el webhook de Stripe (con `service_role`) escribe `user_subscriptions`. Los planes PRO y BANDA se modelan como *entitlements* leídos por RLS, de modo que el contenido PRO (samples, patrones) se sirve desde Storage con políticas que comprueban el plan.
- Eliminación de cuenta en una RPC o Edge Function única y transaccional.
- Sin secretos en el frontend; dependencias con versión fija; CSP básica.

## 8. Móvil nativo (futuro)

La misma app empaquetada con Capacitor cuando haga falta (micrófono con menor latencia, pantalla siempre encendida fiable, compras integradas en las tiendas). La arquitectura no depende de nada exclusivo del navegador que Capacitor no ofrezca.
