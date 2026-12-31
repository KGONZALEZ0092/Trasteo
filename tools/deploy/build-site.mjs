// Monta la web publicada (GitHub Pages) en la carpeta indicada:
//  · /Trasteo/            → Trasteo 3.0 (app/dist, compilada con TRASTEO_BASE=/Trasteo/ y VITE_PUBLISHED=1),
//                           con su service worker (sw.js), manifest.json e icons/.
//  · /Trasteo/clasica/    → redirige a /Trasteo/ con sus parámetros (Trasteo clásico está retirado; su código
//                           sigue en index.html de la raíz del repositorio y en el historial de Git).
//  · /Trasteo/v3/         → redirige a /Trasteo/ (enlaces antiguos de la vista previa).
//  · /Trasteo/index1.html → igual que antes.
// Uso: node tools/deploy/build-site.mjs _site
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildSongPages } from './build-songs.mjs';
import { addToSitemap, buildSeoPages } from './build-seo.mjs';

const ROOT = resolve(new URL('../..', import.meta.url).pathname);
const OUT = resolve(process.argv[2] || '_site');
const dist = process.env.APP_DIST ? resolve(process.env.APP_DIST) : join(ROOT, 'app/dist');
if (!existsSync(join(dist, 'index.html'))) throw new Error('Falta app/dist: compila antes la app (npm run build en app/)');
const built = readFileSync(join(dist, 'index.html'), 'utf8');
// Ruta base de la web: «/» en trasteo.app (la de GitHub Pages era «/Trasteo/»). Debe coincidir con TRASTEO_BASE al compilar.
const BASE = process.env.SITE_BASE || '/';
const SITE = process.env.SITE_URL || 'https://trasteo.app/';
if (!built.includes(`src="${BASE}assets/`)) throw new Error(`app/dist no está compilada para ${BASE} (TRASTEO_BASE=${BASE})`);

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
cpSync(dist, OUT, { recursive: true });
cpSync(join(ROOT, 'manifest.json'), join(OUT, 'manifest.json'));
cpSync(join(ROOT, 'icons'), join(OUT, 'icons'), { recursive: true });
// Verificación de la app de Android (Trusted Web Activity): Android comprueba que trasteo.app autoriza a la app.
if (existsSync(join(ROOT, '.well-known'))) cpSync(join(ROOT, '.well-known'), join(OUT, '.well-known'), { recursive: true });
if (existsSync(join(ROOT, 'index1.html'))) cpSync(join(ROOT, 'index1.html'), join(OUT, 'index1.html'));

// Trasteo clásico está retirado: sus direcciones llevan a la v3 con sus parámetros (?vista=, ?cancion=…), que la
// v3 entiende. Usa el mismo service worker de la raíz, así que no queda ninguna copia antigua guardada aparte.
const REDIRECT = (title) => `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><meta name="robots" content="noindex"><title>${title}</title>
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><link rel="manifest" href="../manifest.json"><link rel="apple-touch-icon" href="../icons/icon-180.png">
<script>location.replace('../' + location.search + location.hash);</script></head>
<body><a href="../">Trasteo</a></body></html>
`;
// Direcciones públicas del aviso legal (las pide Google para «Iniciar sesión con Google»): la app abre esa parte.
for (const [dir, title] of [['privacidad', 'Política de privacidad · Trasteo'], ['condiciones', 'Condiciones de uso · Trasteo'], ['aviso-legal', 'Aviso legal · Trasteo']]) {
  mkdirSync(join(OUT, dir), { recursive: true });
  writeFileSync(join(OUT, dir, 'index.html'), built.replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`).replace(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${SITE}${dir}/">`));
}
mkdirSync(join(OUT, 'clasica'), { recursive: true });
writeFileSync(join(OUT, 'clasica/index.html'), REDIRECT('Trasteo'));

// Vista previa antigua
mkdirSync(join(OUT, 'v3'), { recursive: true });
writeFileSync(join(OUT, 'v3/index.html'), REDIRECT('Trasteo'));
writeFileSync(join(OUT, '.nojekyll'), '');
const nSongs = await buildSongPages(OUT, built, { base: BASE, site: SITE });
const seoUrls = await buildSeoPages(OUT, built, { base: BASE, site: SITE });
addToSitemap(OUT, seoUrls);
console.log('Páginas de herramientas y acordes:', seoUrls.length);
// Enlaces antiguos de GitHub Pages (kgonzalez0092.github.io/Trasteo/…): GitHub los redirige a trasteo.app/Trasteo/…;
// aquí se quita el «/Trasteo» para llegar a la misma página (canción, ?vista=…, compartidos, retos).
if (BASE === '/') {
  const OLD = `<script>(function(){var p=location.pathname;if(p==='/Trasteo'||p.indexOf('/Trasteo/')===0){p=p.slice(8);['/clasica','/v3'].forEach(function(x){if(p.indexOf(x)===0)p=p.slice(x.length);});if(p.charAt(0)!=='/')p='/'+p;location.replace(p+location.search+location.hash);}})();</script>`;
  for (const f of ['404.html']) writeFileSync(join(OUT, f), readFileSync(join(OUT, f), 'utf8').replace('<head>', '<head>\n    ' + OLD));
  mkdirSync(join(OUT, 'Trasteo'), { recursive: true });
  writeFileSync(join(OUT, 'Trasteo/index.html'), `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><meta name="robots" content="noindex"><title>Trasteo</title>${OLD}</head><body><a href="/">Trasteo</a></body></html>\n`);
  writeFileSync(join(OUT, 'CNAME'), new URL(SITE).hostname + '\n');
}
console.log('Páginas de canciones:', nSongs);
console.log('Web montada en', OUT);
