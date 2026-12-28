// Páginas para buscadores de las herramientas: afinador/, metronomo/, acordes/ y acordes/<acorde>/ (unas 250).
// Cada página es la propia app (que abre esa herramienta o ese acorde al cargar) con su título, descripción, dirección
// canónica y un texto con el contenido ya escrito en el HTML (diagramas incluidos), para que Google lo lea.
// Los acordes, sus formas y sus diagramas salen del mismo código de la app (compilado con Vite en modo SSR).
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { PAGE, crumbLd, esc, fetchSongs, page, songChords } from './build-songs.mjs';

const ROOT = resolve(new URL('../..', import.meta.url).pathname);
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const chordKey = (c) => { const m = /^([A-G])([#b]?)(.*)$/.exec(String(c).split('/')[0].trim()); return m ? `${(PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? 11 : 0)) % 12}|${m[3]}` : c; };
const H1 = 'style="font-size:1.6rem;font-weight:800"';
const QUALITY_ORDER = ['', 'm', '7', 'm7', 'maj7', '6', 'm6', '9', 'm9', 'maj9', 'add9', 'sus2', 'sus4', '7sus4', '11', '13', '5', 'dim', 'dim7', 'm7b5', 'aug'];

async function loadChordData() {
  const tmp = mkdtempSync(join(tmpdir(), 'trasteo-seo-'));
  execFileSync('npx', ['vite', 'build', '--ssr', '../tools/deploy/seo/chords-entry.ts', '--outDir', tmp, '--emptyOutDir', '--logLevel', 'warn'], { cwd: join(ROOT, 'app'), stdio: 'inherit' });
  const mod = await import(pathToFileURL(join(tmp, 'chords-entry.js')).href);
  const data = { pages: mod.chordPages(), nameEs: mod.chordNameEs, qualityEs: mod.QUALITY_ES };
  rmSync(tmp, { recursive: true, force: true });
  return data;
}

export async function buildSeoPages(out, built, { base = '/', site = 'https://trasteo.app/' } = {}) {
  const urls = [];
  const write = (path, opts) => { mkdirSync(join(out, path), { recursive: true }); writeFileSync(join(out, path, 'index.html'), page(built, base, site, { ...opts, path })); urls.push(site + path); };

  // ---- Afinador ----
  {
    const crumbs = [['Trasteo', ''], ['Afinador', null]];
    write('afinador/', {
      title: 'Afinador de guitarra online gratis (con micrófono) | Trasteo',
      description: 'Afina tu guitarra gratis con el micrófono del móvil o del ordenador: afinación estándar (Mi La Re Sol Si Mi), afinaciones alternativas, ukelele y bajo. Sin instalar nada.',
      jsonld: [{ '@context': 'https://schema.org', '@type': 'WebApplication', name: 'Afinador de guitarra · Trasteo', url: `${site}afinador/`, applicationCategory: 'MusicApplication', operatingSystem: 'Web', offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' } }, crumbLd(site, crumbs)],
      body: PAGE(base, crumbs, `<h1 ${H1}>Afinador de guitarra online</h1>
<p>Afina tu guitarra gratis con el micrófono de tu móvil o de tu ordenador. Toca una cuerda y el afinador te dice qué nota suena y si tienes que apretar o aflojar la clavija.</p>
<h2>Afinación estándar de la guitarra</h2>
<p>De la cuerda más grave (6.ª) a la más aguda (1.ª): <strong>Mi (E) – La (A) – Re (D) – Sol (G) – Si (B) – Mi (E)</strong>.</p>
<h2>Cómo usarlo</h2>
<ol><li>Pulsa «Activar micrófono» y da permiso.</li><li>Toca una sola cuerda y déjala sonar.</li><li>Si la aguja se va a la izquierda, la cuerda está baja: tensa la clavija. Si se va a la derecha, aflójala.</li><li>Cuando se ponga en verde, pasa a la siguiente.</li></ol>
<p>También tiene afinaciones alternativas (Drop D, Open G, DADGAD, medio tono abajo…), ukelele y bajo.</p>
<p><a href="${base}?vista=afinador">Abrir el afinador</a> · <a href="${base}metronomo/">Metrónomo</a> · <a href="${base}acordes/">Acordes de guitarra</a></p>`),
    });
  }
  // ---- Metrónomo ----
  {
    const crumbs = [['Trasteo', ''], ['Metrónomo', null]];
    write('metronomo/', {
      title: 'Metrónomo online gratis para guitarra | Trasteo',
      description: 'Metrónomo online gratis: elige el tempo (BPM), compás de 4/4 o 3/4 y «Tap» para sacar el tempo de una canción tocando al ritmo. Funciona en el móvil.',
      jsonld: [{ '@context': 'https://schema.org', '@type': 'WebApplication', name: 'Metrónomo · Trasteo', url: `${site}metronomo/`, applicationCategory: 'MusicApplication', operatingSystem: 'Web', offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' } }, crumbLd(site, crumbs)],
      body: PAGE(base, crumbs, `<h1 ${H1}>Metrónomo online</h1>
<p>Un metrónomo gratis para practicar con la guitarra o cualquier instrumento: elige los BPM, el compás (4/4 o 3/4) y empieza. El primer tiempo de cada compás suena más fuerte.</p>
<h2>¿Qué tempo uso?</h2>
<p>Balada: 60–80 BPM · Pop: 90–120 BPM · Rock: 110–140 BPM · Rumba: 100–120 BPM. Si una canción se te resiste, bájale 20 BPM y ve subiendo de 5 en 5.</p>
<p>Con «Tap» puedes pulsar al ritmo de una canción para saber a qué tempo va.</p>
<p><a href="${base}?vista=metronomo">Abrir el metrónomo</a> · <a href="${base}afinador/">Afinador</a> · <a href="${base}acordes/">Acordes de guitarra</a></p>`),
    });
  }
  // ---- Acordes ----
  let data;
  try { data = await loadChordData(); } catch (e) { console.warn('Sin páginas de acordes:', e.message); return urls; }
  let songs = [];
  try { songs = (await fetchSongs()).map((s) => ({ s, keys: new Set(songChords(s.raw_content).map(chordKey)) })); } catch { /* sin catálogo: páginas sin canciones */ }
  const { pages, nameEs, qualityEs } = data;
  const byKey = new Map(pages.map((p) => [chordKey(p.chord), p]));
  const rootOf = (c) => /^[A-G][#b]?/.exec(c)[0];
  for (const p of pages) {
    const name = nameEs(p.chord);
    const crumbs = [['Trasteo', ''], ['Acordes', 'acordes/'], [p.chord, null]];
    const withIt = songs.filter((x) => x.keys.has(chordKey(p.chord))).slice(0, 20);
    const sameRoot = pages.filter((o) => rootOf(o.chord) === rootOf(p.chord) && o !== p);
    const sameQ = pages.filter((o) => o.quality === p.quality && o !== p);
    const n = p.diagrams.length;
    write(`acordes/${p.slug}/`, {
      title: `Acorde ${p.chord} (${name}) en guitarra: cómo se toca | Trasteo`,
      description: `Cómo tocar el acorde ${p.chord} (${name}) en guitarra: diagrama${n > 1 ? ` y ${n} formas` : ''}, notas (${p.notes.join(', ')})${withIt.length ? ` y canciones con ${p.chord}` : ''}.`,
      jsonld: crumbLd(site, crumbs),
      body: PAGE(base, crumbs, `<h1 ${H1}>Acorde ${esc(p.chord)} (${esc(name)}) en guitarra</h1>
<p>El acorde <strong>${esc(p.chord)}</strong> (${esc(name)}) tiene las notas <strong>${esc(p.notes.join(', '))}</strong>.${n > 1 ? ` Aquí tienes ${n} formas de tocarlo en la guitarra; la primera es la más habitual.` : ''}</p>
<div style="display:flex;flex-wrap:wrap;gap:16px">${p.diagrams.map((svg, i) => `<figure style="margin:0;width:150px;text-align:center">${svg}<figcaption style="font-size:13px">Forma ${i + 1}${p.shapes[i] ? ` · <code>${esc(p.shapes[i])}</code>` : ''}</figcaption></figure>`).join('')}</div>
<p style="font-size:13px">En la notación de la forma, cada carácter es una cuerda de la 6.ª (grave) a la 1.ª (aguda): «x» no se toca, «0» al aire y el número es el traste.</p>
${withIt.length ? `<h2>Canciones con ${esc(p.chord)}</h2><ul>${withIt.map(({ s }) => `<li><a href="${base}cancion/${esc(s.slug || `id-${s.id}`)}/">${esc(s.title)}</a> — ${esc(s.artist || '')}</li>`).join('')}</ul>` : ''}
<h2>Otros acordes de ${esc(nameEs(rootOf(p.chord)).replace(/ mayor$/, ''))}</h2><p>${sameRoot.map((o) => `<a href="${base}acordes/${o.slug}/">${esc(o.chord)}</a>`).join(' · ')}</p>
<h2>Otros acordes ${esc(qualityEs[p.quality] || p.quality)}</h2><p>${sameQ.map((o) => `<a href="${base}acordes/${o.slug}/">${esc(o.chord)}</a>`).join(' · ')}</p>
<p>Abre ${esc(p.chord)} en el diccionario de Trasteo para oírlo, ver sus arpegios y verlo en ukelele, piano o bajo.</p>`),
    });
  }
  void byKey;
  {
    const crumbs = [['Trasteo', ''], ['Acordes', null]];
    const groups = QUALITY_ORDER.map((q) => [q, pages.filter((p) => p.quality === q)]).filter(([, l]) => l.length);
    write('acordes/', {
      title: 'Acordes de guitarra: diagramas de todos los acordes | Trasteo',
      description: `Diccionario de acordes de guitarra con diagramas: ${pages.length} acordes (mayores, menores, séptimas, sus, add9, disminuidos…) con sus formas, notas y canciones.`,
      jsonld: crumbLd(site, crumbs),
      body: PAGE(base, crumbs, `<h1 ${H1}>Acordes de guitarra</h1>
<p>Todos los acordes de guitarra con su diagrama, sus distintas formas y las notas que los forman. Empieza por los mayores y menores; son los que más se usan.</p>
${groups.map(([q, l]) => `<h2>${esc(q === '' ? 'Acordes mayores' : q === 'm' ? 'Acordes menores' : `Acordes ${qualityEs[q] || q} (${q})`)}</h2><p>${l.map((p) => `<a href="${base}acordes/${p.slug}/">${esc(p.chord)}</a>`).join(' · ')}</p>`).join('\n')}
<p><a href="${base}afinador/">Afinador</a> · <a href="${base}metronomo/">Metrónomo</a> · <a href="${base}cancion/">Canciones con acordes</a></p>`),
    });
  }
  return urls;
}

/** Añade direcciones al sitemap.xml que ya escribió buildSongPages. */
export function addToSitemap(out, urls) {
  const f = join(out, 'sitemap.xml');
  let x; try { x = readFileSync(f, 'utf8'); } catch { return; }
  writeFileSync(f, x.replace('</urlset>', `${urls.map((u) => `  <url><loc>${esc(u)}</loc></url>`).join('\n')}\n</urlset>`));
}
