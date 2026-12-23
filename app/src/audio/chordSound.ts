// Sonido de un acorde (botones «Golpe» y «Arpegio» del diccionario, ventana de acorde, entrenador de la
// canción, escalas, lecciones y «Cambios»). Antes era el oscilador de playAcousticString (sonaba «a robot»);
// ahora suena con la misma guitarra acústica de Ritmos y arpegios (guitar.ts: muestras CC0 o síntesis), con las
// mismas notas, el mismo orden y el mismo reparto en el tiempo que la app actual.
import { getChordNotes } from '../music/chords';
import { noteToFreq } from '../music/notes';
import { bassShape, getChordVoicings, ukuleleShape, type FretShape } from '../music/voicings';
import { OPEN_STRINGS, playGuitarNotes, stopGuitar, type GuitarNote } from './guitar';
import { bassGtr, piano, ukulele, type SpriteSampler } from './sampler';
import { ensureAudio, studioInput } from './synth';

/** Notas del acorde: con digitación de guitarra, cuerda a cuerda; si no, las notas del acorde (bajo en la 3.ª octava). */
export function chordNotes(chord: string, guitarShape: FretShape | null, arpeggio = false): GuitarNote[] {
  if (guitarShape) {
    const out: GuitarNote[] = [];
    guitarShape.forEach((f, s) => {
      if (f < 0) return;
      const i = out.length;
      out.push({ freq: 440 * Math.pow(2, (OPEN_STRINGS[s]! + f - 69) / 12), duration: 1.6, delay: arpeggio ? i * 0.12 : i * 0.018, velocity: 0.1, string: s });
    });
    return out;
  }
  return getChordNotes(chord).map((n, i) => ({ freq: noteToFreq(n, i === 0 ? 3 : 4), duration: 1.4, delay: arpeggio ? i * 0.14 : i * 0.02, velocity: 0.11 }));
}

export function playChord(chord: string, guitarShape: FretShape | null, arpeggio = false): void {
  stopSampled();
  void playGuitarNotes(chordNotes(chord, guitarShape, arpeggio));
}

// ---------- Piano, ukelele y bajo con sonidos grabados (CC0) ----------
const UKE_OPEN = [67, 60, 64, 69]; // Sol4 Do4 Mi4 La4 (afinación re-entrante), cuerda 4 a 1
const BASS_OPEN = [28, 33, 38, 43]; // Mi1 La1 Re2 Sol2
let sampledNodes: { src: AudioBufferSourceNode; g: GainNode }[] = [];
let sampledSeq = 0;
function stopSampled(): void {
  sampledSeq++;
  const c = ensureAudio(); const now = c?.currentTime ?? 0;
  sampledNodes.forEach(({ src, g }) => { try { g.gain.cancelScheduledValues(now); g.gain.setTargetAtTime(0, now, 0.02); src.stop(now + 0.15); } catch { /* ya parada */ } });
  sampledNodes = [];
}
/** Notas MIDI del acorde para cada instrumento (las mismas que dibuja su diagrama). */
export function instrumentChordMidis(chord: string, instrument: 'piano' | 'ukulele' | 'bass'): number[] {
  if (instrument === 'ukulele') return ukuleleShape(chord).map((f, s) => (f < 0 ? -1 : UKE_OPEN[s]! + f)).filter((m) => m >= 0);
  if (instrument === 'bass') return bassShape(chord).map((f, s) => (f < 0 ? -1 : BASS_OPEN[s]! + f)).filter((m) => m >= 0);
  const names = getChordNotes(chord);
  const out: number[] = [];
  names.forEach((n, i) => {
    let m = Math.round(69 + 12 * Math.log2(noteToFreq(n, i === 0 ? 3 : 4) / 440));
    while (i > 0 && out.length && m <= out[out.length - 1]!) m += 12;
    out.push(m);
  });
  return out;
}
const SAMPLER: Record<'piano' | 'ukulele' | 'bass', SpriteSampler> = { piano, ukulele, bass: bassGtr };
/** Acorde con el sonido grabado del instrumento; mientras se descarga, la síntesis de siempre. */
export async function playInstrumentChord(chord: string, instrument: 'piano' | 'ukulele' | 'bass', arpeggio = false): Promise<void> {
  stopGuitar(); stopSampled();
  const my = sampledSeq;
  const c = ensureAudio(); if (!c) return;
  const midis = instrumentChordMidis(chord, instrument);
  const inst = SAMPLER[instrument];
  const ok = await inst.ready(c, 3000);
  if (my !== sampledSeq) return; // otro sonido ha empezado mientras se descargaba
  if (!ok) { void playGuitarNotes(midis.map((m, i) => ({ freq: 440 * Math.pow(2, (m - 69) / 12), duration: 1.4, delay: arpeggio ? i * 0.14 : i * 0.02, velocity: 0.11 }))); return; }
  const t0 = c.currentTime + 0.03;
  const step = arpeggio ? (instrument === 'bass' ? 0.3 : 0.14) : instrument === 'piano' ? 0.004 : 0.022;
  const vel = instrument === 'bass' ? 0.5 : instrument === 'piano' ? 0.16 : 0.28;
  midis.forEach((m, i) => {
    const g = c.createGain(); g.connect(studioInput(c));
    const src = inst.note(c, t0 + i * step, m, vel, instrument === 'bass' ? 1.2 : 1.6, g, 0.3);
    if (src) sampledNodes.push({ src, g });
  });
}

/** Notas sueltas (escalas) con el instrumento elegido: guitarra, piano, ukelele o bajo, cada uno en su registro. */
export async function playNotesOn(instrument: string, notes: { freq: number; delay: number; duration: number }[]): Promise<void> {
  const inst = instrument === 'piano' || instrument === 'ukulele' || instrument === 'bass' ? SAMPLER[instrument] : null;
  if (!inst) { void playGuitarNotes(notes.map((n) => ({ ...n, velocity: 0.12 }))); return; }
  stopGuitar(); stopSampled();
  const my = sampledSeq;
  const c = ensureAudio(); if (!c) return;
  const ok = await inst.ready(c, 3000);
  if (my !== sampledSeq) return;
  const fit = (m: number) => { if (instrument === 'bass') { m -= 12; while (m > 55) m -= 12; while (m < 28) m += 12; } if (instrument === 'ukulele') while (m < 60) m += 12; return m; };
  if (!ok) { void playGuitarNotes(notes.map((n) => ({ ...n, velocity: 0.12 }))); return; }
  const t0 = c.currentTime + 0.03, vel = instrument === 'bass' ? 0.5 : instrument === 'piano' ? 0.16 : 0.28;
  for (const n of notes) {
    const g = c.createGain(); g.connect(studioInput(c));
    const src = inst.note(c, t0 + n.delay, fit(Math.round(69 + 12 * Math.log2(n.freq / 440))), vel, n.duration, g, 0.2);
    if (src) sampledNodes.push({ src, g });
  }
}

// Último acorde abierto en la ventana de acorde y su digitación (currentModalChord y currentModalVoicingIndex
// de la app actual; al empezar, Do con la primera forma). Con guitarra, ese acorde suena con esa digitación
// también desde otras pantallas (escalas, entrenador…), como en la actual.
const modal = { chord: 'C', idx: 0 };
export function setModalChord(chord: string, voicingIndex = 0): void { modal.chord = chord || 'C'; modal.idx = voicingIndex; }

/** playChordAudio de la app actual. */
/** shape: la forma concreta que hay que tocar en la guitarra (p. ej. la elegida en el diccionario). */
export function playChordAudio(chord: string, instrument: string, arpeggio = false, shape?: number[] | null): void {
  if (instrument === 'piano' || instrument === 'ukulele' || instrument === 'bass') { void playInstrumentChord(chord, instrument, arpeggio); return; }
  if (instrument === 'guitar' && shape) { playChord(chord, shape, arpeggio); return; }
  if (instrument === 'guitar' && chord === modal.chord) {
    const vs = getChordVoicings(chord);
    const v = vs[modal.idx] ?? vs[0];
    if (v) { playChord(chord, v.shape, arpeggio); return; }
  }
  playChord(chord, null, arpeggio);
}
