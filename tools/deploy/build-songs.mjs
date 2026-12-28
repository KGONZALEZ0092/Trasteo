// Páginas estáticas de canciones para buscadores (SEO).
// Por cada canción del catálogo público crea <web>/cancion/<artista>/<título>/index.html: la propia app (que abre esa
// canción al cargar) con título, descripción, dirección canónica y la letra con acordes ya escrita en el HTML, para que
// Google la lea sin ejecutar JavaScript. Además: cancion/index.html (índice con enlaces), sitemap.xml, robots.txt y
// 404.html (direcciones nuevas que aún no tienen página: carga la app igualmente).
// Solo lee el catálogo público con la clave publicable (la misma que usa la web); no escribe nada en la base de datos.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SUPABASE_URL = 'https://wgnavlpkhyquxiihfbmp.supabase.co';
const PUBLISHABLE_KEY = 'sb_publishable_g2zU5bjlVbI3sv1VCJBG3A_x5XaUKcv';

export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const CHORD = /\[([^\]\n]{1,12})\]/g;

const CHORD_TOKEN = /^[A-G][#b]?(?:m|maj|min|dim|aug|sus|add|M)?[0-9]*(?:(?:sus|add|maj|b|#)[0-9]+)*(?:\/[A-G][#b]?)?$/;
const isChordLine = (line) => { const t = line.trim().split(/\s+/).filter(Boolean); return t.length > 0 && t.every((x) => CHORD_TOKEN.test(x)); };
/** Acordes de la canción, en orden de aparición: entre corchetes ([Am]) o en líneas de solo acordes. */
export function songChords(raw) {
  const out = [];
  const add = (c) => { c = c.trim(); if (c && !out.includes(c)) out.push(c); };
  for (const line of String(raw || '').split(/\r?\n/)) {
    if (line.includes('[')) for (const m of line.matchAll(CHORD)) add(m[1]);
    else if (isChordLine(line)) line.trim().split(/\s+/).forEach(add);
  }
  return out;
}

/** Líneas de acordes encima de la letra, como en un cancionero (texto monoespaciado). */
export function chordSheet(raw) {
  const lines = [];
  for (const line of String(raw || '').replace(/\r/g, '').split('\n')) {
    let lyric = '', chords = '', last = 0;
    for (const m of line.matchAll(CHORD)) {
      lyric += line.slice(last, m.index); last = m.index + m[0].length;
      const pos = Math.max(lyric.length, chords.length ? chords.length + 1 : 0);
      chords = chords.padEnd(pos) + m[1].trim();
    }
    lyric += line.slice(last);
    if (chords.trim()) lines.push(chords.replace(/\s+$/, ''));
    lines.push(lyric.replace(/\s+$/, ''));
  }
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export async function fetchSongs() {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/songs?select=id,slug,title,artist,raw_content,updated_at&order=id`, {
      headers: { apikey: PUBLISHABLE_KEY, Authorization: `Bearer ${PUBLISHABLE_KEY}`, Range: `${from}-${from + 999}` },
    });
    if (!r.ok) throw new Error(`Supabase ${r.status}`);
    const page = await r.json();
    rows.push(...page);
    if (page.length < 1000) break;
  }
  return rows.filter((s) => s.title && s.raw_content);
}

const songDir = (s) => (s.slug ? s.slug : `id-${s.id}`);

function withHead(html, base, head) {
  return html.replace(/<head>/, `<head>\n    <base href="${base}">`).replace(/<\/head>/, `${head}\n  </head>`);
}

export function page(built, base, site, { title, description, path, body, jsonld }) {
  let html = built
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(description)}">`);
  const url = site + path;
  html = withHead(html, base, `    <link rel="canonical" href="${esc(url)}">
    <meta property="og:type" content="website"><meta property="og:site_name" content="Trasteo">
    <meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${esc(url)}">
${jsonld ? `    <script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, '\\u003c')}</script>` : ''}`);
  // La app sustituye este contenido al arrancar (y abre la canción); mientras tanto, y para los buscadores, se ve la letra.
  return html.replace(/<div id="root"([^>]*)><\/div>/, `<div id="root"$1>${body}</div>`);
}

// Acordes que se tocan sin cejilla en la primera posición (para el texto «acordes fáciles, sin cejilla»).
const OPEN_CHORDS = new Set(['C', 'D', 'E', 'G', 'A', 'Am', 'Em', 'Dm', 'A7', 'B7', 'C7', 'D7', 'E7', 'G7', 'Am7', 'Em7', 'Dm7', 'Cmaj7', 'Fmaj7', 'Gmaj7', 'Dmaj7', 'Amaj7', 'Emaj7',
  'Asus2', 'Asus4', 'Dsus2', 'Dsus4', 'Esus4', 'Csus2', 'Gsus4', 'Cadd9', 'Gadd9', 'D/F#', 'G/B', 'C/G', 'C/E', 'Am/G', 'A/C#', 'D/A', 'E7sus4', 'A7sus4']);
const XMAS = /villancico|navidad|christmas|jingle bells|noche de paz|silent night|deck the hall|we wish you|campana sobre campana|los peces en el r[ií]o|arre,? borriquito|hark|o come all|adeste|o come,? all ye|joy to the world|first noel|god rest ye|bethlehem|away in a manger|angels we have heard|wenceslas|we three kings|midnight clear|tannenbaum|christmas tree|housetop|saint nicholas|what child|go tell it|holy night|chiquirrit|pastores|nanita|tutaina|madre, en la puerta/i;
export const PAGE = (base, crumbs, inner) => `<style>.seo h2{font-size:1.15rem;font-weight:800;margin:20px 0 6px}.seo p{margin:6px 0}.seo ul,.seo ol{padding-left:22px;margin:6px 0}.seo ul{list-style:disc}.seo ol{list-style:decimal}.seo a{color:#b45309;text-decoration:underline}.seo figure svg{width:100%;height:auto}</style>
<main class="seo max-w-3xl mx-auto p-5" style="font-family:system-ui,sans-serif">
<p>${crumbs.map(([n, h]) => (h ? `<a href="${base}${h}">${esc(n)}</a>` : esc(n))).join(' › ')}</p>
${inner}
</main>`;
export const crumbLd = (site, crumbs) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map(([n, h], i) => ({ '@type': 'ListItem', position: i + 1, name: n, ...(h !== null ? { item: `${site}${h}` } : {}) })) });

export async function buildSongPages(out, built, { base = '/', site = 'https://trasteo.app/' } = {}) {
  writeFileSync(join(out, '404.html'), withHead(built, base, ''));
  let songs;
  try { songs = await fetchSongs(); } catch (e) { console.warn('Sin páginas de canciones (no se pudo leer el catálogo):', e.message); return 0; }
  const links = [];
  for (const s of songs) {
    const dir = songDir(s);
    const artist = s.artist || 'Desconocido';
    const chords = songChords(s.raw_content);
    const title = `${s.title} — ${artist} · Acordes y letra para guitarra | Trasteo`;
    const description = `Acordes de «${s.title}» (${artist}) para guitarra${chords.length ? `: ${chords.slice(0, 8).join(', ')}` : ''}${chords.length && chords.every((c) => OPEN_CHORDS.has(c)) ? ', fáciles y sin cejilla' : ''}. Letra con acordes, transposición, cejilla, diagramas y banda de acompañamiento en Trasteo.`;
    const artistDir = dir.includes('/') ? dir.split('/')[0] : null;
    const easy = chords.length > 0 && chords.every((c) => OPEN_CHORDS.has(c));
    const xmas = XMAS.test(`${artist} ${s.title}`);
    const crumbs = [['Trasteo', ''], ['Canciones', 'cancion/'], ...(artistDir ? [[artist, `cancion/${artistDir}/`]] : []), [s.title, null]];
    const intro = chords.length
      ? `«${s.title}» se toca con ${chords.length} acorde${chords.length === 1 ? '' : 's'}: ${chords.join(', ')}.${easy ? ' Son acordes fáciles, sin cejilla: ideal para empezar con la guitarra.' : ' Si alguno se te resiste, en Trasteo puedes pedir una versión más fácil o poner la cejilla para tocarla con acordes más sencillos.'}`
      : '';
    const body = PAGE(base, crumbs, `<h1 style="font-size:1.6rem;font-weight:800">${esc(s.title)} · acordes y letra</h1>
<p>${esc(artist)}${xmas ? ` · <a href="${base}cancion/villancicos/">Villancicos</a>` : ''}</p>
${intro ? `<p>${esc(intro)}</p>` : ''}
<pre style="white-space:pre-wrap;font-size:15px;line-height:1.5">${esc(chordSheet(s.raw_content))}</pre>
<p>Abre la canción en Trasteo para transponerla, ver los diagramas de cada acorde, activar el desplazamiento automático o tocarla con banda de acompañamiento.</p>`);
    const jsonld = [{ '@context': 'https://schema.org', '@type': 'MusicComposition', name: s.title, composer: { '@type': 'Person', name: artist }, url: `${site}cancion/${dir}/`, inLanguage: 'es', ...(xmas ? { genre: 'Villancico' } : {}) }, crumbLd(site, crumbs)];
    mkdirSync(join(out, 'cancion', dir), { recursive: true });
    writeFileSync(join(out, 'cancion', dir, 'index.html'), page(built, base, site, { title, description, path: `cancion/${dir}/`, body, jsonld }));
    links.push({ s, dir, artist, artistDir, xmas, easy });
  }
  links.sort((a, b) => a.s.title.localeCompare(b.s.title, 'es'));
  const item = ({ s, dir, artist, easy }, withArtist = true) => `<li><a href="${base}cancion/${esc(dir)}/">${esc(s.title)}</a>${withArtist ? ` — ${esc(artist)}` : ''}${easy ? ' · <small>fácil, sin cejilla</small>' : ''}</li>`;
  // Páginas de autor (cancion/<autor>/) y de villancicos: más puertas de entrada desde Google.
  const groups = new Map();
  for (const l of links) if (l.artistDir) { if (!groups.has(l.artistDir)) groups.set(l.artistDir, { name: l.artist, items: [] }); groups.get(l.artistDir).items.push(l); }
  const extra = [];
  for (const [g, { name, items }] of groups) {
    const crumbs = [['Trasteo', ''], ['Canciones', 'cancion/'], [name, null]];
    writeFileSync(join(out, 'cancion', g, 'index.html'), page(built, base, site, {
      title: `${name}: canciones con acordes para guitarra | Trasteo`,
      description: `${items.length} canción${items.length === 1 ? '' : 'es'} de ${name} con letra y acordes para guitarra: ${items.slice(0, 5).map((l) => l.s.title).join(', ')}.`,
      path: `cancion/${g}/`, body: PAGE(base, crumbs, `<h1 style="font-size:1.6rem;font-weight:800">${esc(name)}: acordes para guitarra</h1><ul>\n${items.map((l) => item(l, false)).join('\n')}\n</ul>`), jsonld: crumbLd(site, crumbs),
    }));
    extra.push(`cancion/${g}/`);
  }
  const xmasList = links.filter((l) => l.xmas);
  if (xmasList.length) {
    const crumbs = [['Trasteo', ''], ['Canciones', 'cancion/'], ['Villancicos', null]];
    mkdirSync(join(out, 'cancion', 'villancicos'), { recursive: true });
    writeFileSync(join(out, 'cancion', 'villancicos', 'index.html'), page(built, base, site, {
      title: 'Villancicos con acordes para guitarra (fáciles) | Trasteo',
      description: `${xmasList.length} villancicos con letra y acordes para guitarra: ${xmasList.slice(0, 5).map((l) => l.s.title).join(', ')}. Muchos con acordes fáciles, sin cejilla.`,
      path: 'cancion/villancicos/', body: PAGE(base, crumbs, `<h1 style="font-size:1.6rem;font-weight:800">Villancicos con acordes para guitarra</h1><p>Letras y acordes de villancicos para tocar en Navidad con la guitarra. Ábrelos en Trasteo para transponerlos a tu tono o tocarlos con banda.</p><ul>\n${xmasList.map((l) => item(l)).join('\n')}\n</ul>`), jsonld: crumbLd(site, crumbs),
    }));
    extra.push('cancion/villancicos/');
  }
  const byArtist = [...groups.entries()].sort((a, b) => a[1].name.localeCompare(b[1].name, 'es')).map(([g, { name, items }]) => `<li><a href="${base}cancion/${esc(g)}/">${esc(name)}</a> (${items.length})</li>`).join('\n');
  writeFileSync(join(out, 'cancion', 'index.html'), page(built, base, site, {
    title: 'Canciones con acordes para guitarra | Trasteo',
    description: `${links.length} canciones con letra y acordes para guitarra en Trasteo: transposición, cejilla, diagramas y banda de acompañamiento.`,
    path: 'cancion/', body: PAGE(base, [['Trasteo', ''], ['Canciones', null]], `<h1 style="font-size:1.6rem;font-weight:800">Canciones con acordes</h1>${xmasList.length ? `<p><a href="${base}cancion/villancicos/">Villancicos (${xmasList.length})</a></p>` : ''}<h2>Por autor</h2><ul>\n${byArtist}\n</ul><h2>Todas</h2><ul>\n${links.map((l) => item(l)).join('\n')}\n</ul>`),
  }));
  const day = (d) => (d ? String(d).slice(0, 10) : undefined);
  const urls = [{ loc: site }, { loc: `${site}cancion/` }, ...extra.map((e) => ({ loc: `${site}${e}` })), ...links.map(({ s, dir }) => ({ loc: `${site}cancion/${dir}/`, lastmod: day(s.updated_at) }))];
  writeFileSync(join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${esc(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`);
  writeFileSync(join(out, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${site}sitemap.xml\n`);
  return links.length;
}
