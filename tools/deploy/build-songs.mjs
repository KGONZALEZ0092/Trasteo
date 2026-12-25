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

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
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

async function fetchSongs() {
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

function page(built, base, site, { title, description, path, body, jsonld }) {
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

export async function buildSongPages(out, built, { base = '/Trasteo/', site = 'https://kgonzalez0092.github.io/Trasteo/' } = {}) {
  writeFileSync(join(out, '404.html'), withHead(built, base, ''));
  let songs;
  try { songs = await fetchSongs(); } catch (e) { console.warn('Sin páginas de canciones (no se pudo leer el catálogo):', e.message); return 0; }
  const links = [];
  for (const s of songs) {
    const dir = songDir(s);
    const artist = s.artist || 'Desconocido';
    const chords = songChords(s.raw_content);
    const title = `${s.title} — ${artist} · Acordes y letra para guitarra | Trasteo`;
    const description = `Acordes de «${s.title}» (${artist}) para guitarra${chords.length ? `: ${chords.slice(0, 8).join(', ')}` : ''}. Letra con acordes, transposición, cejilla, diagramas y banda de acompañamiento en Trasteo.`;
    const body = `<main class="max-w-3xl mx-auto p-5" style="font-family:system-ui,sans-serif">
<p><a href="${base}">Trasteo</a> › <a href="${base}cancion/">Canciones</a></p>
<h1 style="font-size:1.6rem;font-weight:800">${esc(s.title)}</h1>
<p>${esc(artist)}${chords.length ? ` · Acordes: ${esc(chords.join(' '))}` : ''}</p>
<pre style="white-space:pre-wrap;font-size:15px;line-height:1.5">${esc(chordSheet(s.raw_content))}</pre>
</main>`;
    const jsonld = { '@context': 'https://schema.org', '@type': 'MusicComposition', name: s.title, composer: { '@type': 'Person', name: artist }, url: `${site}cancion/${dir}/`, inLanguage: 'es' };
    mkdirSync(join(out, 'cancion', dir), { recursive: true });
    writeFileSync(join(out, 'cancion', dir, 'index.html'), page(built, base, site, { title, description, path: `cancion/${dir}/`, body, jsonld }));
    links.push({ s, dir, artist });
  }
  links.sort((a, b) => a.s.title.localeCompare(b.s.title, 'es'));
  const list = links.map(({ s, dir, artist }) => `<li><a href="${base}cancion/${esc(dir)}/">${esc(s.title)}</a> — ${esc(artist)}</li>`).join('\n');
  writeFileSync(join(out, 'cancion', 'index.html'), page(built, base, site, {
    title: 'Canciones con acordes para guitarra | Trasteo',
    description: `${links.length} canciones con letra y acordes para guitarra en Trasteo: transposición, cejilla, diagramas y banda de acompañamiento.`,
    path: 'cancion/', body: `<main class="max-w-3xl mx-auto p-5" style="font-family:system-ui,sans-serif"><p><a href="${base}">Trasteo</a></p><h1 style="font-size:1.6rem;font-weight:800">Canciones</h1><ul>\n${list}\n</ul></main>`,
  }));
  const day = (d) => (d ? String(d).slice(0, 10) : undefined);
  const urls = [{ loc: site }, { loc: `${site}cancion/` }, ...links.map(({ s, dir }) => ({ loc: `${site}cancion/${dir}/`, lastmod: day(s.updated_at) }))];
  writeFileSync(join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${esc(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`);
  writeFileSync(join(out, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${site}sitemap.xml\n`);
  return links.length;
}
