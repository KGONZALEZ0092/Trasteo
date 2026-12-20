// Sonido básico de la app actual (ensureAudio, getStudioBus, playAcousticString, playChordAudio): una onda
// triangular con ataque y caída. El motor con instrumentos reales llegará en la Fase 4.
import { getChordNotes } from '../music/chords';
import { noteToFreq } from '../music/notes';
import { getChordVoicings, voicingFreqs, type FretShape } from '../music/voicings';

let ctx: AudioContext | null = null;
let bus: { ctx: AudioContext; input: GainNode } | null = null;

export function ensureAudio(): AudioContext | null {
  if (!ctx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctor) ctx = new Ctor();
  }
  if (ctx && ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function studioBus(c: AudioContext) {
  if (bus && bus.ctx === c) return bus;
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.85, c.currentTime);
  gain.connect(c.destination);
  bus = { ctx: c, input: gain };
  return bus;
}

/** Entrada del bus de salida (para sonidos propios, como la nota pedal de Escalas). */
export function studioInput(c: AudioContext): GainNode { return studioBus(c).input; }

export function playAcousticString(freq: number, duration = 0.8, delay = 0, velocity = 0.12): void {
  const c = ensureAudio();
  if (!c) return;
  const b = studioBus(c);
  const now = c.currentTime + Math.max(0, delay);
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(Math.max(32, Math.min(4200, freq)), now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(velocity, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(b.input);
  osc.start(now);
  osc.stop(now + duration + 0.04);
}

/** playChordAudio: con guitarra suena la digitación elegida; con otros instrumentos, las notas del acorde. */
export function playChord(chord: string, guitarShape: FretShape | null, arpeggio = false): void {
  if (guitarShape) {
    voicingFreqs(guitarShape).forEach((f, i) => playAcousticString(f, 1.1, arpeggio ? i * 0.12 : i * 0.018, 0.1));
    return;
  }
  getChordNotes(chord).forEach((n, i) => playAcousticString(noteToFreq(n, i === 0 ? 3 : 4), 0.85, arpeggio ? i * 0.14 : i * 0.02, 0.11));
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

// ---------- Percusión de los ritmos (playGameDrum / getNoiseBuffer de index.html) ----------
let noiseBufferCache: AudioBuffer | null = null;
function getNoiseBuffer(c: AudioContext): AudioBuffer {
  if (noiseBufferCache && noiseBufferCache.sampleRate === c.sampleRate) return noiseBufferCache;
  const buf = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  noiseBufferCache = buf;
  return buf;
}
export function playGameDrum(kind: 'snare' | 'hihat' | 'chuck' = 'snare', delay = 0, velocity = 0.1): void {
  const c = ensureAudio();
  if (!c) return;
  const input = studioInput(c);
  const now = c.currentTime + Math.max(0, delay);
  const noise = c.createBufferSource();
  noise.buffer = getNoiseBuffer(c);
  const filter = c.createBiquadFilter();
  const gain = c.createGain();
  let dur = 0.12;
  if (kind === 'hihat') {
    filter.type = 'highpass'; filter.frequency.setValueAtTime(7000, now); dur = 0.045;
  } else if (kind === 'chuck') {
    filter.type = 'bandpass'; filter.frequency.setValueAtTime(1800, now); filter.Q.setValueAtTime(0.8, now); dur = 0.06;
  } else {
    filter.type = 'bandpass'; filter.frequency.setValueAtTime(2200, now); filter.Q.setValueAtTime(0.7, now); dur = 0.14;
    const body = c.createOscillator(), bodyGain = c.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(190, now);
    bodyGain.gain.setValueAtTime(velocity * 0.6, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
    body.connect(bodyGain); bodyGain.connect(input);
    body.start(now); body.stop(now + 0.12);
  }
  gain.gain.setValueAtTime(velocity, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  noise.connect(filter); filter.connect(gain); gain.connect(input);
  noise.start(now); noise.stop(now + dur + 0.02);
}
/** lpClick: el «clic» de la cuenta atrás (va directo a la salida, como en la actual). */
export function playClick(at: number, accent: boolean): void {
  const c = ensureAudio();
  if (!c) return;
  const o = c.createOscillator(), g = c.createGain();
  o.frequency.value = accent ? 1760 : 1320;
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(accent ? 0.22 : 0.14, at + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.05);
  o.connect(g); g.connect(c.destination); o.start(at); o.stop(at + 0.06);
}
