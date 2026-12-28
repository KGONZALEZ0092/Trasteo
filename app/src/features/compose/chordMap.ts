// «Mapa de acordes»: desde un acorde, a qué otros se puede ir y que suene bien.
// · Vista «Pasos»: opciones seguras (misma tonalidad, notas en común), con tensión (dominantes) y con color
//   (acordes prestados), más caminos completos conocidos.
// · Vista «Árbol»: cada rama lleva a un acorde pasando por su «puente», el acorde de séptima que lo prepara
//   (dominante secundaria: para ir a X se toca antes el 7 que está una quinta por encima de X).
import { chordPitchClasses } from '../../music/chords';
import { parseChordSymbol, sharpIndex } from '../../music/notes';

/** Nombres cómodos para guitarra (los habituales en cancioneros). */
const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const pcOf = (n: number) => ((n % 12) + 12) % 12;
export const nameOf = (pc: number, q: string) => NAMES[pcOf(pc)]! + q;

export type Quality = '' | 'm' | '7' | 'dim';
export interface ChordRef { pc: number; q: Quality }
export function chordRef(ch: string): ChordRef | null {
  const { root, suffix } = parseChordSymbol(ch);
  const pc = sharpIndex(root); if (pc < 0) return null;
  const s = String(suffix || '').split('/')[0]!.toLowerCase();
  const q: Quality = /^(dim|°)/.test(s) ? 'dim' : /^(m(?!aj)|min|-)/.test(s) ? 'm' : /^7|^9|^13/.test(s) ? '7' : '';
  return { pc, q };
}
export const isMinor = (ch: string) => chordRef(ch)?.q === 'm';
const triad = (q: Quality) => (q === '7' ? '' : q);
/** Mismo acorde a efectos del mapa (C y C7 cuentan igual). */
export const sameChord = (a: string, b: string) => { const x = chordRef(a), y = chordRef(b); return !!x && !!y && x.pc === y.pc && triad(x.q) === triad(y.q); };
const common = (a: string, b: string) => { const s = new Set(chordPitchClasses(a)); return chordPitchClasses(b).filter((p) => s.has(p)).length; };

export interface MapKey { pc: number; minor: boolean }
export const keyName = (k: MapKey) => nameOf(k.pc, k.minor ? 'm' : '');
export function keyFromChord(ch: string): MapKey { const r = chordRef(ch); return { pc: r?.pc ?? 0, minor: r?.q === 'm' }; }
export const ALL_KEYS: MapKey[] = [...Array(12).keys()].flatMap((pc) => [{ pc, minor: false }, { pc, minor: true }]);

const MAJ_DEG: [number, Quality][] = [[0, ''], [2, 'm'], [4, 'm'], [5, ''], [7, ''], [9, 'm'], [11, 'dim']];
const MIN_DEG: [number, Quality][] = [[0, 'm'], [2, 'dim'], [3, ''], [5, 'm'], [7, 'm'], [8, ''], [10, '']];
export function diatonic(k: MapKey): string[] { return (k.minor ? MIN_DEG : MAJ_DEG).map(([i, q]) => nameOf(k.pc + i, q)); }

export type StepKind = 'seguro' | 'tension' | 'color';
/** why: plantilla en español con {a} (acorde actual), {b} (opción) y {t} (tónica); label: rótulo corto. */
export interface StepOption { chord: string; kind: StepKind; label: string; why: string; target?: string }

export function stepOptions(cur: string, k: MapKey): StepOption[] {
  const tonic = keyName(k);
  const out: StepOption[] = [];
  const add = (o: StepOption) => { if (!sameChord(o.chord, cur) && !out.some((x) => sameChord(x.chord, o.chord))) out.push(o); };
  // Seguro: de la tonalidad y con notas en común (más notas en común = paso más suave).
  diatonic(k).filter((c) => !c.endsWith('dim') && !sameChord(c, cur))
    .map((c) => ({ c, n: common(c, cur) })).filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n || (sameChord(b.c, tonic) ? 1 : 0) - (sameChord(a.c, tonic) ? 1 : 0))
    .slice(0, 3)
    .forEach(({ c, n }) => {
      const r1 = chordRef(c)!, r2 = chordRef(cur);
      const relative = !!r2 && n >= 2 && triad(r1.q) !== triad(r2.q) && [3, 9].includes(pcOf(r1.pc - r2.pc));
      if (sameChord(c, tonic)) add({ chord: c, kind: 'seguro', label: 'vuelve a casa', why: '{b} es la tónica, el acorde «de casa»: suena a llegar, a final de frase.' });
      else if (relative) add({ chord: c, kind: 'seguro', label: 'su relativo', why: '{a} y {b} comparten dos notas: son casi intercambiables y solo cambia el color (mayor ↔ menor).' });
      else add({ chord: c, kind: 'seguro', label: 'notas en común', why: n >= 2 ? '{a} y {b} son de la misma tonalidad y comparten dos notas: el paso suena suave y natural.' : '{a} y {b} son de la misma tonalidad y comparten una nota: el paso suena natural.' });
    });
  // Con tensión: la dominante de la tonalidad y la séptima que prepara el relativo.
  add({ chord: nameOf(k.pc + 7, '7'), kind: 'tension', label: 'pide resolver', target: tonic, why: '{b} es la dominante de la tonalidad: crea tensión y pide volver a {t}.' });
  const rel = k.minor ? nameOf(k.pc + 3, '') : nameOf(k.pc + 9, 'm');
  add({ chord: nameOf(chordRef(rel)!.pc + 7, '7'), kind: 'tension', label: 'tensión hacia', target: rel, why: '{b} es la séptima de {c}: tira hacia {c} y suena a tensión que se resuelve.' });
  // Con color: acordes prestados.
  if (k.minor) {
    add({ chord: nameOf(k.pc + 1, ''), kind: 'color', label: 'aire flamenco', why: '{b} está medio tono por encima de la tónica: es el sonido del flamenco (cadencia frigia).' });
    add({ chord: nameOf(k.pc + 5, ''), kind: 'color', label: 'más luminoso', why: '{b} mayor dentro de una tonalidad menor: el color «dórico», más luminoso.' });
  } else {
    add({ chord: nameOf(k.pc + 5, 'm'), kind: 'color', label: 'toque triste', why: '{b} es un acorde «prestado» de la tonalidad menor: da un toque melancólico antes de volver.' });
    add({ chord: nameOf(k.pc + 10, ''), kind: 'color', label: 'aire de himno', why: '{b} viene del modo mixolidio: suena a rock y a himno.' });
    add({ chord: nameOf(k.pc + 8, ''), kind: 'color', label: 'épico', why: '{b} es prestado del modo menor: suena épico, de banda sonora.' });
  }
  const by = (kd: StepKind) => out.filter((o) => o.kind === kd);
  return [...by('seguro'), ...by('tension').slice(0, 2), ...by('color').slice(0, 2)];
}

/** Caminos conocidos (grados respecto a la tónica) que pasan por el acorde actual. */
interface Tpl { name: string; style: string; deg: [number, Quality][] }
const MAJ_TPL: Tpl[] = [
  { name: 'La progresión del pop', style: 'pop, rock', deg: [[0, ''], [7, ''], [9, 'm'], [5, '']] },
  { name: 'Años 50', style: 'baladas, doo-wop', deg: [[0, ''], [9, 'm'], [5, ''], [7, '']] },
  { name: 'ii–V–I', style: 'jazz, bossa nova', deg: [[2, 'm'], [7, '7'], [0, '']] },
  { name: 'Clásica del rock', style: 'rock, blues', deg: [[0, ''], [5, ''], [7, ''], [0, '']] },
  { name: 'Rock épico', style: 'rock', deg: [[0, ''], [10, ''], [5, ''], [0, '']] },
  { name: 'Toque triste', style: 'baladas', deg: [[5, ''], [5, 'm'], [0, '']] },
];
const MIN_TPL: Tpl[] = [
  { name: 'Cadencia andaluza', style: 'rumba, flamenco', deg: [[0, 'm'], [10, ''], [8, ''], [7, '']] },
  { name: 'Épica menor', style: 'pop, rock', deg: [[0, 'm'], [8, ''], [3, ''], [10, '']] },
  { name: 'Menor clásica', style: 'baladas, boleros', deg: [[0, 'm'], [5, 'm'], [7, '7'], [0, 'm']] },
  { name: 'Vuelta a casa', style: 'baladas, pop', deg: [[0, 'm'], [8, ''], [10, ''], [0, 'm']] },
];
export interface MapPath { name: string; style: string; chords: string[] }
export function pathsFrom(cur: string, k: MapKey): MapPath[] {
  const out: MapPath[] = [];
  for (const t of k.minor ? MIN_TPL : MAJ_TPL) {
    const ch = t.deg.map(([i, q]) => nameOf(k.pc + i, q));
    const at = ch.findIndex((c) => sameChord(c, cur));
    if (at < 0) continue;
    const seq = [...ch.slice(at), ...ch.slice(0, at)];
    const tail = seq.slice(1).filter((c, i, a) => !(i === a.length - 1 && sameChord(c, cur)));
    if (tail.length) out.push({ name: t.name, style: t.style, chords: [cur, ...tail] });
  }
  if (!out.length) out.push({ name: 'Volver a la tonalidad', style: '', chords: [cur, nameOf(k.pc + 7, '7'), keyName(k)] });
  return out.slice(0, 3);
}

/** Árbol: ramas desde un acorde, cada una con su puente (séptima del destino). */
export interface Branch { bridge: string; to: string }
export const bridgeTo = (to: string) => nameOf(chordRef(to)!.pc + 7, '7');
export function branches(from: string): Branch[] {
  const r = chordRef(from); if (!r) return [];
  const p = r.pc;
  const targets = triad(r.q) === 'm'
    ? [nameOf(p, ''), nameOf(p + 3, ''), nameOf(p + 8, ''), nameOf(p + 5, 'm'), nameOf(p + 10, ''), nameOf(p + 7, 'm')]
    : [nameOf(p, 'm'), nameOf(p + 9, 'm'), nameOf(p + 4, 'm'), nameOf(p + 5, ''), nameOf(p + 7, ''), nameOf(p + 2, 'm')];
  return targets.map((to) => ({ bridge: bridgeTo(to), to }));
}
