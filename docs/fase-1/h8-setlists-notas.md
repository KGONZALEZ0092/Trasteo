# H8 · Activar la sincronización de setlists y notas

**Problema (B19):** la app guarda setlists y notas en las tablas `user_setlists` y `user_song_notes`, que no existen en Supabase. Esos datos solo viven en el dispositivo, aunque el usuario haya iniciado sesión.

**Riesgo descubierto al preparar el arreglo:** cada setlist guarda, además de sus canciones, la transposición de cada canción (`songMeta`). La app actual no la envía a la nube y, al sincronizar, **sustituye la setlist local por la de la nube**. Si se crean las tablas sin más, los usuarios con sesión pierden esas transposiciones. Lo he reproducido en el navegador (ver «Pruebas»).

## Qué contiene

| Archivo | Qué hace |
|---|---|
| `supabase/migrations/20261219120000_user_setlists_y_notas.sql` | Crea las dos tablas con el formato exacto que usa la app, más la columna `song_meta`. Activa RLS: cada usuario solo lee, crea, edita y borra lo suyo. Sin acceso para visitantes. Borrado en cascada al eliminar la cuenta. Se puede ejecutar dos veces sin problema. |
| `supabase/migrations/…rollback.sql` | Deshace la migración (borra las tablas y lo sincronizado en la nube; lo local no se toca). |
| `index.html` (7 líneas) | Envía y lee `song_meta`. Al fusionar, conserva lo que solo existe en local. |
| `supabase/tests/` | Simulación de Supabase y 10 pruebas de seguridad para PostgreSQL. |
| `tools/qa/h8-songmeta.js` | Prueba en navegador del riesgo y de su solución. |

## Orden de los pasos (importante)

1. **Publica primero el parche de `index.html`** (fusionar esta rama en `main`). Sin las tablas, el parche no cambia nada: la sincronización sigue fallando en silencio, como hoy.
2. **Después, ejecuta el SQL:** Supabase → *SQL Editor* → pega el contenido de `20261219120000_user_setlists_y_notas.sql` → *Run*.
3. **Comprueba** en el mismo editor:
   ```sql
   select tablename, rowsecurity from pg_tables where tablename in ('user_setlists','user_song_notes');  -- 2 filas, rowsecurity = true
   select tablename, policyname, cmd from pg_policies where tablename in ('user_setlists','user_song_notes'); -- 8 políticas
   ```
4. Abre Trasteo con tu cuenta en dos dispositivos: crea una setlist en uno, cambia el tono de una canción dentro de ella y comprueba que aparece en el otro.

Si algo va mal: ejecuta el archivo `.rollback.sql`.

> Un usuario que tenga la app actual abierta (sin recargar) en el momento de ejecutar el SQL sigue usando el código antiguo hasta que recargue. Como la app pide la página a la red antes que a la caché, basta con recargar. Para minimizar el riesgo, deja pasar unas horas entre el paso 1 y el 2.

## Pruebas ejecutadas (resultados reales)

**Seguridad (PostgreSQL 16 local con roles `anon`/`authenticated` y `auth.uid()` como en Supabase):**
10/10 superadas. Ana guarda y actualiza sus notas y setlists con el formato de la app. Beto no ve, no modifica, no borra, no crea a nombre de Ana ni se apropia de su setlist reutilizando el id. Ana no puede cambiar el propietario. Un visitante no tiene acceso. Se rechazan formatos inválidos. El borrado de la cuenta elimina los datos en cascada.
- Idempotencia: la migración aplicada dos veces seguidas no da errores.
- Las pruebas detectan fallos: con una política de lectura abierta (`using (true)`), la prueba 2 falla («Beto ve notas ajenas»).
- Marcha atrás: el `rollback` elimina las dos tablas.
- Identificadores numéricos: `song_id = 12` (número en JSON) se guarda como texto `'12'`, que es la conversión que hace la API de Supabase.

**Navegador (Supabase simulado con las tablas ya creadas, usuario con sesión):**

| Escenario | App actual | App con parche |
|---|---|---|
| A · mismo dispositivo: ¿se conserva la transposición por canción tras sincronizar? | ❌ se pierde | ✅ se conserva y se envía a la nube |
| B · dispositivo nuevo: ¿se recupera de la nube? | ❌ no | ✅ sí |

**Regresión de la app con parche:** `tools/qa/smoke-v2.js`, 0 errores en escritorio y móvil, 224/224 manejadores.

Para repetirlas:
```bash
# SQL (necesita PostgreSQL 14+ de pruebas, nunca el de producción)
psql -d prueba -f supabase/tests/supabase_shim.sql
psql -d prueba -f supabase/migrations/20261219120000_user_setlists_y_notas.sql
psql -d prueba -f supabase/tests/h8_rls.test.sql
# Navegador
npm i --no-save playwright @supabase/supabase-js@2 && node tools/qa/h8-songmeta.js index.html
```

## Lo que H8 no arregla
- La app sigue sin avisar al usuario si la sincronización falla (se arreglará en la v3, que sí lo indicará).
- `custom_songs` (usada al borrar la cuenta) no se crea: la app ya no guarda canciones ahí. El borrado de cuenta sigue roto por B1 (hotfix H1, pendiente de tu autorización).
