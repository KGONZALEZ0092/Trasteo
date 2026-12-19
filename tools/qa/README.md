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
