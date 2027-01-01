// Ritmos y «Cambios en un minuto» de Aprende: traslado fiel de index.html (rhythmChordAt, rhythmStrumAt,
// playRhythmDemo, rhythmGridHtml, handAnimSvg, chgLevel, chgData, finishChanges, changesSparkline, routineMark).
// Sin pantalla: el sonido se describe como una lista de notas y golpes para poder compararlo con la actual.
import { getChordNotes } from '../../music/chords';
import { noteToFreq } from '../../music/notes';
import { getChordVoicings, voicingFreqs } from '../../music/voicings';
import { localDayKey, type LocalStore } from '../../data/localStore';
import { PATH_NODES, pathNextNodes, bumpPracticeHistory } from './learn';
import { RHYTHM_VARIATIONS, type Rhythm } from './rhythmData';

export * from './rhythmData';

export type DrumKind = 'snare' | 'hihat' | 'chuck';
export type RhythmEvent =
  | { kind: 'string'; freq: number; duration: number; delay: number; velocity: number; string?: number; staccato?: boolean }
  | { kind: 'drum'; drum: DrumKind; delay: number; velocity: number };
/** Paso visible de la demostración: casilla iluminada y movimiento de la mano. */
export interface RhythmStep { at: number; i: number; ch: string; finger: string | null }

const esc = (s: string) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function rhythmChordAt(r: Rhythm, cycleIdx: number, i: number, bars?: string[]): string {
  if (bars?.length) return bars[cycleIdx % bars.length]!;
  if (r.harm) { const h = r.harm.filter((x) => x[0] <= i).pop(); return h ? h[1] : r.harm[0]![1]; }
  return r.bars ? r.bars[cycleIdx % r.bars.length]! : 'C';
}

/** withStrings: añade a cada nota la cuerda real del acorde (0 = Mi grave) para la guitarra de la v3; sin él,
 *  las notas son exactamente las de la app actual. */
/** Funk: golpes cortos y secos sobre las 4 cuerdas agudas, y el ✕ como «chick» de cuerdas apagadas por la
 *  mano izquierda (no un golpe de percusión). Solo con la guitarra de la v3 (withStrings). */
export const usesFunkStrum = (r: Rhythm) => r.cat === 'groove' && r.id.startsWith('funk');
/** Reggae, ska y rocksteady: el «skank» es un golpe muy corto en las 3 cuerdas agudas, cortado en seco por la
 *  mano izquierda (no un rasgueo abierto que se queda sonando). */
export const SKANK_IDS = ['reggae', 'ska', 'onedrop', 'doubleskank', 'rocksteady'];
export const usesSkankStrum = (r: Rhythm) => SKANK_IDS.includes(r.id);
/** Comping de jazz (swing, blues de jazz, vals, pompe, samba): acordes cortos en las cuerdas centrales, que se
 *  sueltan justo después del golpe. La bossa y la balada dejan sonar los acordes. */
export const usesJazzComp = (r: Rhythm) => r.cat === 'jazz' && !['bossa', 'jazzballad'].includes(r.id);
function jazzStrumAt(chord: string, dir: string, when: number, accent: boolean): RhythmEvent[] {
  const v = getChordVoicings(chord)[0];
  if (!v || dir === 'P') return rhythmStrumAt(chord, dir, when, accent, true);
  const freqs = voicingFreqs(v.shape);
  const strs = v.shape.map((f, i) => (f < 0 ? -1 : i)).filter((i) => i >= 0);
  const notes = strs.map((st, k) => ({ st, f: freqs[k]! }));
  // Sin la prima aguda: el sonido de jazz está en las cuerdas 2 a 5.
  const mid = (notes.length > 4 ? notes.slice(-5, -1) : notes).slice(-4);
  const order = dir === 'U' ? [...mid].reverse() : mid;
  const dur = accent ? 0.3 : 0.2, vel = (accent ? 0.12 : 0.09) * (dir === 'U' ? 0.8 : 1);
  return order.map((n, k) => ({ kind: 'string', freq: n.f, string: n.st, duration: dur, delay: when + k * 0.006, velocity: vel, staccato: true }));
}
function funkStrumAt(chord: string, dir: string, when: number, accent: boolean, skank = false): RhythmEvent[] {
  const v = getChordVoicings(chord)[0];
  if (!v) return rhythmStrumAt(chord, dir, when, accent, true);
  const freqs = voicingFreqs(v.shape);
  const strs = v.shape.map((f, i) => (f < 0 ? -1 : i)).filter((i) => i >= 0);
  const top = strs.map((st, k) => ({ st, f: freqs[k]! })).slice(skank ? -3 : -4);
  const out: RhythmEvent[] = [];
  const order = dir === 'U' ? [...top].reverse().slice(0, 3) : top;
  if (skank && dir !== 'X' && dir !== 'P') {
    order.forEach((n, k) => out.push({ kind: 'string', freq: n.f, string: n.st, duration: accent ? 0.12 : 0.09, delay: when + k * 0.003, velocity: accent ? 0.12 : 0.09, staccato: true }));
    return out;
  }
  if (dir === 'X') {
    // Cuerdas apagadas: sonido muy corto, casi sin altura, con un pequeño barrido.
    top.slice(-3).forEach((n, k) => out.push({ kind: 'string', freq: n.f, string: n.st, duration: 0.03, delay: when + k * 0.003, velocity: accent ? 0.09 : 0.06, staccato: true }));
    return out;
  }
  if (dir === 'P') { out.push({ kind: 'string', freq: freqs[0]!, string: strs[0], duration: 0.25, delay: when, velocity: 0.12 }); return out; }
  const dur = accent ? 0.2 : 0.11, vel = (accent ? 0.13 : 0.09) * (dir === 'U' ? 0.85 : 1);
  order.forEach((n, k) => out.push({ kind: 'string', freq: n.f, string: n.st, duration: dur, delay: when + k * 0.004, velocity: vel, staccato: true }));
  return out;
}

export function rhythmStrumAt(chord: string, dir0: string, when: number, accent: boolean, withStrings = false): RhythmEvent[] {
  const dir = ({ a: 'D', p: 'D', u: 'U' } as Record<string, string>)[dir0] || dir0;
  const v = getChordVoicings(chord)[0];
  const freqs = v ? voicingFreqs(v.shape) : getChordNotes(chord).map((n, k) => noteToFreq(n, k ? 4 : 3));
  const strs = withStrings && v ? v.shape.map((f, i) => (f < 0 ? -1 : i)).filter((i) => i >= 0) : null;
  const vel = accent ? 0.12 : 0.085;
  const out: RhythmEvent[] = [];
  const s = (k: number, duration: number, delay: number, velocity: number) => {
    const e: RhythmEvent = { kind: 'string', freq: freqs[k]!, duration, delay, velocity };
    if (strs) e.string = strs[k];
    out.push(e);
  };
  const idx = freqs.map((_, k) => k);
  if (dir === 'X') return [{ kind: 'drum', drum: 'chuck', delay: when, velocity: accent ? 0.16 : 0.1 }];
  if (dir === 'P') { s(0, 0.7, when, 0.14); return out; }
  if (dir === 'U') { idx.slice(-4).reverse().forEach((i, k) => s(i, 0.6, when + k * 0.012, vel * 0.75)); return out; }
  if (dir === 'R' || dir === 'A') { [0, 0.035, 0.07].forEach((d, n) => idx.forEach((i) => s(i, 0.7, when + d + i * 0.006, vel * (1 - n * 0.2)))); return out; }
  idx.forEach((i) => s(i, 0.8, when + i * 0.014, vel));
  return out;
}

/** ¿Se toca con rasgueado flamenco? Los palos y las técnicas de mano derecha flamenca. */
export const usesFlamencoStrum = (r: Rhythm) => r.cat === 'flamenco' || ['abanico', 'rasgueo4', 'alzapua'].includes(r.id) || r.strum.includes('A');
/** El ritmo con la variación k (0 = básico). */
export function rhythmVariant(r: Rhythm, k: number | null | undefined): Rhythm {
  const v = k ? RHYTHM_VARIATIONS[r.id]?.[k - 1] : undefined;
  return v ? { ...r, strum: v[1], fingers: undefined } : r;
}

/** Rasgueado flamenco real (v3): cada golpe de la mano es un barrido de cuerdas con su propio dedo.
 *  · R (rasgueo continuo e-a-m-i): cuatro barridos hacia abajo muy seguidos, en crescendo, que caen dentro del paso.
 *  · Acento con R en los palos de 12 (bulería, soleá, alegrías…): abanico en tresillo, dedos ↓, pulgar ↓, pulgar ↑.
 *  · D con la uña del índice: barrido rápido y brillante; U: índice hacia arriba sobre las 4 agudas.
 *  · Pulgar (p): barrido lento y redondo de graves a agudas. */
export function flamencoStrumAt(chord: string, dir0: string, when: number, accent: boolean, stepSec: number, twelve: boolean): RhythmEvent[] {
  const v = getChordVoicings(chord)[0];
  if (!v) return rhythmStrumAt(chord, dir0, when, accent, true);
  const freqs = voicingFreqs(v.shape);
  const strs = v.shape.map((f, i) => (f < 0 ? -1 : i)).filter((i) => i >= 0);
  const out: RhythmEvent[] = [];
  const base = accent ? 0.13 : 0.09;
  const sweep = (t: number, up: boolean, perStr: number, vel: number, dur: number, onlyTop = 0) => {
    let idx = freqs.map((_, k) => k);
    if (onlyTop) idx = idx.slice(-onlyTop);
    if (up) idx.reverse();
    idx.forEach((k, n) => out.push({ kind: 'string', freq: freqs[k]!, duration: dur, delay: t + n * perStr, velocity: vel * (1 - n * 0.03), string: strs[k] }));
  };
  const dir = dir0;
  if (dir === 'X') return [{ kind: 'drum', drum: 'chuck', delay: when, velocity: accent ? 0.16 : 0.1 }];
  if (dir === 'R' || dir === 'A') {
    if (dir === 'A' || (twelve && accent)) {
      // Abanico: tres golpes iguales repartidos en el tiempo (tresillo).
      const g = Math.min(stepSec / 3, 0.16);
      sweep(when, false, 0.006, base, 0.5);            // dedos ↓
      sweep(when + g, false, 0.011, base * 0.9, 0.5);  // pulgar ↓
      sweep(when + 2 * g, true, 0.009, base * 0.85, 0.6, 4); // pulgar ↑
      return out;
    }
    // Rasgueo continuo: e, a, m, i. El último, el más fuerte.
    const g = Math.min(stepSec * 0.85 / 4, 0.045);
    [0.6, 0.7, 0.82, 1].forEach((m, n) => sweep(when + n * g, false, 0.005, base * m, n === 3 ? 0.7 : 0.25));
    return out;
  }
  if (dir === 'p' || dir === 'P') { if (dir === 'P') { out.push({ kind: 'string', freq: freqs[0]!, duration: 0.7, delay: when, velocity: 0.14, string: strs[0] }); return out; } sweep(when, false, 0.013, base * 0.9, 0.6); return out; }
  if (dir === 'U' || dir === 'u') { sweep(when, true, 0.008, base * 0.75, 0.5, 4); return out; }
  sweep(when, false, 0.007, base, 0.6); // D / a: índice o dedos hacia abajo
  return out;
}

/** playRhythmDemo: los sonidos, los pasos que se iluminan y cuánto dura (en segundos). */
/** opts (v3): tempo = factor de velocidad (0,7 = lento); bars = otra progresión, un acorde por compás. */
/** Toque humano (solo en la guitarra de la v3): nadie rasguea como una máquina. Cada golpe se adelanta o retrasa
 *  unos milisegundos y cambia un poco de fuerza; el 1 de cada compás pesa algo más y los contratiempos menos; y los
 *  golpes hacia abajo flojos (sin acento y fuera del pulso) no llegan a la cuerda más grave. El azar es fijo
 *  (semilla), así que el mismo ritmo suena igual cada vez que lo escuchas. */
function humanRand(seed: number): () => number {
  let x = (seed * 2654435761) >>> 0 || 1;
  return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
}
export function humanizeStep(ev: RhythmEvent[], o: { rand: () => number; onBeat: boolean; downbeat: boolean; accent: boolean; light: boolean }): RhythmEvent[] {
  const j = (o.rand() - 0.5) * 0.014; // ±7 ms
  const g = (0.9 + o.rand() * 0.16) * (o.downbeat ? 1.08 : o.onBeat ? 1 : 0.9);
  let out = ev;
  const strs = ev.filter((e) => e.kind === 'string');
  if (o.light && !o.accent && strs.length >= 5) {
    const low = strs.reduce((a, b) => (a.freq <= b.freq ? a : b));
    out = ev.filter((e) => e !== low);
  }
  return out.map((e) => e.kind === 'string'
    ? { ...e, delay: Math.max(0, e.delay + j + (o.rand() - 0.5) * 0.004), velocity: e.velocity * g * (0.95 + o.rand() * 0.1) }
    : { ...e, delay: Math.max(0, e.delay + j * 0.5), velocity: e.velocity * (0.92 + o.rand() * 0.16) });
}

export function rhythmDemo(r: Rhythm, cycles = 2, withStrings = false, opts: { tempo?: number; bars?: string[]; flamenco?: boolean; strums?: string[]; human?: boolean; timeline?: string[] } = {}): { events: RhythmEvent[]; steps: RhythmStep[]; stepSec: number; end: number } {
  const stepSec = 60 / (r.bpm * (opts.tempo ?? 1)) / r.sub;
  const cycle = r.beats * r.sub;
  const bars = opts.bars?.length ? opts.bars : r.bars;
  // strums: variaciones mezcladas, una por compás (se repite la lista).
  const mixN = opts.strums?.length ?? 0;
  let nCycles = bars ? Math.max(cycles, bars.length) : cycles;
  if (mixN > 1) nCycles = Math.max(nCycles, mixN);
  // timeline (v3): un acorde por TIEMPO de toda la canción (así un acorde puede durar medio compás o dos).
  // Se tocan los compases justos para que la vuelta acabe al final de la secuencia (máximo 64).
  const tl = opts.timeline?.length ? opts.timeline : null;
  if (tl) { let n = 1; while ((n * r.beats) % tl.length !== 0 && n < 64) n++; nCycles = Math.max(cycles, n); }
  const events: RhythmEvent[] = [], steps: RhythmStep[] = [];
  const drum = (d: DrumKind, delay: number, velocity: number) => events.push({ kind: 'drum', drum: d, delay, velocity });
  const human = withStrings && opts.human !== false;
  const rand = humanRand([...r.id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
  for (let c = 0; c < nCycles; c++) for (let i = 0; i < cycle; i++) {
    const when = (c * cycle + i) * stepSec + 0.05;
    const acc = r.accents.includes(i);
    const strum = mixN ? opts.strums![c % mixN]! : r.strum;
    const ch = strum[i % strum.length]!;
    if (withStrings && usesSkankStrum(r)) {
      // Reggae: nada en el 1; golpe de aro en el 3 («one drop»). Ska: caja en el 2 y el 4.
      if (i % r.sub === 0) { const b = i / r.sub; const hit = r.id === 'ska' ? b % 2 === 1 : b === 2; drum(hit ? 'snare' : 'hihat', when, hit ? 0.07 : 0.03); }
    } else if (r.cat === 'flamenco') { if (acc) drum('snare', when, 0.16); else if (r.beats === 12 || i % r.sub === 0) drum('hihat', when, 0.04); }
    else if (i % r.sub === 0) drum(i === 0 ? 'snare' : 'hihat', when, i === 0 ? 0.06 : 0.04);
    if (ch && ch !== '-') {
      const chord = tl ? tl[(c * r.beats + Math.floor(i / r.sub)) % tl.length]! : rhythmChordAt(r, c, i, opts.bars);
      const plain = !(opts.flamenco && withStrings) && !(withStrings && (usesFunkStrum(r) || usesSkankStrum(r) || usesJazzComp(r)));
      const add = (ev: RhythmEvent[]) => events.push(...(human ? humanizeStep(ev, { rand, onBeat: i % r.sub === 0, downbeat: i === 0, accent: acc, light: plain && (ch === 'D' || ch === 'd') && i % r.sub !== 0 }) : ev));
      add((opts.flamenco && withStrings ? flamencoStrumAt(chord, ch, when, acc, stepSec, r.beats === 12)
        : withStrings && (usesFunkStrum(r) || usesSkankStrum(r)) ? funkStrumAt(chord, ch, when, acc, usesSkankStrum(r)) : withStrings && usesJazzComp(r) ? jazzStrumAt(chord, ch, when, acc) : rhythmStrumAt(chord, ch, when, acc, withStrings)));
    }
    steps.push({ at: (when - 0.05) * 1000 + 50, i, ch, finger: r.fingers ? r.fingers[i] ?? null : null });
  }
  return { events, steps, stepSec, end: nCycles * cycle * stepSec * 1000 + 300 };
}

export const RHYTHM_SYM: Record<string, string> = { D: '↓', U: '↑', X: '✕', P: '♩', R: '≋', A: '⟲', a: '↓', p: '↓', u: '↑', '-': '·' };

/** rhythmGridHtml: la rejilla de pasos (mismo HTML que la actual). */
export function rhythmGridHtml(r: Rhythm, tx: (s: string) => string = (s) => s): string {
  const cycle = r.beats * r.sub;
  const sym = RHYTHM_SYM;
  const label = (i: number) => r.labels ? r.labels[i]! : (r.sub === 1 ? String(i + 1) : (i % r.sub === 0 ? String(i / r.sub + 1) : (r.sub === 2 ? tx('y') : (r.sub === 3 ? '·' : ['', 'e', tx('y'), 'a'][i % 4]!))));
  const cols = cycle <= 12 ? cycle : Math.ceil(cycle / 2);
  return `<div id="rhy-grid-${r.id}" class="grid gap-0.5 mt-2" style="grid-template-columns: repeat(${cols}, minmax(0, 1fr)); max-width: ${cols * 44}px">${Array.from({ length: cycle }, (_, i) => {
    const acc = r.accents.includes(i);
    const ch = r.strum[i % r.strum.length]!;
    const gap = i > 0 && i % r.sub === 0 && r.sub > 1 ? ' rhy-beat' : '';
    return `<div class="rhy-step${gap} min-w-0 rounded-md border text-center py-0.5 ${acc ? 'border-amber-500 bg-amber-100' : 'border-[#E6DEC8] bg-white'}">
                    <div class="text-[9px] font-mono ${acc ? 'font-extrabold text-amber-900' : 'text-stone-400'}">${esc(label(i))}</div>
                    <div class="text-sm font-extrabold ${ch === '-' ? 'text-stone-300' : 'text-stone-800'} leading-none">${sym[ch] || '·'}</div>${r.fingers ? `<div class="text-[8px] font-bold text-stone-500 leading-none mt-0.5 truncate">${esc(r.fingers[i] || '')}</div>` : ''}</div>`;
  }).join('')}</div>`;
}

const ARROW_D = '<path d="M10 2.5V15"/><path class="f" d="M4.6 11.2 10 18l5.4-6.8Z"/>', ARROW_U = '<path d="M10 17.5V5"/><path class="f" d="M4.6 8.8 10 2l5.4 6.8Z"/>';
const RHYTHM_ICON: Record<string, [kind: string, body: string]> = {
  '↓': ['d', ARROW_D], '↑': ['u', ARROW_U],
  '✕': ['x', '<circle class="o" cx="10" cy="10" r="8"/><path d="m6.9 6.9 6.2 6.2m0-6.2-6.2 6.2"/>'],
  '♩': ['p', '<ellipse class="f" cx="7.6" cy="14.6" rx="4" ry="3" transform="rotate(-18 7.6 14.6)"/><path d="M11.4 13.6V2.5"/>'],
  '≋': ['r', '<path d="M10 2.5v11M6.6 2.9 4.2 12.4M13.4 2.9l2.4 9.5"/><path class="f" d="M5.8 13.4 10 18.2l4.2-4.8Z"/>'],
  '⟲': ['r', '<path d="M4.3 12.4a6.2 6.2 0 1 0 .5-5.7"/><path class="f" d="M2.6 2.9 3.2 9l5.6-2.3Z"/>'],
  '·': ['s', '<circle class="f" cx="10" cy="10" r="1.7"/>'],
};
/** Icono de un símbolo de la rejilla; el símbolo queda como texto para los lectores de pantalla. */
const rhythmIcon = (ch: string): string => { const i = RHYTHM_ICON[ch]; return i ? `<svg class="rhy-ic ${i[0]}" viewBox="0 0 20 20" aria-hidden="true">${i[1]}</svg><span class="sr-only">${ch}</span>` : ch; };
/** La rejilla con iconos dibujados en lugar de los símbolos de texto. */
export const rhythmGridIcons = (r: Rhythm, tx?: (s: string) => string): string => rhythmGridHtml(r, tx).replace(/(leading-none">)([↓↑✕♩≋⟲·])(<\/div>)/gu, (_, a: string, ch: string, b: string) => a + rhythmIcon(ch) + b);
/** Leyenda de los símbolos, con los mismos iconos (el texto es fijo, nunca del usuario). */
export const rhythmLegendIcons = (text: string): string => text.replace(/[↓↑✕♩≋⟲]/gu, (ch) => rhythmIcon(ch) + ' ');

/** handAnimSvg: la mano derecha sobre las seis cuerdas (mismo SVG que la actual). */
export function handAnimSvg(id: string, accent: (shade: number) => string, tx: (s: string) => string = (s) => s): string {
  const strings = [0, 1, 2, 3, 4, 5].map((i) => `<line x1="10" x2="250" y1="${14 + i * 12}" y2="${14 + i * 12}" stroke="#D6D3D1" stroke-width="${2.2 - i * 0.3}"/>`).join('');
  return `<svg viewBox="0 -14 260 112" class="w-full h-28 bg-[#2A1A10] rounded-xl" aria-label="${tx('Animación de la mano derecha')}">
                ${strings}
                <g id="hand-${id}" style="transition: transform 0.12s ease-out; transform: translate(150px, 0px)">
                    <rect x="-18" y="-6" width="52" height="22" rx="11" fill="#F5D0A9" stroke="#C2410C" stroke-width="1.2"/>
                    <circle cx="-14" cy="5" r="6" fill="#FBBF8E" stroke="#C2410C" stroke-width="1"/>
                    <text id="hand-label-${id}" x="10" y="9" text-anchor="middle" font-size="10" font-weight="800" fill="#7C2D12">${tx('mano')}</text>
                </g>
                <text id="hand-dir-${id}" x="236" y="58" text-anchor="middle" font-size="22" font-weight="900" fill="${accent(400)}"></text>
            </svg>`;
}

/** animateHandStep: mueve la mano de la tarjeta `id` (mismo movimiento que la actual). */
export function animateHandStep(id: string, ch: string, stepSec: number, finger: string | null, tx: (s: string) => string = (s) => s): void {
  const g = document.getElementById('hand-' + id) as SVGGElement | null;
  const lbl = document.getElementById('hand-label-' + id);
  const dir = document.getElementById('hand-dir-' + id);
  if (!g) return;
  const dur = Math.max(0.05, Math.min(0.25, stepSec * 0.7));
  const set = (y: number, ms: number, x = 150) => { g.style.transition = `transform ${ms}s ease-in-out`; g.style.transform = `translate(${x}px, ${y}px)`; };
  if (dir) dir.textContent = ({ D: '↓', U: '↑', X: '✕', P: '♩', R: '≋', a: '↓', p: '↓', u: '↑' } as Record<string, string>)[ch] || '';
  if (lbl) lbl.textContent = finger || tx(({ D: 'i/m', U: 'i', X: 'golpe', P: 'p', R: 'e-a-m-i' } as Record<string, string>)[ch] || '');
  if (ch === 'D' || ch === 'a' || ch === 'p') { set(-4, 0.01); setTimeout(() => set(70, dur), 15); }
  else if (ch === 'U' || ch === 'u') { set(70, 0.01); setTimeout(() => set(-4, dur), 15); }
  else if (ch === 'X') { set(30, 0.04, 150); g.style.opacity = '1'; setTimeout(() => set(36, 0.05, 150), 40); setTimeout(() => set(30, 0.05, 150), 110); }
  else if (ch === 'P') { set(-4, 0.01, 120); setTimeout(() => set(18, dur, 120), 15); }
  else if (ch === 'R' || ch === 'A') { [0, 1, 2].forEach((n) => setTimeout(() => { set(-4, 0.01); setTimeout(() => set(70, Math.max(0.03, dur / 3)), 10); }, n * Math.max(25, dur * 330))); }
}

// ---------- Cambios en un minuto ----------
export interface ChangeRecord { best: number; bestTap: number; hist: { d: string; n: number; m: 'mic' | 'tap' }[] }
type Scores = Record<string, unknown>;
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {});

export function chgData(scores: Scores, k: string): ChangeRecord {
  return (obj(scores.changes)[k] as ChangeRecord | undefined) || { best: 0, bestTap: 0, hist: [] };
}
export function chgLevel(n: number): [string, string] {
  if (n >= 60) return ['Nivel experto', 'Cambias casi sin pensar'];
  if (n >= 40) return ['Muy bien', 'Ya puedes tocar canciones a tempo normal'];
  if (n >= 25) return ['Vas bien', 'Suficiente para canciones lentas'];
  if (n >= 12) return ['En marcha', 'Sigue así unos días y lo notarás'];
  return ['Empezando', 'Lo normal al principio: 1 minuto al día y subirá rápido'];
}
export interface ChangesResult { n: number; prev: number; record: boolean }
/** finishChanges(true): guarda récord e historial, suma un minuto de práctica y marca el calentamiento del día. */
export function saveChangesResult(store: LocalStore, k: string, mode: 'mic' | 'tap', count: number, now = new Date()): { result: ChangesResult; toast: string | null; routineToast: string | null } {
  const scores = store.readScores();
  const d = { ...chgData(scores, k) };
  const field = mode === 'tap' ? 'bestTap' : 'best';
  const prev = d[field] || 0;
  const record = count > prev;
  if (record) d[field] = count;
  d.hist = (d.hist || []).concat([{ d: localDayKey(now), n: count, m: mode }]).slice(-30);
  store.writeScores({ ...scores, changes: { ...obj(scores.changes), [k]: d } });
  bumpPracticeHistory(store, 'min', 1, now);
  const routineToast = routineMark(store, 'warm', now);
  return { result: { n: count, prev, record }, toast: record && count > 0 ? `🏆 ¡Nuevo récord en ${k.replace('-', ' ↔ ')}: ${count} cambios!` : null, routineToast };
}
/** changesSparkline: la línea de los últimos 14 intentos (mismo HTML que la actual). */
export function changesSparkline(hist: ChangeRecord['hist'] | undefined): string {
  const pts = (hist || []).slice(-14);
  if (pts.length < 2) return '';
  const max = Math.max(10, ...pts.map((p) => p.n));
  const w = 220, h = 40;
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${(i / (pts.length - 1) * w).toFixed(1)},${(h - p.n / max * (h - 4) - 2).toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 ${w} ${h}" class="w-full h-10"><path d="${path}" fill="none" stroke="rgb(var(--ac-500))" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
                <div class="flex justify-between text-[9px] text-stone-400"><span>Tus últimos ${pts.length} intentos</span><span>máx. ${max}</span></div>`;
}

// ---------- Rutina del día (routineState / routineMark; el panel de inicio llega en el bloque 9) ----------
/** Juego del calentamiento de hoy en la rutina (cambia con el día del mes). */
export const routineWarmKind = (now = new Date()) => (['mastil', 'eco', 'dosmanos'] as const)[now.getDate() % 3]!;
/** Al terminar una partida: si ese juego es el calentamiento de hoy, lo da por hecho. */
export function routineWarmDone(store: LocalStore, game: 'mastil' | 'eco' | 'dosmanos', now = new Date()): string | null {
  return routineWarmKind(now) === game ? routineMark(store, 'warm', now) : null;
}
/** Paso del camino que toca en la rutina de hoy («lesson:tonalidad»…). Se fija el primer momento del día para
 *  que no cambie al completarlo. */
export function routinePathKey(scores: Scores, now = new Date()): string | null {
  const cur = obj(scores.routine);
  if (cur.day === localDayKey(now) && typeof cur.pathKey === 'string') return cur.pathKey;
  const i = pathNextNodes(scores, 1)[0];
  const n = i != null ? PATH_NODES[i] : undefined;
  return n ? `${n.type}:${n.ref}` : null;
}
export function routineMark(store: LocalStore, k: 'song' | 'warm' | 'path', now = new Date()): string | null {
  const scores = store.readScores();
  const day = localDayKey(now);
  const cur = obj(scores.routine);
  const r = cur.day === day ? { ...cur } as Record<string, unknown> : { day, song: false, warm: false };
  if (typeof r.pathKey !== 'string') { const pk = routinePathKey(scores, now); if (pk) r.pathKey = pk; }
  if (r[k]) return null;
  r[k] = true;
  store.writeScores({ ...scores, routine: r });
  const pk = r.pathKey as string | undefined;
  const pathOk = !!r.path || !pk || obj(scores.pathDone)[pk] === day;
  return r.song && r.warm && pathOk ? '🎉 ¡Rutina del día completada!' : null;
}
/** Al abrir una lección (o completar un paso) del camino: si es el paso de la rutina de hoy, lo da por hecho. */
export function routinePathTouched(store: LocalStore, key: string, now = new Date()): string | null {
  return routinePathKey(store.readScores(), now) === key ? routineMark(store, 'path', now) : null;
}
