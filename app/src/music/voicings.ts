// Digitaciones de acordes para guitarra, ukelele y bajo.
// Traslado fiel de getChordVoicings, getChordFretShape, ukuleleShape, bassShape y voicingFreqs (index.html).
// Formato de una forma: un traste por cuerda, de grave a aguda; -1 = cuerda que no suena, 0 = al aire.
import { chordPitchClasses, chordQualityKey } from './chords';
import { parseChordSymbol, sharpIndex } from './notes';

export type FretShape = number[];
export interface Voicing {
  shape: FretShape;
  name: string;
}

export const CHORD_SHAPES_GUITAR: Record<string, FretShape> = {
  C: [-1, 3, 2, 0, 1, 0], D: [-1, -1, 0, 2, 3, 2], Dm: [-1, -1, 0, 2, 3, 1],
  'D#': [-1, -1, 1, 3, 4, 3],
  E: [0, 2, 2, 1, 0, 0], Em: [0, 2, 2, 0, 0, 0], E7: [0, 2, 0, 1, 0, 0],
  F: [1, 3, 3, 2, 1, 1], Fm: [1, 3, 3, 1, 1, 1], G: [3, 2, 0, 0, 0, 3],
  Gm: [3, 5, 5, 3, 3, 3],
  G7: [3, 2, 0, 0, 0, 1], A: [-1, 0, 2, 2, 2, 0], Am: [-1, 0, 2, 2, 1, 0],
  'A#': [-1, 1, 3, 3, 3, 1],
  Bm: [-1, 2, 4, 4, 3, 2], 'F#7': [2, 4, 2, 3, 2, 2],
};

/** Notas MIDI de las cuerdas al aire de la guitarra (6ª → 1ª). */
export const GTR_OPEN_MIDI = [40, 45, 50, 55, 59, 64] as const;

const OPEN_VOICINGS: Record<string, FretShape> = {
  C: [-1, 3, 2, 0, 1, 0], D: [-1, -1, 0, 2, 3, 2], Dm: [-1, -1, 0, 2, 3, 1], E: [0, 2, 2, 1, 0, 0],
  Em: [0, 2, 2, 0, 0, 0], E7: [0, 2, 0, 1, 0, 0], G: [3, 2, 0, 0, 0, 3], G7: [3, 2, 0, 0, 0, 1],
  A: [-1, 0, 2, 2, 2, 0], Am: [-1, 0, 2, 2, 1, 0], A7: [-1, 0, 2, 0, 2, 0], Am7: [-1, 0, 2, 0, 1, 0],
  D7: [-1, -1, 0, 2, 1, 2], Dm7: [-1, -1, 0, 2, 1, 1], Em7: [0, 2, 0, 0, 0, 0], Cmaj7: [-1, 3, 2, 0, 0, 0],
  Fmaj7: [-1, -1, 3, 2, 1, 0], C7: [-1, 3, 2, 3, 1, 0], B7: [-1, 2, 1, 2, 0, 2], Dsus4: [-1, -1, 0, 2, 3, 3],
  Dsus2: [-1, -1, 0, 2, 3, 0], Asus4: [-1, 0, 2, 2, 3, 0], Asus2: [-1, 0, 2, 2, 0, 0], Esus4: [0, 2, 2, 2, 0, 0],
  Cadd9: [-1, 3, 2, 0, 3, 0], Gmaj7: [3, 2, 0, 0, 0, 2], Amaj7: [-1, 0, 2, 1, 2, 0], Dmaj7: [-1, -1, 0, 2, 2, 2],
};
const E_SHAPES: Record<string, FretShape> = {
  '': [0, 2, 2, 1, 0, 0], m: [0, 2, 2, 0, 0, 0], '7': [0, 2, 0, 1, 0, 0], m7: [0, 2, 0, 0, 0, 0], maj7: [0, -1, 1, 1, 0, -1], sus4: [0, 2, 2, 2, 0, 0],
};
const A_SHAPES: Record<string, FretShape> = {
  '': [-1, 0, 2, 2, 2, 0], m: [-1, 0, 2, 2, 1, 0], '7': [-1, 0, 2, 0, 2, 0], m7: [-1, 0, 2, 0, 1, 0], maj7: [-1, 0, 2, 1, 2, 0],
  sus4: [-1, 0, 2, 2, 3, 0], sus2: [-1, 0, 2, 2, 0, 0], m7b5: [-1, 0, 1, 0, 1, -1], dim: [-1, 0, 1, 2, 1, -1],
};

const shapeAt = (tpl: FretShape, shift: number): FretShape => tpl.map((f) => (f < 0 ? -1 : f + shift));

/** Hasta 3 formas de tocar un acorde en guitarra: abierta, cejilla con forma de La / de Mi, y aguda. */
export function getChordVoicings(chord: string): Voicing[] {
  const { root, suffix } = parseChordSymbol(chord);
  const base = String(suffix || '').split('/')[0]!;
  const q = chordQualityKey(base);
  const rIdx = Math.max(0, sharpIndex(root));
  const out: Voicing[] = [];
  const push = (shape: FretShape | null | undefined, name: string) => {
    if (!shape) return;
    if (name === 'Abierto' && !shape.includes(0)) name = `Cejilla traste ${Math.min(...shape.filter((f) => f > 0))}`;
    const key = shape.join(',');
    if (out.some((v) => v.shape.join(',') === key)) return;
    out.push({ shape, name });
  };
  push(OPEN_VOICINGS[root + base] ?? OPEN_VOICINGS[root + q] ?? null, 'Abierto');
  const legacy = CHORD_SHAPES_GUITAR[root + base];
  if (legacy && Math.max(...legacy) <= 4) push(legacy, 'Abierto');
  const aShift = (rIdx - 9 + 12) % 12;
  const eShift = (rIdx - 4 + 12) % 12;
  // Solo formas exactas para la cualidad del acorde (nada de aproximaciones con notas ajenas)
  const aT = A_SHAPES[q] ?? null;
  const eT = E_SHAPES[q] ?? null;
  const cand: { shape: FretShape; name: string; pos: number }[] = [];
  if (aT) cand.push({ shape: shapeAt(aT, aShift), name: aShift === 0 ? 'Abierto' : `Cejilla traste ${aShift} · forma de La`, pos: aShift });
  if (eT) cand.push({ shape: shapeAt(eT, eShift), name: eShift === 0 ? 'Abierto' : `Cejilla traste ${eShift} · forma de Mi`, pos: eShift });
  cand.sort((x, y) => x.pos - y.pos).forEach((c) => push(c.shape, c.name));
  // Tercera opción más aguda (la forma de La una octava más arriba si cabe)
  if (out.length < 3 && aT && aShift + 12 <= 15 && aShift <= 3) push(shapeAt(aT, aShift + 12), `Traste ${aShift + 12} · forma de La aguda`);
  if (out.length < 3 && eT && eShift + 12 <= 15 && eShift <= 3) push(shapeAt(eT, eShift + 12), `Traste ${eShift + 12} · forma de Mi aguda`);
  return out.slice(0, 3);
}

/** Forma principal de guitarra (la primera digitación, o una aproximación por cejilla). */
export function getChordFretShape(chord: string): FretShape {
  try {
    const v = getChordVoicings(chord);
    if (v.length) return v[0]!.shape;
  } catch {
    /* se usa la alternativa */
  }
  const parsed = parseChordSymbol(chord);
  const direct = CHORD_SHAPES_GUITAR[chord];
  if (direct) return direct;
  const cleanFull = parsed.root + (parsed.suffix.startsWith('m') && !parsed.suffix.startsWith('maj') ? 'm' : '');
  const clean = CHORD_SHAPES_GUITAR[cleanFull];
  if (clean) return clean;
  const rootIdx = Math.max(0, sharpIndex(parsed.root));
  const baseE = CHORD_SHAPES_GUITAR[parsed.suffix.startsWith('m') ? 'Em' : 'E']!;
  const shift = (rootIdx - 4 + 12) % 12;
  if (shift === 0) return baseE;
  return baseE.map((f) => (f < 0 ? -1 : f + shift));
}

export function voicingFreqs(shape: FretShape): number[] {
  return shape
    .map((f, i) => (f < 0 ? null : 440 * Math.pow(2, (GTR_OPEN_MIDI[i]! + f - 69) / 12)))
    .filter((x): x is number => x !== null);
}

// ---------- Ukelele (Sol Do Mi La, cuerda 4 a 1) y bajo (Mi La Re Sol) ----------
export const UKE_TUNING = [7, 0, 4, 9] as const;
export const BASS_TUNING = [4, 9, 2, 7] as const;
const UKE_COMMON: Record<string, FretShape> = {
  C: [0, 0, 0, 3], Cm: [0, 3, 3, 3], C7: [0, 0, 0, 1], D: [2, 2, 2, 0], Dm: [2, 2, 1, 0], D7: [2, 2, 2, 3], E: [1, 4, 0, 2], Em: [0, 4, 3, 2],
  E7: [1, 2, 0, 2], F: [2, 0, 1, 0], Fm: [1, 0, 1, 3], G: [0, 2, 3, 2], Gm: [0, 2, 3, 1], G7: [0, 2, 1, 2], A: [2, 1, 0, 0], Am: [2, 0, 0, 0],
  A7: [0, 1, 0, 0], B: [4, 3, 2, 2], Bm: [4, 2, 2, 2], B7: [2, 3, 2, 2], 'A#': [3, 2, 1, 1], 'F#m': [2, 1, 2, 0], 'C#m': [1, 1, 0, 4],
};

export function ukuleleShape(chord: string): FretShape {
  const { root, suffix } = parseChordSymbol(String(chord || '').split('/')[0]);
  const common = UKE_COMMON[root + (suffix || '')];
  if (common) return common.slice();
  const pcs = chordPitchClasses(chord);
  if (!pcs.length) return [0, 0, 0, 0];
  const rootPc = pcs[0]!;
  const opts = UKE_TUNING.map((open) => {
    const o: number[] = [];
    for (let f = 0; f <= 7; f++) if (pcs.includes((open + f) % 12)) o.push(f);
    return o;
  });
  let best: FretShape | null = null;
  let bestScore = Infinity;
  const rec = (i: number, cur: number[]) => {
    if (i === 4) {
      const got = new Set(cur.map((f, s) => (UKE_TUNING[s]! + f) % 12));
      const need = pcs.length <= 4 ? pcs : pcs.slice(0, 4);
      if (!got.has(rootPc)) return;
      const missing = need.filter((p) => !got.has(p)).length;
      const fretted = cur.filter((f) => f > 0);
      const span = fretted.length ? Math.max(...fretted) - Math.min(...fretted) : 0;
      if (span > 3) return;
      const score = missing * 100 + Math.max(0, ...cur) * 3 + span * 2 + fretted.length;
      if (score < bestScore) {
        bestScore = score;
        best = cur.slice();
      }
      return;
    }
    for (const f of opts[i]!) {
      cur.push(f);
      rec(i + 1, cur);
      cur.pop();
    }
  };
  rec(0, []);
  return best ?? [0, 0, 0, 0];
}

/** Bajo: raíz (o bajo del acorde «/X») en la cuerda más grave posible dentro de los 5 primeros trastes, y su octava. */
export function bassShape(chord: string): FretShape {
  const parts = String(chord || '').split('/');
  const bassNote = parts[1] ? parseChordSymbol(parts[1]).root : parseChordSymbol(parts[0]).root;
  const pc = sharpIndex(bassNote);
  if (pc < 0) return [-1, -1, -1, -1];
  const shape = [-1, -1, -1, -1];
  for (let s = 0; s < 2; s++) {
    const f = (pc - BASS_TUNING[s]! + 12) % 12;
    if (f <= 5) {
      shape[s] = f;
      if (s + 2 < 4 && f + 2 <= 7) shape[s + 2] = f + 2;
      break;
    }
  }
  if (shape.every((x) => x < 0)) shape[1] = (pc - BASS_TUNING[1]! + 12) % 12;
  return shape;
}
