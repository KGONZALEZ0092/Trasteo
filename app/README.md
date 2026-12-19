# Trasteo 3.0 (en construcción)

Nueva versión de Trasteo: TypeScript + React + Vite + Tailwind. La app publicada sigue siendo `../index.html`
hasta que esta alcance la paridad funcional (ver `../docs/`).

```bash
npm ci
npm run dev        # http://localhost:5173/Trasteo/v3/
npm test           # incluye las pruebas de equivalencia con ../index.html
npm run typecheck
npm run build
```

## Estructura
- `src/music/`: núcleo musical (TS puro, sin React ni DOM). Cada función es un traslado fiel de `index.html`,
  verificado por `tests/equivalence.test.ts`.
- `src/ui/`: componentes visuales. `styles/legacy.css` y `styles/accent-themes.css` son copias literales de la
  app actual: no se editan a mano durante la migración.
- `tests/legacy.ts`: extrae funciones de `../index.html` para compararlas con su versión TS.

## Reglas
- `src/music/` no importa nada de React, del audio ni del DOM.
- Dependencias con versión fija; cada dependencia nueva se justifica en `docs/`.
- Ninguna pantalla muestra botones que todavía no funcionen.
