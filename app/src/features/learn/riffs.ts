// Riffs y melodías para aprender a puntear: solo obras de DOMINIO PÚBLICO (autores fallecidos hace más de 80 años
// o melodías tradicionales), con arreglos propios de Trasteo. Cada nota se escribe por su nombre y la digitación
// (cuerda y traste) se calcula sola buscando la posición más cómoda.
/** Afinación estándar, de la 6ª a la 1ª (MIDI). */
const OPEN_STRINGS = [40, 45, 50, 55, 59, 64];

export interface Riff {
  id: string; name: string; origin: string; level: 1 | 2 | 3; bpm: number; beats: number;
  /** Notas separadas por espacios: «A4:1» (nota y duración en pulsos); acordes con «+»: «E2+B4:1»; silencio «-:1». */
  score: string;
  desc: string;
}

export const RIFFS: Riff[] = [
  { id: 'oda', name: 'Oda a la alegría', origin: 'L. van Beethoven (1824) · dominio público', level: 1, bpm: 100, beats: 4,
    score: 'E4:1 E4:1 F4:1 G4:1 G4:1 F4:1 E4:1 D4:1 C4:1 C4:1 D4:1 E4:1 E4:1.5 D4:0.5 D4:2 E4:1 E4:1 F4:1 G4:1 G4:1 F4:1 E4:1 D4:1 C4:1 C4:1 D4:1 E4:1 D4:1.5 C4:0.5 C4:2',
    desc: 'La primera melodía de casi todo el mundo: notas seguidas, sin saltos, en las tres cuerdas agudas.' },
  { id: 'frere', name: 'Martinillo (Frère Jacques)', origin: 'Canción tradicional francesa · dominio público', level: 1, bpm: 110, beats: 4,
    score: 'C4:1 D4:1 E4:1 C4:1 C4:1 D4:1 E4:1 C4:1 E4:1 F4:1 G4:2 E4:1 F4:1 G4:2 G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4:1 C4:1 G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4:1 C4:1 C4:1 G3:1 C4:2 C4:1 G3:1 C4:2',
    desc: 'Ideal para empezar a puntear: frases cortas que se repiten y caben en los primeros trastes.' },
  { id: 'estrellita', name: 'Estrellita (Twinkle, Twinkle)', origin: 'Melodía tradicional francesa (siglo XVIII) · dominio público', level: 1, bpm: 100, beats: 4,
    score: 'C4:1 C4:1 G4:1 G4:1 A4:1 A4:1 G4:2 F4:1 F4:1 E4:1 E4:1 D4:1 D4:1 C4:2 G4:1 G4:1 F4:1 F4:1 E4:1 E4:1 D4:2 G4:1 G4:1 F4:1 F4:1 E4:1 E4:1 D4:2 C4:1 C4:1 G4:1 G4:1 A4:1 A4:1 G4:2 F4:1 F4:1 E4:1 E4:1 D4:1 D4:1 C4:2',
    desc: 'La de «Campanita del lugar» y el abecedario: cada nota se repite dos veces, ideal para coger soltura.' },
  { id: 'cucaracha', name: 'La cucaracha', origin: 'Canción tradicional mexicana · dominio público', level: 1, bpm: 120, beats: 4,
    score: 'C4:0.5 C4:0.5 C4:0.5 F4:1.5 A4:1 C4:0.5 C4:0.5 C4:0.5 F4:1.5 A4:1 F4:1 F4:0.5 E4:0.5 E4:0.5 D4:0.5 D4:0.5 C4:2.5 C4:0.5 C4:0.5 C4:0.5 E4:1.5 G4:1 C4:0.5 C4:0.5 C4:0.5 E4:1.5 G4:1 C5:1 D5:0.5 C5:0.5 A#4:0.5 A4:0.5 G4:0.5 F4:2.5',
    desc: 'Tres notas repetidas y un salto: perfecta para trabajar el ritmo de la mano derecha.' },
  { id: 'santos', name: 'When the Saints Go Marching In', origin: 'Espiritual tradicional · dominio público', level: 1, bpm: 120, beats: 4,
    score: '-:1 C4:1 E4:1 F4:1 G4:4 -:1 C4:1 E4:1 F4:1 G4:4 -:1 C4:1 E4:1 F4:1 G4:2 E4:2 C4:2 E4:2 D4:4 -:1 E4:1 E4:1 D4:1 C4:3 C4:1 E4:2 G4:2 G4:1 F4:3 -:1 E4:1 F4:1 G4:1 E4:2 C4:2 D4:2 C4:4',
    desc: 'Clásico de Nueva Orleans: notas largas para cuidar que cada una suene limpia.' },
  { id: 'greensleeves', name: 'Greensleeves', origin: 'Melodía inglesa del siglo XVI · dominio público', level: 2, bpm: 90, beats: 3,
    score: 'A3:1 C4:2 D4:1 E4:1.5 F4:0.5 E4:1 D4:2 B3:1 G3:1.5 A3:0.5 B3:1 C4:2 A3:1 A3:1.5 G#3:0.5 A3:1 B3:2 G#3:1 E3:2 A3:1 C4:2 D4:1 E4:1.5 F4:0.5 E4:1 D4:2 B3:1 G3:1.5 A3:0.5 B3:1 C4:1.5 B3:0.5 A3:1 G#3:1.5 F#3:0.5 G#3:1 A3:3',
    desc: 'En La menor y en 3/4. Fíjate en el Sol sostenido: es lo que le da ese aire antiguo.' },
  { id: 'elisa', name: 'Para Elisa', origin: 'L. van Beethoven (1810) · dominio público', level: 2, bpm: 70, beats: 3,
    score: 'E4:0.5 D#4:0.5 E4:0.5 D#4:0.5 E4:0.5 B3:0.5 D4:0.5 C4:0.5 A3:1.5 C3:0.5 E3:0.5 A3:0.5 B3:1.5 E3:0.5 G#3:0.5 B3:0.5 C4:1.5 E3:0.5 E4:0.5 D#4:0.5 E4:0.5 D#4:0.5 E4:0.5 B3:0.5 D4:0.5 C4:0.5 A3:1.5 C3:0.5 E3:0.5 A3:0.5 B3:1.5 E3:0.5 C4:0.5 B3:0.5 A3:3',
    desc: 'El vaivén Mi–Re♯ del principio se toca con dos dedos en la primera cuerda, sin mover la mano.' },
  { id: 'canon', name: 'Canon de Pachelbel (melodía)', origin: 'J. Pachelbel (c. 1680) · dominio público', level: 2, bpm: 70, beats: 4,
    score: 'F#4:2 E4:2 D4:2 C#4:2 B3:2 A3:2 B3:2 C#4:2 D4:2 C#4:2 B3:2 A3:2 G3:2 F#3:2 G3:2 E3:2',
    desc: 'La línea que baja nota a nota sobre la progresión más famosa de la historia (D A Bm F#m G D G A).' },
  { id: 'romance', name: 'Romance anónimo (primera parte)', origin: 'Anónimo (siglo XIX) · dominio público', level: 3, bpm: 60, beats: 3,
    score: 'E2+B4:0.333 B3:0.333 G3:0.333 B4:0.333 B3:0.333 G3:0.333 B4:0.333 B3:0.333 G3:0.333 B4:0.333 B3:0.333 G3:0.333 A4:0.333 B3:0.333 G3:0.333 G4:0.333 B3:0.333 G3:0.333 G4:0.333 B3:0.333 G3:0.333 F#4:0.333 B3:0.333 G3:0.333 E4:0.333 B3:0.333 G3:0.333 E4:0.333 B3:0.333 G3:0.333 G4:0.333 B3:0.333 G3:0.333 B4:0.333 B3:0.333 G3:0.333 E2+E5:0.333 B3:0.333 G3:0.333 E5:0.333 B3:0.333 G3:0.333 E5:0.333 B3:0.333 G3:0.333 E5:0.333 B3:0.333 G3:0.333 D5:0.333 B3:0.333 G3:0.333 C5:0.333 B3:0.333 G3:0.333 A2+C5:0.333 B3:0.333 A3:0.333 B4:0.333 B3:0.333 A3:0.333 A4:0.333 B3:0.333 A3:0.333',
    desc: 'Arpegio en tresillos: la melodía en la primera cuerda y la segunda y tercera al aire. Pulgar en el bajo de cada compás.' },
  { id: 'boogie', name: 'Boogie de blues en La', origin: 'Patrón tradicional de blues · dominio público', level: 2, bpm: 110, beats: 4,
    score: 'A2+E3:0.67 A2+E3:0.33 A2+F#3:0.67 A2+F#3:0.33 A2+G3:0.67 A2+G3:0.33 A2+F#3:0.67 A2+F#3:0.33 A2+E3:0.67 A2+E3:0.33 A2+F#3:0.67 A2+F#3:0.33 A2+G3:0.67 A2+G3:0.33 A2+F#3:0.67 A2+F#3:0.33 D3+A3:0.67 D3+A3:0.33 D3+B3:0.67 D3+B3:0.33 D3+C4:0.67 D3+C4:0.33 D3+B3:0.67 D3+B3:0.33 A2+E3:0.67 A2+E3:0.33 A2+F#3:0.67 A2+F#3:0.33 A2+G3:0.67 A2+G3:0.33 A2+F#3:0.67 A2+F#3:0.33',
    desc: 'El acompañamiento de blues de toda la vida, con swing: quinta, sexta y séptima sobre el bajo al aire.' },
  { id: 'andaluza', name: 'Cadencia andaluza (punteo)', origin: 'Motivo popular flamenco · arreglo de Trasteo', level: 2, bpm: 96, beats: 4,
    score: 'A3:0.5 C4:0.5 E4:0.5 C4:0.5 A3:1 -:1 G3:0.5 B3:0.5 D4:0.5 B3:0.5 G3:1 -:1 F3:0.5 A3:0.5 C4:0.5 A3:0.5 F3:1 -:1 E3:0.5 G#3:0.5 B3:0.5 F4:0.5 E4:2',
    desc: 'Am–G–F–E, el sonido del flamenco, punteado acorde a acorde. Termina en el Mi con el Fa de adorno.' },
];

const NOTE_IDX: Record<string, number> = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
export function noteToMidi(n: string): number | null {
  const m = n.match(/^([A-G](?:#|b)?)(-?\d)$/);
  if (!m || NOTE_IDX[m[1]!] == null) return null;
  return 12 * (Number(m[2]) + 1) + NOTE_IDX[m[1]!]!;
}

export interface RiffNote { at: number; dur: number; midis: number[]; pos: { string: number; fret: number }[] }

/** Partitura → notas con tiempo (en pulsos) y digitación. La digitación minimiza los saltos de la mano. */
export function parseRiff(score: string, maxFret = 12): RiffNote[] {
  const events: { at: number; dur: number; midis: number[] }[] = [];
  let at = 0;
  for (const tok of score.trim().split(/\s+/)) {
    const [notes, d] = tok.split(':');
    const dur = Number(d) || 1;
    const midis = notes === '-' ? [] : notes!.split('+').map(noteToMidi).filter((x): x is number => x != null);
    events.push({ at, dur, midis });
    at += dur;
  }
  // Programación dinámica sobre «posición de la mano» (traste medio) para cada evento.
  type Opt = { pos: { string: number; fret: number }[]; hand: number; cost: number; prev: number };
  const options = (midis: number[]): { pos: { string: number; fret: number }[]; hand: number }[] => {
    if (!midis.length) return [{ pos: [], hand: -1 }];
    const per = midis.map((m) => OPEN_STRINGS.map((o, s) => ({ string: s, fret: m - o })).filter((p) => p.fret >= 0 && p.fret <= maxFret));
    const out: { pos: { string: number; fret: number }[]; hand: number }[] = [];
    const rec = (i: number, acc: { string: number; fret: number }[]) => {
      if (i === per.length) {
        const fretted = acc.filter((p) => p.fret > 0).map((p) => p.fret);
        if (fretted.length && Math.max(...fretted) - Math.min(...fretted) > 3) return;
        out.push({ pos: [...acc], hand: fretted.length ? fretted.reduce((a, b) => a + b, 0) / fretted.length : 0 });
        return;
      }
      for (const p of per[i]!) if (!acc.some((q) => q.string === p.string)) rec(i + 1, [...acc, p]);
    };
    rec(0, []);
    return out.length ? out : [{ pos: [], hand: -1 }];
  };
  const layers: Opt[][] = [];
  events.forEach((ev, i) => {
    const opts = options(ev.midis);
    layers.push(opts.map((o) => {
      const base = o.pos.reduce((a, p) => a + p.fret * 0.08, 0); // preferir trastes bajos
      if (i === 0) return { ...o, cost: base, prev: -1 };
      let best = Infinity, bi = 0;
      layers[i - 1]!.forEach((po, j) => {
        const move = o.hand < 0 || po.hand < 0 || o.hand === 0 || po.hand === 0 ? 0 : Math.abs(o.hand - po.hand);
        const c = po.cost + base + move * (move > 2 ? 1.5 : 0.6);
        if (c < best) { best = c; bi = j; }
      });
      return { ...o, cost: best, prev: bi };
    }));
  });
  const chosen: Opt[] = [];
  let k = layers.length ? layers[layers.length - 1]!.reduce((bi, o, j, arr) => (o.cost < arr[bi]!.cost ? j : bi), 0) : 0;
  for (let i = layers.length - 1; i >= 0; i--) { const o = layers[i]![k]!; chosen[i] = o; k = o.prev; }
  return events.map((ev, i) => ({ ...ev, pos: chosen[i]?.pos ?? [] }));
}

/** Tablatura en texto (cuerdas de aguda a grave), un carácter por corchea aproximada. */
/** La tablatura por columnas: una columna por nota, con sus 6 líneas de la 1ª (e) a la 6ª (E). */
export function riffTabColumns(notes: RiffNote[]): string[][] {
  return notes.map((n) => {
    const txts = Array.from({ length: 6 }, (_, s) => { const p = n.pos.find((q) => q.string === s); return p ? String(p.fret) : ''; });
    const w = Math.max(Math.max(2, Math.round(n.dur * 2)) + 1, ...txts.map((t) => t.length + 1));
    return txts.map((t) => t.padEnd(w, '-')).reverse();
  });
}

export function riffTab(notes: RiffNote[]): string[] {
  const names = ['E', 'A', 'D', 'G', 'B', 'e'];
  const rows = names.map((n) => `${n}|`);
  for (const n of notes) {
    const txts = Array.from({ length: 6 }, (_, s) => { const p = n.pos.find((q) => q.string === s); return p ? String(p.fret) : ''; });
    const w = Math.max(Math.max(2, Math.round(n.dur * 2)) + 1, ...txts.map((t) => t.length + 1));
    for (let s = 0; s < 6; s++) rows[s] += txts[s]!.padEnd(w, '-');
  }
  return rows.map((r) => r + '|').reverse();
}

export const midiToFreq = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
