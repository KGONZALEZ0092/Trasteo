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
  const data = { pages: mod.chordPages(), nameEs: mod.chordNameEs, qualityEs: mod.QUALITY_ES, rhythms: mod.rhythmPages(), scales: mod.scalePages(), uke: mod.ukePages(), scaleSlug: mod.SCALE_SLUG, scaleName: mod.SCALE_NAME_ES };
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
  buildMorePages(write, data, songs, base, site);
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

const SYM_ES = { D: '↓ abajo', U: '↑ arriba', X: '✕ golpe (apagado con la palma o los dedos)', P: '♩ pulgar', R: '≋ rasgueado de abanico', A: '⟲ alzapúa (pulgar abajo y arriba)', a: '↓ abajo suave', p: '↓ pulgar al bajo', u: '↑ arriba suave' };
const SCALE_INFO = {
  pent_minor: 'Es la escala más usada para improvisar y hacer solos en rock, blues y pop. Tiene cinco notas, sin semitonos incómodos, así que casi nada suena mal sobre un acorde menor o un blues.',
  pent_major: 'Cinco notas con un sonido alegre y abierto: country, pop, rock clásico y solos sobre acordes mayores.',
  major: 'La escala de siete notas en la que se basa casi toda la música occidental (do, re, mi, fa, sol, la, si). Te sirve para melodías, para entender los acordes de una tonalidad y para armonizar.',
  minor: 'La escala menor natural (modo eólico): suena triste o épica. Es la base de las tonalidades menores y de muchos solos de rock y baladas.',
  blues: 'La pentatónica menor con una nota más, la «blue note» (quinta disminuida), que le da el sabor del blues y del rock.',
};
const easyNorm = (c) => String(c).split('/')[0].trim();
const BARRE_FREE = new Set(['C', 'D', 'E', 'G', 'A', 'Am', 'Em', 'Dm', 'A7', 'B7', 'C7', 'D7', 'E7', 'G7', 'Am7', 'Em7', 'Dm7', 'Cmaj7', 'Fmaj7', 'Gmaj7', 'Dmaj7', 'Amaj7', 'Emaj7', 'Asus2', 'Asus4', 'Dsus2', 'Dsus4', 'Esus4', 'Csus2', 'Gsus4', 'Cadd9', 'Gadd9', 'E7sus4', 'A7sus4', 'Esus2', 'A6', 'D6', 'E6', 'G6', 'C6', 'Em9', 'Am9', 'Emaj9', 'E9', 'A9', 'D9']);

function buildMorePages(write, data, songs, base, site) {
  const { rhythms, scales, uke, nameEs, qualityEs, scaleName } = data;
  const link = (h, t) => `<a href="${base}${h}">${esc(t)}</a>`;
  const nav = `<p style="margin-top:24px">${[['acordes/', 'Acordes de guitarra'], ['ukelele/acordes/', 'Acordes de ukelele'], ['escalas/', 'Escalas'], ['ritmos/', 'Ritmos y rasgueos'], ['canciones-faciles/', 'Canciones fáciles'], ['afinador/', 'Afinador'], ['metronomo/', 'Metrónomo']].map(([h, t]) => link(h, t)).join(' · ')}</p>`;
  // ---- Ritmos ----
  const cats = [...new Set(rhythms.map((r) => r.cat))];
  for (const r of rhythms) {
    const crumbs = [['Trasteo', ''], ['Ritmos', 'ritmos/'], [r.name, null]];
    const same = rhythms.filter((o) => o.cat === r.cat && o !== r);
    write(`ritmos/${r.id}/`, {
      title: `${r.name} en guitarra: rasgueo, compás y acordes | Trasteo`,
      description: `Cómo tocar ${r.name.toLowerCase()} en guitarra: patrón de rasgueo paso a paso, compás ${r.compas}, tempo de unos ${r.bpm} BPM${r.progs.length ? ' y progresiones de acordes que suenan a ' + r.name.toLowerCase() : ''}. Escúchalo y practícalo gratis.`,
      jsonld: crumbLd(site, crumbs),
      body: PAGE(base, crumbs, `<h1 ${H1}>${esc(r.name)} en guitarra</h1>
<p><strong>${esc(r.cat)}</strong> · Compás ${esc(r.compas)} · unos ${r.bpm} BPM</p>
<p>${esc(r.desc)}</p>
<h2>Patrón de rasgueo</h2>
${r.grid}
<p style="font-size:13px">${r.legend.map((c) => esc(SYM_ES[c] || c)).join(' · ')}. Los pasos resaltados llevan acento.</p>
<h2>Consejo</h2><p>${esc(r.tip)}</p>
${r.progs.length ? `<h2>Progresiones de acordes que suenan a ${esc(r.name.toLowerCase())}</h2><ul>${r.progs.map(([n, ch]) => `<li><strong>${esc(n)}:</strong> ${ch.map((c) => (pages_has(data, c) ? link(`acordes/${data.pages.find((p) => p.chord === c).slug}/`, c) : esc(c))).join(' – ')}</li>`).join('')}</ul>` : ''}
${r.variations.length ? `<h2>Variaciones</h2><p>${r.variations.map(esc).join(' · ')}</p>` : ''}
<p>Abre ${esc(r.name)} en Trasteo para escucharlo con guitarra real, a tu velocidad, y practicarlo jugando al Héroe del Mástil.</p>
${same.length ? `<h2>Otros ritmos de ${esc(r.cat.toLowerCase())}</h2><p>${same.map((o) => link(`ritmos/${o.id}/`, o.name)).join(' · ')}</p>` : ''}${nav}`),
    });
  }
  {
    const crumbs = [['Trasteo', ''], ['Ritmos', null]];
    write('ritmos/', {
      title: 'Ritmos de guitarra: rasgueos de rumba, sevillanas, pop, reggae y más | Trasteo',
      description: `${rhythms.length} ritmos y rasgueos de guitarra explicados paso a paso: flamenco (rumba, sevillanas, bulerías, tangos), latinos, pop, rock, balada, funk, reggae, jazz y técnicas de mano.`,
      jsonld: crumbLd(site, crumbs),
      body: PAGE(base, crumbs, `<h1 ${H1}>Ritmos y rasgueos de guitarra</h1>
<p>Cada ritmo con su patrón de rasgueo, compás, tempo y progresiones de acordes para practicarlo. En la app puedes escucharlos con guitarra real y entrenarlos jugando.</p>
${cats.map((c) => `<h2>${esc(c)}</h2><p>${rhythms.filter((r) => r.cat === c).map((r) => link(`ritmos/${r.id}/`, r.name)).join(' · ')}</p>`).join('\n')}${nav}`),
    });
  }
  // ---- Escalas ----
  const types = Object.keys(scaleName);
  for (const sc of scales) {
    const rootEs = nameEs(sc.root).replace(/ mayor$/, '');
    const full = `${rootEs} ${sc.name}`.replace(' de blues', ' blues');
    const crumbs = [['Trasteo', ''], ['Escalas', 'escalas/'], [full, null]];
    const sameType = scales.filter((o) => o.type === sc.type && o !== sc);
    const sameRoot = scales.filter((o) => o.root === sc.root && o !== sc);
    write(`escalas/${sc.slug}/`, {
      title: `Escala ${sc.name} de ${rootEs} en guitarra (${sc.root}) | Trasteo`,
      description: `Escala ${sc.name} de ${rootEs} (${sc.root}) en guitarra: diagrama del mástil con todas las notas (${sc.notes.join(', ')}), también en ukelele. Para aprender a improvisar.`,
      jsonld: crumbLd(site, crumbs),
      body: PAGE(base, crumbs, `<h1 ${H1}>Escala ${esc(sc.name)} de ${esc(rootEs)} en guitarra</h1>
<p>Notas: <strong>${esc(sc.notes.join(' – '))}</strong>. La tónica (${esc(sc.root)}) va resaltada en el mástil.</p>
<p>${esc(SCALE_INFO[sc.type] || '')}</p>
<div style="overflow-x:auto">${sc.svg}</div>
<h2>En ukelele</h2><div style="overflow-x:auto">${sc.uke}</div>
<h2>Otras escalas de ${esc(rootEs)}</h2><p>${sameRoot.map((o) => link(`escalas/${o.slug}/`, `${rootEs} ${o.name}`)).join(' · ')}</p>
<h2>Escala ${esc(sc.name)} en otros tonos</h2><p>${sameType.map((o) => link(`escalas/${o.slug}/`, nameEs(o.root).replace(/ mayor$/, ''))).join(' · ')}</p>
<p>Abre la escala en Trasteo para oírla, verla en piano o bajo y tocar encima con la banda.</p>${nav}`),
    });
  }
  {
    const crumbs = [['Trasteo', ''], ['Escalas', null]];
    write('escalas/', {
      title: 'Escalas de guitarra: pentatónica, mayor, menor y blues en todos los tonos | Trasteo',
      description: 'Diagramas de escalas de guitarra en los 12 tonos: pentatónica menor y mayor, escala mayor, menor natural y blues, con todas las notas del mástil.',
      jsonld: crumbLd(site, crumbs),
      body: PAGE(base, crumbs, `<h1 ${H1}>Escalas de guitarra</h1>
<p>Las cinco escalas que más se usan, en los 12 tonos y con el mástil completo. Si empiezas a improvisar, empieza por la ${link('escalas/la-pentatonica-menor/', 'pentatónica menor de La')}.</p>
${types.map((t) => `<h2>Escala ${esc(scaleName[t])}</h2><p>${esc(SCALE_INFO[t] || '')}</p><p>${scales.filter((o) => o.type === t).map((o) => link(`escalas/${o.slug}/`, nameEs(o.root).replace(/ mayor$/, ''))).join(' · ')}</p>`).join('\n')}${nav}`),
    });
  }
  // ---- Ukelele ----
  const QORDER = ['', 'm', '7', 'm7', 'maj7', '6', 'm6', '9', 'sus2', 'sus4', 'add9', 'dim', 'dim7', 'aug'];
  const rootOf = (c) => /^[A-G][#b]?/.exec(c)[0];
  for (const u of uke) {
    const name = nameEs(u.chord);
    const crumbs = [['Trasteo', ''], ['Acordes de ukelele', 'ukelele/acordes/'], [u.chord, null]];
    const guitar = data.pages.find((p) => p.chord === u.chord);
    write(`ukelele/acordes/${u.slug}/`, {
      title: `Acorde ${u.chord} (${name}) en ukelele: cómo se toca | Trasteo`,
      description: `Cómo tocar el acorde ${u.chord} (${name}) en ukelele con afinación estándar (Sol Do Mi La): diagrama, posición (${u.shape}) y notas (${u.notes.join(', ')}).`,
      jsonld: crumbLd(site, crumbs),
      body: PAGE(base, crumbs, `<h1 ${H1}>Acorde ${esc(u.chord)} (${esc(name)}) en ukelele</h1>
<p>Notas: <strong>${esc(u.notes.join(', '))}</strong>. Posición <code>${esc(u.shape)}</code> (cuerdas Sol – Do – Mi – La, de arriba abajo con el ukelele en la mano: «0» al aire y el número es el traste).</p>
<figure style="margin:0;width:150px;text-align:center">${u.svg}</figure>
${guitar ? `<p>¿Tocas también la guitarra? ${link(`acordes/${guitar.slug}/`, `Acorde ${u.chord} en guitarra`)}.</p>` : ''}
<h2>Otros acordes de ${esc(nameEs(rootOf(u.chord)).replace(/ mayor$/, ''))} en ukelele</h2><p>${uke.filter((o) => rootOf(o.chord) === rootOf(u.chord) && o !== u).map((o) => link(`ukelele/acordes/${o.slug}/`, o.chord)).join(' · ')}</p>
<h2>Otros acordes ${esc(qualityEs[u.quality] || u.quality)} en ukelele</h2><p>${uke.filter((o) => o.quality === u.quality && o !== u).map((o) => link(`ukelele/acordes/${o.slug}/`, o.chord)).join(' · ')}</p>${nav}`),
    });
  }
  {
    const crumbs = [['Trasteo', ''], ['Acordes de ukelele', null]];
    write('ukelele/acordes/', {
      title: 'Acordes de ukelele: diagramas de todos los acordes | Trasteo',
      description: `Diccionario de acordes de ukelele con diagramas: ${uke.length} acordes (mayores, menores, séptimas, sus, dim…) con su posición y sus notas. Afinación estándar Sol Do Mi La.`,
      jsonld: crumbLd(site, crumbs),
      body: PAGE(base, crumbs, `<h1 ${H1}>Acordes de ukelele</h1>
<p>Todos los acordes de ukelele (afinación estándar Sol – Do – Mi – La) con su diagrama. Para empezar: ${['C', 'Am', 'F', 'G'].map((c) => link(`ukelele/acordes/${uke.find((u) => u.chord === c).slug}/`, c)).join(', ')}: con esos cuatro ya tocas cientos de canciones.</p>
${QORDER.filter((q) => uke.some((u) => u.quality === q)).map((q) => `<h2>${esc(q === '' ? 'Acordes mayores' : q === 'm' ? 'Acordes menores' : `Acordes ${qualityEs[q] || q} (${q})`)}</h2><p>${uke.filter((u) => u.quality === q).map((u) => link(`ukelele/acordes/${u.slug}/`, u.chord)).join(' · ')}</p>`).join('\n')}${nav}`),
    });
  }
  // ---- Canciones fáciles ----
  const withChords = songs.map(({ s }) => ({ s, ch: [...new Set(songChords(s.raw_content).map(easyNorm))] })).filter((x) => x.ch.length);
  const songLi = (l) => `<ul>${l.map(({ s, ch }) => `<li><a href="${base}cancion/${esc(s.slug || `id-${s.id}`)}/">${esc(s.title)}</a> — ${esc(s.artist || '')} <span style="color:#78716c">(${esc(ch.join(', '))})</span></li>`).join('')}</ul>`;
  const byTitle = (a, b) => a.s.title.localeCompare(b.s.title, 'es');
  const two = withChords.filter((x) => x.ch.length <= 2).sort(byTitle), three = withChords.filter((x) => x.ch.length === 3).sort(byTitle), four = withChords.filter((x) => x.ch.length === 4).sort(byTitle);
  const noBarre = withChords.filter((x) => x.ch.every((c) => BARRE_FREE.has(c))).sort(byTitle);
  const lists = [
    ['canciones-faciles/', 'Canciones fáciles para guitarra (con 2, 3 y 4 acordes) | Trasteo', `Canciones fáciles para guitarra ordenadas por número de acordes: ${two.length + three.length} con 3 acordes o menos y ${four.length} con 4. Letra con acordes, gratis.`, 'Canciones fáciles para guitarra',
      `<p>Para empezar, lo más fácil son las canciones con pocos acordes: aprendes dos o tres posiciones y ya tocas una canción entera. Todas tienen la letra con los acordes encima, y en la app puedes transportarlas o pedir la versión fácil.</p>
${two.length ? `<h2>Canciones con 1 o 2 acordes</h2>${songLi(two)}` : ''}<h2>Canciones con 3 acordes</h2>${songLi(three)}<h2>Canciones con 4 acordes</h2>${songLi(four)}<p>${link('canciones-sin-cejilla/', 'Canciones sin cejilla')}</p>`],
    ['canciones-sin-cejilla/', 'Canciones sin cejilla para guitarra (acordes abiertos) | Trasteo', `${noBarre.length} canciones para guitarra que se tocan sin cejilla, solo con acordes abiertos (Do, Re, Mi, Sol, La, Lam, Mim…). Letra con acordes.`, 'Canciones sin cejilla para guitarra',
      `<p>Todas estas canciones se tocan solo con acordes abiertos, sin hacer cejilla: ideales si estás empezando. Si una canción que te gusta tiene cejilla, en la app puedes usar «Hazme esta canción más fácil» o poner la cejilla de metal (capo) para evitarla.</p>${songLi(noBarre)}<p>${link('canciones-faciles/', 'Canciones fáciles por número de acordes')}</p>`],
  ];
  for (const [path, title, description, h1, inner] of lists) {
    const crumbs = [['Trasteo', ''], [h1, null]];
    write(path, { title, description, jsonld: crumbLd(site, crumbs), body: PAGE(base, crumbs, `<h1 ${H1}>${esc(h1)}</h1>\n${inner}${nav}`) });
  }
}
const pages_has = (data, c) => data.pages.some((p) => p.chord === c);

/** Añade direcciones al sitemap.xml que ya escribió buildSongPages. */
export function addToSitemap(out, urls) {
  const f = join(out, 'sitemap.xml');
  let x; try { x = readFileSync(f, 'utf8'); } catch { return; }
  writeFileSync(f, x.replace('</urlset>', `${urls.map((u) => `  <url><loc>${esc(u)}</loc></url>`).join('\n')}\n</urlset>`));
}
