// Sonido de un acorde (botones «Golpe» y «Arpegio» del diccionario, ventana de acorde, entrenador de la
// canción, escalas, lecciones y «Cambios»). Antes era el oscilador de playAcousticString (sonaba «a robot»);
// ahora suena con la misma guitarra acústica de Ritmos y arpegios (guitar.ts: muestras CC0 o síntesis), con las
// mismas notas, el mismo orden y el mismo reparto en el tiempo que la app actual.
import { getChordNotes } from '../music/chords';
import { noteToFreq } from '../music/notes';
import { getChordVoicings, type FretShape } from '../music/voicings';
import { OPEN_STRINGS, playGuitarNotes, type GuitarNote } from './guitar';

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
  void playGuitarNotes(chordNotes(chord, guitarShape, arpeggio));
}

// Último acorde abierto en la ventana de acorde y su digitación (currentModalChord y currentModalVoicingIndex
// de la app actual; al empezar, Do con la primera forma). Con guitarra, ese acorde suena con esa digitación
// también desde otras pantallas (escalas, entrenador…), como en la actual.
const modal = { chord: 'C', idx: 0 };
export function setModalChord(chord: string, voicingIndex = 0): void { modal.chord = chord || 'C'; modal.idx = voicingIndex; }

/** playChordAudio de la app actual. */
export function playChordAudio(chord: string, instrument: string, arpeggio = false): void {
  if (instrument === 'guitar' && chord === modal.chord) {
    const vs = getChordVoicings(chord);
    const v = vs[modal.idx] ?? vs[0];
    if (v) { playChord(chord, v.shape, arpeggio); return; }
  }
  playChord(chord, null, arpeggio);
}
