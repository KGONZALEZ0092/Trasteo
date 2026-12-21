// Monta la web publicada (GitHub Pages) en la carpeta indicada:
//  · /Trasteo/            → Trasteo 3.0 (app/dist, compilada con TRASTEO_BASE=/Trasteo/ y
//                           VITE_CLASSIC_PATH=/Trasteo/clasica/), con su service worker (sw.js), manifest.json e icons/.
//  · /Trasteo/clasica/    → Trasteo clásico (index.html de la raíz del repositorio) para lo que la v3 aún no tiene:
//                           usa el manifiesto, los iconos y el service worker de la raíz, y lleva un botón
//                           «Volver a Trasteo».
//  · /Trasteo/v3/         → redirige a /Trasteo/ (enlaces antiguos de la vista previa).
//  · /Trasteo/index1.html → igual que antes.
// Uso: node tools/deploy/build-site.mjs _site
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(new URL('../..', import.meta.url).pathname);
const OUT = resolve(process.argv[2] || '_site');
const dist = process.env.APP_DIST ? resolve(process.env.APP_DIST) : join(ROOT, 'app/dist');
if (!existsSync(join(dist, 'index.html'))) throw new Error('Falta app/dist: compila antes la app (npm run build en app/)');
const built = readFileSync(join(dist, 'index.html'), 'utf8');
if (!/src="\/Trasteo\/assets\//.test(built)) throw new Error('app/dist no está compilada para /Trasteo/ (TRASTEO_BASE=/Trasteo/)');

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
cpSync(dist, OUT, { recursive: true });
cpSync(join(ROOT, 'manifest.json'), join(OUT, 'manifest.json'));
cpSync(join(ROOT, 'icons'), join(OUT, 'icons'), { recursive: true });
if (existsSync(join(ROOT, 'index1.html'))) cpSync(join(ROOT, 'index1.html'), join(OUT, 'index1.html'));

// Trasteo clásico
let classic = readFileSync(join(ROOT, 'index.html'), 'utf8');
const swap = (from, to, what) => {
  const n = classic.split(from).length - 1;
  if (n < 1) throw new Error(`Trasteo clásico: no se encontró ${what} (${from})`);
  classic = classic.split(from).join(to);
};
swap('<link rel="manifest" href="manifest.json">', '<link rel="manifest" href="../manifest.json">', 'el manifiesto');
swap('href="icons/', 'href="../icons/', 'los iconos');
swap("navigator.serviceWorker.register('sw.js')", "navigator.serviceWorker.register('../sw.js')", 'el registro del service worker');
swap('<meta charset="UTF-8">', '<meta charset="UTF-8">\n    <meta name="robots" content="noindex">', 'el charset');
const BACK = `
    <!-- Trasteo clásico: botón para volver a Trasteo (3.0), en la raíz -->
    <a id="classic-back" href="../" aria-label="Volver a Trasteo" style="position:fixed;left:10px;bottom:calc(env(safe-area-inset-bottom,0px) + 84px);z-index:60;display:flex;align-items:center;gap:6px;padding:7px 12px;border-radius:999px;background:#09090B;color:#FDE68A;font:800 12px Inter,system-ui,sans-serif;text-decoration:none;box-shadow:0 4px 14px rgba(0,0,0,.35);border:1px solid #F59E0B">
      <span aria-hidden="true">‹</span> Volver a Trasteo
    </a>
    <style>@media (min-width:1024px){#classic-back{bottom:16px!important}} body.fullscreen-active #classic-back{display:none!important}</style>
`;
swap('</body>', `${BACK}</body>`, 'el final de la página');
mkdirSync(join(OUT, 'clasica'), { recursive: true });
// Detector de acordes compartido con la v3 (lo usa el Mástil): junto a la página clásica.
cpSync(join(ROOT, 'chord-detector.js'), join(OUT, 'clasica', 'chord-detector.js'));
writeFileSync(join(OUT, 'clasica/index.html'), classic);

// Vista previa antigua
mkdirSync(join(OUT, 'v3'), { recursive: true });
writeFileSync(join(OUT, 'v3/index.html'), `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><meta name="robots" content="noindex"><title>Trasteo</title>
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><link rel="manifest" href="../manifest.json"><link rel="apple-touch-icon" href="../icons/icon-180.png">
<script>location.replace('../' + location.search + location.hash);</script></head>
<body><a href="../">Trasteo</a></body></html>
`);
writeFileSync(join(OUT, '.nojekyll'), '');
console.log('Web montada en', OUT);
