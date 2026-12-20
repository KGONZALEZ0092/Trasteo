# Trasteo 3.0 · Fase 0 · Riesgos de migración y plan de trabajo

## 1. Riesgos de migración

| # | Riesgo | Impacto | Mitigación |
|---|---|---|---|
| R1 | **Perder funciones al reescribir** (la app tiene más de 200 acciones y mucha lógica musical incrustada en el HTML) | Alto | Matriz de paridad (§6) derivada de la auditoría; nada pasa a producción hasta que esté al 100 %. Pruebas e2e por función. La app actual sigue publicada en paralelo. |
| R2 | **Cambio visual no autorizado** | Alto | Tokens extraídos del CSS actual; capturas comparadas (actual frente a nueva) en móvil y escritorio, claro y oscuro, en cada PR de interfaz. |
| R3 | **Pérdida de datos locales** (favoritas, setlists, notas, puntuaciones de invitados) | Alto | `legacyMigration.ts` lee las 33 claves `trasteo_*` y nunca las borra hasta confirmar la migración. Pruebas con copias reales anonimizadas (exportación de Ajustes → Copia de seguridad). |
| R4 | **Romper datos de Supabase** compartidos con la app actual | Alto | Fase 1 sin cambios de esquema. Los cambios de RLS se prueban primero en una rama de Supabase o en un proyecto de staging. Copia de seguridad antes de cada migración. |
| R5 | **Esquema, RLS y Edge Functions no versionados** | Alto | Exportarlos a `supabase/` como primera tarea (necesita tu acceso). |
| R6 | **Riesgo legal del catálogo** (scraper de LaCuerda, letras con derechos) | Muy alto para la comercialización | Decisión tuya (§2). Opciones: pausar el workflow; limitar el catálogo a contenido aportado por usuarios con términos de uso; explorar licencias (p. ej., acuerdos con entidades de gestión o proveedores de letras con licencia). No es una decisión técnica. |
| R7 | **Regresiones de audio y latencia en iOS** (desbloqueo del AudioContext, micrófono en Safari, modo silencio) | Medio | Pruebas manuales en iPhone y Android reales en cada fase de audio; el motor sintetizado actual se mantiene como alternativa. |
| R8 | **Peso de los samples en móvil** | Medio | Carga progresiva y bajo demanda, compresión, caché; presupuesto de descarga por instrumento. |
| R9 | **Licencias de samples** | Alto | Registro de licencias; nada sin licencia verificada. |
| R10 | **Pagos reales activados antes de tiempo** | Alto | Confirmar el modo de Stripe; en la v3, los pagos detrás de una bandera desactivada hasta la fase de suscripciones. |
| R11 | **Dos versiones conviviendo** contra la misma base de datos (actual y v3) | Medio | La v3 escribe exactamente los mismos formatos que la actual durante la transición (p. ej., el JSON de `user_setlists`). |
| R12 | **Alcance enorme del plan completo** | Alto | Fases cortas con entregables verificables; cada fase termina con informe y regresión. |

## 2. Decisiones que necesito de ti antes de la Fase 1

1. **Acceso a Supabase para terminar la auditoría** (una de las opciones de §6 del informe de auditoría).
2. **Stripe**: ¿está en modo *test* o *live*? ¿Hay suscriptores reales? (Si los hay, el flujo PRO actual no se toca.)
3. **Scraper de LaCuerda**: ✅ **decidido (19/12/2026): eliminarlo.** Workflow desactivado en GitHub y archivos borrados en la rama de trabajo.
4. **Anuncio simulado de Elixir**: ¿lo retiramos o lo sustituimos por un hueco «Hazte PRO» propio hasta tener publicidad real?
5. **`index1.html`**: ¿autorizas retirarlo de la web publicada? (Queda en el historial de Git.)
6. **Hotfixes en la app actual** (§3): ¿autorizas aplicarlos ya en la versión publicada?
8. **Invitados**: ¿deben poder ver versiones alternativas y peticiones sin iniciar sesión? (B21)
7. **URL de vista previa** de la v3: ¿te vale `/Trasteo/v3/`?

## 3. Hotfixes propuestos para la app actual (Fase 0, pendientes de tu autorización)

Son cambios pequeños, localizados y reversibles; no cambian el aspecto.

| Hotfix | Corrige | Cambio |
|---|---|---|
| H1 | B1 Eliminar cuenta | Sustituir `.rpc(...).catch()` por `await` dentro de `try`; comprobar errores; cerrar sesión siempre. |
| H2 | B12 | Fijar `@supabase/supabase-js` a una versión concreta comprobada. |
| H3 | B4 | Mensaje comprensible sin conexión («Sin conexión. Cuando vuelvas a tener internet se cargará el cancionero.»); el detalle técnico, solo en la consola. |
| H4 | B5 | Quitar el registro de «cuentas locales» con contraseña; si Supabase no carga, pedir que se reintente. |
| H5 | B6 | Quitar `trasteo_fix.html` de la precarga y subir la versión de la caché. |
| H6 | B2 (preventivo: hoy hay 10 canciones) | Cargar el catálogo en páginas de 1.000 hasta completarlo (solución mínima; la definitiva va en la Fase 1). |
| H7 | B13 | Mínimo de 6 caracteres en el registro, alineado con Supabase. |
| H8 | B19 | **Crear en Supabase las tablas `user_setlists` y `user_song_notes`** con RLS (`user_id = auth.uid()` en lectura y escritura) y comprobar los errores de sincronización en el cliente para avisar al usuario. Es un cambio de base de datos: requiere tu autorización y acceso, o que ejecutes tú el SQL que te prepare. |

## 4. Plan de trabajo por fases

Cada fase termina con: objetivo, cambios, archivos, dependencias, pruebas ejecutadas, errores encontrados y pendientes, resultado de la regresión e instrucciones para continuar (`docs/fase-N/informe.md`), y un commit o PR por bloque.

### Fase 0 — Auditoría y consolidación (en curso)
- [x] Inventario funcional y técnico ([01-auditoria.md](01-auditoria.md))
- [x] Prueba de humo automatizada en móvil y escritorio (`tools/qa/smoke-v2.js`)
- [x] Propuesta de arquitectura ([02-arquitectura.md](02-arquitectura.md))
- [x] Riesgos y plan (este documento)
- [x] Comprobaciones de solo lectura en producción como anónimo (catálogo, permisos por tabla)
- [ ] Auditoría de Supabase: esquema, RLS, RPC, Edge Functions → exportar a `supabase/`
- [ ] Hotfixes H1–H7 (tras tu autorización)
- [ ] Prueba manual en dispositivo real: micrófono (afinador, Destreza, palmas, looper), audio de la banda, instalación PWA en iOS y Android
- [ ] Capturas de referencia de todas las pantallas (claro/oscuro, móvil/escritorio) para la comparación visual
- [ ] Ampliar `tools/qa` a una batería de regresión por función (base para la matriz de paridad)

### Fase 1 — Nueva base tecnológica y paridad (sin funciones nuevas)
Orden propuesto, de menor a mayor riesgo:
1. Esqueleto: Vite + React + TS + Tailwind con los tokens actuales, ESLint, Vitest, Playwright, CI en GitHub Actions y despliegue en `/v3/`.
2. `music/` con pruebas: parseo, transposición, notación, diagramas y posiciones, escalas, versión fácil. Se compara la salida con la de la app actual (pruebas de equivalencia).
3. `data/`: cliente de Supabase, repositorios, migración de `localStorage` e IndexedDB.
4. Interfaz base: cabecera, barra inferior, modales, toasts, ajustes, temas, idiomas.
5. Listado y búsqueda → Canción (todos sus controles) → Setlists y Modo Bolo.
6. Cuenta, sincronización, aportaciones (subir canciones y versiones, votos), peticiones, racha diaria, denuncias. *(Cambio de orden, 20/12/2026: el perfil, el ranking, los logros y los paneles de rutina y reto semanal pasan al bloque 9, porque muestran récords de los juegos y progreso de las lecciones, que llegan en los bloques 8 y 9. Hasta entonces se abren en la app actual.)*
7. Afinador, escalas, quintas, progresiones y diccionario de acordes y arpegios. *(Cambio de orden, 20/12/2026: el rincón de composición pasa al bloque 11, porque «Escuchar» toca sus progresiones con la Banda, que llega en ese bloque. Hasta entonces se abre en la app actual.)*
8. Aprende (6 pestañas), rutina, racha, logros. *(✅ En dos partes: 1ª, Camino, Teoría y Oído, con insignias y minutos de uso; 2ª, Ritmos, Cambios y recordatorio diario. El panel de la rutina del día y los logros en el perfil van con el bloque 9.)*
9. Juegos (Destreza, Salto), looper, tono de voz; después, perfil, ranking, logros y los paneles «Tu rutina de hoy» y «Reto semanal» de la pantalla principal.
10. Grupos, clases y PRO (sin cambiar el flujo de pago).
11. Motor de audio sintetizado trasladado tal cual (banda, metrónomo) sobre el reloj de audio; con él, el rincón de composición («Apunta lo que tocas» y sus progresiones con la Banda).
12. PWA y offline; regresión completa; comparación visual; cambio de la raíz a la v3.

### Fase 2 — Experiencia de interpretación
Autoscroll con `requestAnimationFrame` y detección del final; modo escenario; «Hazme esta canción más fácil» (sustituciones armónicas razonadas, sin cejilla, con explicación); afinaciones alternativas en la canción; loops por sección; filtros por tonalidad, dificultad y estilo; exportación PDF; Fullscreen API real.

### Fase 3 — Entrenamiento musical
Entrenadores de acordes, cambios (evolución medida), ritmo (precisión con micrófono cuando sea fiable) y oído; detección de notas y acordes por micrófono (AudioWorklet, YIN/MPM, cromagrama, umbral de confianza: **si la detección no es fiable, se dice**); panel de progreso.

### Fase 4 — Motor de backing tracks
Tone.js, instrumentos con samples de licencia verificada, generador de acompañamiento por estilo (los 8 iniciales más los 4 extra actuales), secciones, variaciones, mezclador, loops sincronizados y «Tocar con banda».

### Fase 5 — Comunidad y modo banda
Perfiles, reputación, correcciones con revisión, valoraciones, grupos con Realtime, ensayos, plan BANDA.

### Fase 6 — Inteligencia musical
Asistente, recomendaciones según nivel, análisis de progresiones y ejercicios personalizados. Las llamadas a modelos de IA, siempre desde el backend.

## 5. Matriz de paridad (resumen)

La Fase 1 no termina hasta que cada fila del inventario de [01-auditoria.md §3](01-auditoria.md) tenga en la v3 un estado igual o mejor, comprobado con una prueba automática o, si requiere micrófono o audio, con una prueba manual documentada. Las filas ❌ del inventario (funciones que aún no existen) no forman parte de la paridad: son trabajo de fases posteriores.
