// Banda de la canción: traslado del motor de la app clásica (bandScheduleStep y compañía, index.html) con los
// mismos estilos, patrones, secciones (estrofa / estribillo cada 4 compases), redobles, platos y bajo.
// Lo que cambia es el sonido: 12 instrumentos con grabaciones reales CC0 (public/audio/LICENSE-band.txt):
// batería, cajón, congas, percusión menor (pandereta, shaker, güiro, claves, cencerro, palmas), bajo, guitarra
// acústica, guitarra española, piano, piano eléctrico, vibráfono, armónica y saxo. Cada cuerda de guitarra deja
// de sonar cuando se vuelve a tocar. El bajo es un bajo eléctrico grabado (Karoryfer
// «Black and Blue Basses», CC0). Mientras se descargan las muestras suena la síntesis de la clásica.
// Programación con antelación (≈140 ms) sobre el reloj del contexto de audio, como la clásica.
import { getChordNotes } from '../music/chords';
import { SHARP_NOTES, noteToFreq } from '../music/notes';
import { BAND_STYLES, type BandStyle, type Stem } from '../features/band/bandStyles';
import { ensureAudio, noiseBuffer, studioInput } from './synth';
import { guitarNoteAt, guitarReady } from './guitar';
import { bassGtr, drumKit, ePiano, electricGtr, harmonica, nylonGtr, piano, tenorSax, vibes, type SpriteSampler } from './sampler';
import { bandRhythmPattern, bandRhythmVariations, stemsFor } from '../features/band/bandStyles';

export interface BandConfig { style: string; bpm: number; speed: number; stems: Record<Stem, boolean>; gtrVar?: number; vols?: Partial<Record<Stem, number>> }
export interface BandTick { idx: number; chord: string; section: 'verse' | 'chorus' }

interface Mix { ctx: AudioContext; master: GainNode; vol: Record<Stem | 'guitarDist' | 'electricDist', GainNode>; drums: GainNode; perc: GainNode; bass: AudioNode; gtr: GainNode; gtrDist: AudioNode; nylon: GainNode; keys: GainNode; lead: GainNode }

let mix: Mix | null = null;
let timer: number | null = null;
let nextTime = 0, step = 0;
let seq: string[] = ['C', 'G', 'Am', 'F'];
let perBar: 1 | 2 = 1;
let cfg: BandConfig = { style: 'pop', bpm: 96, speed: 1, stems: stemsFor('pop') };
let onTick: ((t: BandTick | null) => void) | null = null;
let uiTimers: number[] = [];
const live = new Set<AudioScheduledSourceNode>();
const lastString: Record<'steel' | 'nylon' | 'electric', ({ gain: GainNode; at: number } | null)[]> = { steel: [null, null, null, null, null, null], nylon: [null, null, null, null, null, null], electric: [null, null, null, null, null, null] };
const SAMPLERS: SpriteSampler[] = [drumKit, bassGtr, nylonGtr, electricGtr, piano, ePiano, vibes, harmonica, tenorSax];

const track = <T extends AudioScheduledSourceNode>(n: T): T => { live.add(n); n.addEventListener('ended', () => live.delete(n)); return n; };
const styleOf = (): BandStyle => BAND_STYLES[cfg.style] ?? BAND_STYLES.pop!;
const tempo = () => Math.max(40, cfg.bpm * cfg.speed);

function getMix(ctx: AudioContext): Mix {
  if (mix && mix.ctx === ctx) return mix;
  const master = ctx.createGain(); master.gain.value = 0.9;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 3.5; comp.attack.value = 0.006; comp.release.value = 0.18;
  master.connect(comp); comp.connect(studioInput(ctx));
  // Reverb sencilla con respuesta generada (como la clásica).
  const len = Math.floor(ctx.sampleRate * 1.6);
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
  const verb = ctx.createConvolver(); verb.buffer = ir;
  const verbIn = ctx.createGain(); verbIn.gain.value = 0.28; verbIn.connect(verb); verb.connect(master);
  const mk = (vol: number, send: number, pan: number) => {
    const g = ctx.createGain(); g.gain.value = vol;
    let out: AudioNode = g;
    if (ctx.createStereoPanner && pan) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); out = p; }
    out.connect(master);
    if (send) { const s = ctx.createGain(); s.gain.value = send; out.connect(s); s.connect(verbIn); }
    return g;
  };
  const gtr = mk(1, 0.3, -0.22);
  // Saturación para el rock (acordes de quinta), sobre la guitarra grabada.
  const ws = ctx.createWaveShaper(); const curve = new Float32Array(256);
  for (let i = 0; i < 256; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(x * 5); }
  ws.curve = curve;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200;
  const pre = ctx.createGain(); pre.gain.value = 2.2; const post = ctx.createGain(); post.gain.value = 0.35;
  pre.connect(ws); ws.connect(lp); lp.connect(post); post.connect(gtr);
  // Bajo eléctrico grabado (sin el siseo de las cuerdas).
  const bassBus = mk(1.1, 0, 0);
  const bassLp = ctx.createBiquadFilter(); bassLp.type = 'lowpass'; bassLp.frequency.value = 2400; bassLp.connect(bassBus);
  const buses = { electric: mk(1, 0.25, -0.1), drums: mk(0.95, 0.12, 0), perc: mk(0.75, 0.2, 0.25), nylon: mk(1, 0.3, 0.22), keys: mk(0.85, 0.35, 0.18), lead: mk(0.7, 0.4, -0.1) };
  // Volumen propio de cada instrumento, delante de su bus.
  const vg = (to: AudioNode) => { const g = ctx.createGain(); g.connect(to); return g; };
  const vol = {
    drums: vg(buses.drums), cajon: vg(buses.perc), congas: vg(buses.perc), perc: vg(buses.perc), bass: vg(bassLp),
    guitar: vg(gtr), guitarDist: vg(pre), electric: vg(buses.electric), electricDist: vg(pre), nylon: vg(buses.nylon), piano: vg(buses.keys), epiano: vg(buses.keys),
    vibes: vg(buses.keys), harmonica: vg(buses.lead), sax: vg(buses.lead),
  } as Record<Stem | 'guitarDist' | 'electricDist', GainNode>;
  mix = { ctx, master, vol, drums: vol.drums, perc: vol.perc, bass: vol.bass, gtr: vol.guitar, gtrDist: vol.guitarDist, nylon: vol.nylon, keys: buses.keys, lead: buses.lead };
  applyVols();
  return mix;
}

/** Volumen de cada instrumento (1 = normal, 0 a 1,5), también mientras suena. */
// Igualación de niveles entre instrumentos (medido: RMS de cada uno sonando solo, mismo tempo y acordes),
// para que a volumen 100% todos se oigan parecido: el bajo sonaba ~12 dB por encima de la guitarra acústica.
const LEVEL_TRIM: Partial<Record<Stem | 'guitarDist' | 'electricDist', number>> = {
  bass: 0.47, guitar: 2.5, electric: 0.63, electricDist: 0.63, cajon: 1.6, congas: 1.3, perc: 1.8,
  piano: 5, epiano: 4, harmonica: 5, sax: 5,
};

function applyVols() {
  if (!mix) return;
  const t = mix.ctx.currentTime;
  for (const k of Object.keys(mix.vol) as (Stem | 'guitarDist' | 'electricDist')[]) {
    const v = cfg.vols?.[k === 'guitarDist' ? 'guitar' : k === 'electricDist' ? 'electric' : k] ?? 1;
    mix.vol[k].gain.setTargetAtTime(Math.max(0, Math.min(1.5, v)) * (LEVEL_TRIM[k] ?? 1), t, 0.03);
  }
}

function env(ctx: AudioContext, node: AudioNode, when: number, a: number, peak: number, dec: number, sustain = 0.0001, release = 0): GainNode {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, when);
  g.gain.linearRampToValueAtTime(peak, when + a);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0001, sustain), when + a + dec);
  if (release) g.gain.exponentialRampToValueAtTime(0.0001, when + a + dec + release);
  node.connect(g);
  return g;
}

// ---------- Muestras ----------
/** Nota de un instrumento de muestras por una ganancia propia (para poder cortarla). null si aún no hay muestras. */
function sampled(ctx: AudioContext, inst: SpriteSampler, when: number, midi: number, vel: number, dur: number, dest: AudioNode, release = 0.12): GainNode | null {
  if (!inst.isReady(ctx)) return null;
  const g = ctx.createGain(); g.connect(dest);
  const src = inst.note(ctx, when, midi, vel, dur, g, release);
  if (!src) { g.disconnect(); return null; }
  track(src);
  return g;
}
/** Golpes de drums.mp3 (ver tools/audio/build-drums-sprite.mjs). */
const HIT = { kick: 0, snare: 2, rim: 4, hat: 5, hatOpen: 7, crash: 8, cajonLow: 9, cajonHigh: 11, shaker: 13, tomHi: 14, tomLo: 15,
  conga: 16, congaMute: 17, tumba: 18, bongoHi: 19, bongoLo: 20, tamb: 21, guiro: 22, claves: 23, cowbell: 24, clap: 25 } as const;
const ALT = new Set<number>([HIT.kick, HIT.snare, HIT.hat, HIT.cajonLow, HIT.cajonHigh]);
let altFlip = 0;
/** Golpe grabado; devuelve false si las muestras aún no están (para usar la síntesis). */
function hit(ctx: AudioContext, when: number, id: number, vel: number, dest: AudioNode, dur = 1): boolean {
  const k = ALT.has(id) ? id + ((altFlip++) & 1) : id; // alterna dos tomas para que no suene a máquina
  return !!sampled(ctx, drumKit, when, k, 0.55 * vel, dur, dest, 0.08);
}

// ---------- Batería (síntesis de la clásica, mientras cargan las muestras) ----------
function noise(ctx: AudioContext, when: number, dur: number, type: BiquadFilterType, freq: number, q: number, vol: number, dest: AudioNode, decay?: number) {
  const src = track(ctx.createBufferSource()); src.buffer = noiseBuffer(ctx);
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; if (q) f.Q.value = q;
  src.connect(f);
  env(ctx, f, when, 0.001, vol, decay || dur).connect(dest);
  src.start(when, Math.random() * 0.3); src.stop(when + dur + 0.05);
}
function kick(ctx: AudioContext, when: number, vel: number, dest: AudioNode) {
  if (hit(ctx, when, HIT.kick, vel * 1.1, dest)) return;
  const o = track(ctx.createOscillator()); o.type = 'sine';
  o.frequency.setValueAtTime(150, when); o.frequency.exponentialRampToValueAtTime(48, when + 0.09); o.frequency.exponentialRampToValueAtTime(40, when + 0.35);
  env(ctx, o, when, 0.002, 0.9 * vel, 0.38).connect(dest);
  o.start(when); o.stop(when + 0.45);
  noise(ctx, when, 0.012, 'highpass', 3000, 0, 0.18 * vel, dest, 0.012);
}
function snare(ctx: AudioContext, when: number, vel: number, dest: AudioNode, rim = false) {
  if (hit(ctx, when, rim ? HIT.rim : HIT.snare, rim ? vel * 1.2 : vel, dest)) return;
  if (rim) {
    const o = track(ctx.createOscillator()); o.type = 'square'; o.frequency.value = 1700;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1700; bp.Q.value = 4;
    o.connect(bp); env(ctx, bp, when, 0.001, 0.35 * vel, 0.03).connect(dest);
    o.start(when); o.stop(when + 0.06);
    return;
  }
  const o = track(ctx.createOscillator()); o.type = 'triangle';
  o.frequency.setValueAtTime(230, when); o.frequency.exponentialRampToValueAtTime(170, when + 0.08);
  env(ctx, o, when, 0.001, 0.4 * vel, 0.1).connect(dest); o.start(when); o.stop(when + 0.15);
  noise(ctx, when, 0.22, 'bandpass', 3800, 0.6, 0.55 * vel, dest, 0.18);
}
const hat = (ctx: AudioContext, when: number, vel: number, dest: AudioNode, open = false) => hit(ctx, when, open ? HIT.hatOpen : HIT.hat, (open ? 0.45 : 0.4) * vel, dest, open ? 0.5 : 0.15) || noise(ctx, when, open ? 0.35 : 0.06, 'highpass', 7500, 0, (open ? 0.22 : 0.18) * vel, dest, open ? 0.3 : 0.045);
function ride(ctx: AudioContext, when: number, vel: number, dest: AudioNode) {
  if (hit(ctx, when, HIT.crash, 0.22 * vel, dest, 0.35)) return;
  [520, 795, 1370].forEach((fq) => {
    const o = track(ctx.createOscillator()); o.type = 'square'; o.frequency.value = fq * 2.3;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 5000;
    o.connect(hp); env(ctx, hp, when, 0.001, 0.025 * vel, 0.5).connect(dest); o.start(when); o.stop(when + 0.6);
  });
  noise(ctx, when, 0.4, 'highpass', 9000, 0, 0.08 * vel, dest, 0.35);
}
const crash = (ctx: AudioContext, when: number, vel: number, dest: AudioNode) => hit(ctx, when, HIT.crash, 0.7 * vel, dest, 1.1) || noise(ctx, when, 1.6, 'highpass', 5000, 0, 0.32 * vel, dest, 1.5);
function tom(ctx: AudioContext, when: number, vel: number, dest: AudioNode, pitch: number, real = true) {
  if (real && hit(ctx, when, pitch >= 150 ? HIT.tomHi : HIT.tomLo, vel, dest)) return;
  const o = track(ctx.createOscillator()); o.type = 'sine';
  o.frequency.setValueAtTime(pitch * 1.4, when); o.frequency.exponentialRampToValueAtTime(pitch, when + 0.08);
  env(ctx, o, when, 0.002, 0.6 * vel, 0.28).connect(dest); o.start(when); o.stop(when + 0.35);
}
function cajon(ctx: AudioContext, when: number, vel: number, dest: AudioNode, slap: boolean) {
  if (hit(ctx, when, slap ? HIT.cajonHigh : HIT.cajonLow, vel, dest)) return;
  if (slap) { noise(ctx, when, 0.12, 'bandpass', 2500, 0.8, 0.5 * vel, dest, 0.1); tom(ctx, when, vel * 0.3, dest, 260, false); }
  else { tom(ctx, when, vel * 0.9, dest, 85, false); noise(ctx, when, 0.05, 'lowpass', 900, 0, 0.2 * vel, dest, 0.05); }
}

// ---------- Guitarra (grabada) ----------
/** bandGuitarVoicing de la clásica: 5–6 notas desde la raíz grave. */
export function bandGuitarVoicing(chord: string): number[] {
  const notes = getChordNotes(chord);
  const root = notes[0] || 'C';
  const rootIdx = (SHARP_NOTES as readonly string[]).indexOf(root);
  const freqs = [noteToFreq(root, rootIdx >= 4 ? 2 : 3)];
  let last = freqs[0]!;
  [notes[2] || root, root, notes[1] || root, notes[3] || notes[2] || root, root].forEach((n) => {
    let f = noteToFreq(n, 2);
    while (f <= last * 1.06) f *= 2;
    if (f < 700) { freqs.push(f); last = f; }
  });
  return freqs;
}
const GTR_VEL = 0.36; // de la escala de la clásica (≈0,3) a la de la guitarra grabada (≈0,11)
/** Una cuerda: corta la anterior de esa cuerda y suena `ring` s (o se apaga en `mute` s). */
type Gtr = 'steel' | 'nylon' | 'electric';
let gtrNow: Gtr = 'steel';
function pluck(ctx: AudioContext, when: number, freq: number, string: number, vel: number, ring: number, o: { mute?: number; dist?: boolean } = {}) {
  const m = getMix(ctx);
  const strs = lastString[gtrNow];
  const prev = strs[string];
  if (prev && prev.at < when) { try { prev.gain.gain.cancelScheduledValues(when); prev.gain.gain.setTargetAtTime(0, when, 0.012); } catch { /* ya terminada */ } }
  const dur = o.mute ? o.mute : ring;
  if (gtrNow === 'electric') {
    // Eléctrica grabada (Gretsch limpia); en los acordes de quinta del rock, por la saturación.
    const g = sampled(ctx, electricGtr, when, fToMidi(freq), vel * (o.dist ? 0.5 : 0.45), dur, o.dist ? m.vol.electricDist : m.vol.electric, o.mute ? 0.03 : 0.1);
    if (g) strs[string] = { gain: g, at: when };
    return;
  }
  if (gtrNow === 'nylon') {
    // Las muestras de la española suenan unos 9 dB más bajas que la acústica: se compensa (≈ +6,6 dB respecto a antes).
    const g = sampled(ctx, nylonGtr, when, fToMidi(freq), vel * 0.9, dur, m.nylon, o.mute ? 0.03 : 0.1);
    if (g) strs[string] = { gain: g, at: when };
    return;
  }
  const n = guitarNoteAt(ctx, when, freq, string, vel * GTR_VEL, dur, o.dist ? m.gtrDist : m.gtr, o.mute ? 0.03 : 0.08);
  if (!n) return;
  track(n.src);
  strs[string] = { gain: n.gain, at: when };
}
function strum(ctx: AudioContext, when: number, chord: string, dir: string, vel: number, ring: number, o: { mute?: number; spread?: number } = {}) {
  const v = bandGuitarVoicing(chord);
  const first = 6 - v.length; // las cuerdas más agudas que hagan falta
  const idx = v.map((_, i) => first + i);
  const order = dir === 'U' ? idx.slice(-4).reverse() : idx;
  const spread = o.spread || (ring > 0.5 ? 0.014 : 0.007);
  order.forEach((si, i) => pluck(ctx, when + i * spread, v[si - first]!, si, vel * (dir === 'U' ? 0.7 : 1) * (0.85 + Math.random() * 0.15), ring, { mute: o.mute }));
}

// ---------- Bajo (sintetizado, como la clásica) ----------
function bass(ctx: AudioContext, when: number, freq: number, dur: number, vel: number, dest: AudioNode, slap: boolean) {
  if (sampled(ctx, bassGtr, when, fToMidi(freq), (slap ? 0.55 : 0.5) * vel, Math.max(0.15, dur), dest, 0.06)) return;
  const o = track(ctx.createOscillator()); o.type = 'sawtooth'; o.frequency.value = freq;
  const o2 = track(ctx.createOscillator()); o2.type = 'sine'; o2.frequency.value = freq;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 2;
  lp.frequency.setValueAtTime(slap ? 1800 : 900, when); lp.frequency.exponentialRampToValueAtTime(220, when + 0.18);
  o.connect(lp);
  const mx = ctx.createGain(); mx.gain.value = 1; lp.connect(mx); o2.connect(mx);
  env(ctx, mx, when, 0.006, 0.32 * vel, Math.max(0.12, dur), 0.0001).connect(dest);
  o.start(when); o2.start(when); o.stop(when + dur + 0.25); o2.stop(when + dur + 0.25);
}
export function bandBassFreq(sym: string, chord: string, nextChord: string): number {
  const notes = getChordNotes(chord);
  const root = notes[0] || 'C';
  const pcs = SHARP_NOTES as readonly string[];
  const rIdx = pcs.indexOf(root);
  const base = noteToFreq(root, rIdx >= 4 ? 1 : 2);
  if (sym === 'A') {
    const nRoot = getChordNotes(nextChord)[0] || root;
    const diff = ((pcs.indexOf(nRoot) - rIdx) + 12) % 12;
    return base * Math.pow(2, ((diff === 0 ? 12 : diff) - 1) / 12);
  }
  const st: Record<string, number> = { R: 0, '3': notes[1] ? (pcs.indexOf(notes[1]) - rIdx + 12) % 12 : 0, '5': 7, '6': 9, '7': /m/.test(chord) || /7/.test(chord) ? 10 : 11, '8': 12 };
  return base * Math.pow(2, (st[sym] || 0) / 12);
}

// ---------- Teclados ----------
const fToMidi = (f: number) => Math.round(69 + 12 * Math.log2(f / 440));
function organVoice(ctx: AudioContext, when: number, freq: number, dur: number, vel: number, dest: AudioNode) {
  [1, 2, 3].forEach((mul, i) => {
    const o = track(ctx.createOscillator()); o.type = 'sine'; o.frequency.value = freq * mul;
    const p = [0.05, 0.03, 0.015][i]! * vel;
    env(ctx, o, when, 0.01, p, dur, 0.6 * p, 0.08).connect(dest); o.start(when); o.stop(when + dur + 0.15);
  });
}
function keysChord(ctx: AudioContext, when: number, chord: string, dur: number, vel: number, dest: AudioNode, kind: 'pad' | 'organ' | 'rhodes' | 'stab', inst: SpriteSampler = piano) {
  const notes = getChordNotes(chord);
  notes.slice(0, 4).forEach((n, i) => {
    let f = noteToFreq(n, 4);
    if (i > 0 && f < noteToFreq(notes[0]!, 4)) f *= 2;
    // Muestras grabadas; si aún no están, el órgano suave de la clásica para no quedarse en silencio.
    const pv = (kind === 'pad' || kind === 'organ' ? 0.07 : kind === 'stab' ? 0.085 : 0.08) * vel * (inst === ePiano ? 0.9 : 1);
    const g = sampled(ctx, inst, when + (kind === 'pad' ? i * 0.012 : 0), fToMidi(f), pv, kind === 'stab' ? 0.18 : Math.max(0.35, Math.min(1.9, dur)), dest, kind === 'pad' || kind === 'organ' ? 0.4 : 0.15);
    if (!g) organVoice(ctx, when, f, Math.min(1.9, dur), vel * 0.6, dest);
  });
}

// ---------- Secuencia ----------
function chordAt(barIdx: number, stepInBar: number, barSteps: number): string {
  const half = perBar === 2 && stepInBar >= barSteps / 2 ? 1 : 0;
  const i = barIdx * perBar + half;
  return seq[((i % seq.length) + seq.length) % seq.length]!;
}
function seqIndex(barIdx: number, stepInBar: number, barSteps: number): number {
  const half = perBar === 2 && stepInBar >= barSteps / 2 ? 1 : 0;
  const i = barIdx * perBar + half; const n = Math.max(1, seq.length);
  return ((i % n) + n) % n;
}

function scheduleStep(ctx: AudioContext, when: number, stepDur: number) {
  const S = styleOf(); const m = getMix(ctx); const st = cfg.stems;
  const barSteps = S.beats * S.sub;
  const s = step % barSteps;
  const bar = Math.floor(step / barSteps);
  const songBar = bar - 1;
  const section: 'verse' | 'chorus' = Math.floor(songBar / 4) % 2 === 1 ? 'chorus' : 'verse';
  const fillBar = songBar >= 0 && (songBar % 8 === 7 || songBar % 4 === 3) && s >= barSteps - S.sub * (songBar % 8 === 7 ? 2 : 1);
  const chord = chordAt(Math.max(0, songBar), s, barSteps);
  const nextChord = chordAt(Math.max(0, songBar) + (s >= barSteps - S.sub ? 1 : 0), (s + S.sub) % barSteps, barSteps);
  const hum = () => (Math.random() - 0.5) * 0.008;
  const swingOff = S.swing && s % 2 === 1 ? stepDur * S.swing * 2 : 0;
  const t = when + swingOff;
  const accent = s % S.sub === 0 ? (s === 0 ? 1 : 0.85) : 0.62;

  if (bar < 1) { if (s % S.sub === 0 && st.drums) snare(ctx, when, s === 0 ? 0.55 : 0.4, m.drums, true); return; }
  if (s === 0 || (perBar === 2 && s === barSteps / 2)) {
    const tick: BandTick = { idx: seqIndex(Math.max(0, songBar), s, barSteps), chord, section };
    const id = window.setTimeout(() => { if (timer != null) onTick?.(tick); }, Math.max(0, (when - ctx.currentTime) * 1000));
    uiTimers.push(id); if (uiTimers.length > 16) uiTimers.shift();
  }

  // Batería / percusión
  const D = section === 'chorus' && S.chorusDrums ? S.chorusDrums : S.drums;
  const on = (str?: string) => !!(str && str[s % str.length] === 'x');
  const drumsOn = st.drums && !S.percussion;
  const cajonOn = st.cajon;
  const percOn = st.perc;
  if (fillBar && (drumsOn || cajonOn)) {
    const k = s - (barSteps - S.sub * 2);
    if (cajonOn) cajon(ctx, t + hum(), 0.6 + 0.04 * k, m.vol.cajon, k % 2 === 1);
    if (drumsOn) {
      if (s % 2 === 0 || S.sub === 3) tom(ctx, t + hum(), 0.7, m.drums, [220, 180, 150, 120, 100, 90][Math.max(0, Math.floor(k / 2)) % 6]!);
      else snare(ctx, t + hum(), 0.5, m.drums);
      if (s === 0) kick(ctx, t, 0.9, m.drums);
    }
  } else {
    if (drumsOn) {
      if (on(D.k)) kick(ctx, t + hum(), 0.9 * (s === 0 ? 1 : 0.9), m.drums);
      if (on(D.s)) snare(ctx, t + hum(), 0.8 + Math.random() * 0.1, m.drums);
      if (on(D.rim)) snare(ctx, t + hum(), 0.7, m.drums, true);
      if (on(D.h)) hat(ctx, t + hum(), accent, m.drums);
      if (on(D.ho)) hat(ctx, t + hum(), accent, m.drums, true);
      if (on(D.ride)) ride(ctx, t + hum(), accent, m.drums);
      if (on(D.clap) && !percOn) hit(ctx, t, HIT.clap, 0.7, m.drums) || noise(ctx, t, 0.15, 'bandpass', 1500, 0.7, 0.4, m.drums, 0.12);
    }
    // Cajón: su patrón en la rumba; en los demás estilos sigue al bombo y la caja (versión acústica).
    if (cajonOn) {
      if (S.percussion === 'cajon') {
        if (on(D.cajB)) cajon(ctx, t + hum(), 0.95, m.vol.cajon, false);
        if (on(D.cajS)) cajon(ctx, t + hum(), 0.85, m.vol.cajon, true);
      } else {
        if (on(D.k)) cajon(ctx, t + hum(), 0.9, m.vol.cajon, false);
        if (on(D.s) || on(D.rim)) cajon(ctx, t + hum(), 0.8, m.vol.cajon, true);
      }
    }
    // Percusión menor: shaker, güiro y palmas del estilo; si no tiene, pandereta en los tiempos 2 y 4.
    if (percOn) {
      let any = false;
      if (D.shaker) { any = true; if (on(D.shaker)) hit(ctx, t + hum(), HIT.shaker, 0.5 * accent, m.perc, 0.2) || noise(ctx, t + hum(), 0.06, 'highpass', 6000, 0, 0.07 * accent, m.perc, 0.05); }
      if (D.guiro) { any = true; if (on(D.guiro)) hit(ctx, t + hum(), HIT.guiro, 0.6 * accent, m.perc, stepDur * 1.5) || noise(ctx, t + hum(), stepDur * 0.9, 'bandpass', 3200, 2, 0.12 * accent, m.perc, stepDur * 0.8); }
      if (on(D.clap)) hit(ctx, t + hum(), HIT.clap, 0.8, m.perc) || noise(ctx, t + hum(), 0.12, 'bandpass', 1400, 0.8, 0.35, m.perc, 0.1);
      if (cfg.style === 'bossa') { any = true; if ('x--x--x---x-x---'[s % 16] === 'x') hit(ctx, t, HIT.claves, 0.55, m.perc, 0.3); }
      if (cfg.style === 'funk' && section === 'chorus' && s % S.sub === 0) hit(ctx, t, HIT.cowbell, 0.4, m.perc, 0.3);
      if (cfg.style === 'cumbia' && s % S.sub === 0) hit(ctx, t, HIT.cowbell, 0.3, m.perc, 0.3);
      if (!any && (on(D.s) || on(D.rim))) hit(ctx, t + hum(), HIT.tamb, 0.6, m.perc, 0.5);
    }
    // Congas y bongós: tumbao (talón, punta, golpe seco y abiertos) y martillo de bongó en el estribillo.
    if (st.congas) {
      const c = TUMBAO[Math.floor((s / barSteps) * 16) % 16];
      if (s % Math.max(1, barSteps / 16) === 0 || barSteps < 16) {
        if (c === 'h') hit(ctx, t + hum(), HIT.congaMute, 0.35, m.vol.congas);
        else if (c === 's') hit(ctx, t + hum(), HIT.congaMute, 0.9, m.vol.congas);
        else if (c === 'o') hit(ctx, t + hum(), HIT.conga, 0.8, m.vol.congas);
        else if (c === 'O') hit(ctx, t + hum(), HIT.tumba, 0.85, m.vol.congas);
      }
      if (section === 'chorus' && s % (S.sub / 2 || 1) === 0 && S.sub % 2 === 0) hit(ctx, t + hum(), (s / (S.sub / 2)) % 2 ? HIT.bongoLo : HIT.bongoHi, 0.35 * accent, m.vol.congas);
    }
    if (st.drums && S.percussion && on(D.k)) kick(ctx, t, 0.6, m.drums);
    if (st.drums && S.percussion && on(D.s)) snare(ctx, t, 0.6, m.drums);
  }
  if (s === 0 && songBar % 4 === 0 && songBar > 0 && st.drums) crash(ctx, t, section === 'chorus' ? 0.9 : 0.6, m.drums);

  // Bajo
  if (st.bass) {
    const sym = S.bass[s % S.bass.length];
    if (sym && sym !== '-') {
      let len = 1;
      while (len < S.bass.length && S.bass[(s + len) % S.bass.length] === '-' && s + len < barSteps) len++;
      bass(ctx, t + hum(), bandBassFreq(sym, chord, nextChord), Math.min(1.2, stepDur * len * 0.92), s === 0 ? 1 : 0.85, m.bass, cfg.style === 'funk');
    }
  }

  // Guitarras: acústica y española con el mismo patrón del estilo.
  const gtrPart = () => {
    // El patrón de la guitarra es el del ritmo de Aprende › Ritmos (con su variación y sus acentos), si lo hay.
    // gtrVar −1 = «Mezclar»: cada compás, la siguiente variación del ritmo.
    const nVar = bandRhythmVariations(cfg.style).length || 1;
    const R = bandRhythmPattern(cfg.style, cfg.gtrVar === -1 ? Math.max(0, songBar) % nVar : cfg.gtrVar ?? 0);
    const G = R ? { mode: R.mode, pat: R.pat } : S.gtr;
    const raw = G.pat[s % G.pat.length];
    const v = (section === 'chorus' ? 0.32 : 0.26) * (R ? (R.acc.has(s % G.pat.length) ? 1.25 : 0.85) : (s % S.sub === 0 ? 1 : 0.85));
    if (raw === 'R' || raw === 'A') {
      // Rasgueo (≋): cuatro barridos seguidos en crescendo. Abanico (⟲): dedos ↓, pulgar ↓, pulgar ↑.
      const strokes = raw === 'R' ? ['D', 'D', 'D', 'D'] : ['D', 'D', 'U'];
      const gap = stepDur / (strokes.length + 0.5);
      strokes.forEach((d, i) => strum(ctx, t + i * gap, chord, d, v * (0.7 + 0.1 * i), 0.9, { spread: 0.004 }));
      return;
    }
    const ch = raw === 'a' || raw === 'p' ? 'D' : raw === 'u' ? 'U' : raw;
    if (ch && ch !== '-') {
      const voic = bandGuitarVoicing(chord);
      const first = 6 - voic.length;
      if (G.mode === 'arp') {
        const notes = getChordNotes(chord);
        const map: Record<string, number> = { R: 0, '3': 1, '5': 2, '8': 0 };
        let f = ch === 'R' ? voic[0]! : noteToFreq(notes[map[ch] ?? 0] || notes[0]!, 3);
        if (ch === '8') f = voic[0]! * 2;
        while (f < voic[0]!) f *= 2;
        // La cuerda de esa nota en la forma: la más cercana en altura.
        let si = 0; voic.forEach((x, i) => { if (Math.abs(Math.log2(x / f)) < Math.abs(Math.log2(voic[si]! / f))) si = i; });
        pluck(ctx, t + hum(), f, Math.min(5, first + si + (ch === '8' ? 2 : 0)), v * 1.1, 1.8);
      } else if (G.mode === 'power') {
        [voic[0]!, voic[0]! * 1.4983, voic[0]! * 2].forEach((f, i) => pluck(ctx, t + i * 0.004, f, Math.min(5, first + i), v * 0.9, 0.5, { mute: section === 'chorus' ? 0 : 0.16, dist: true }));
      } else if (G.mode === 'skank') {
        if (ch === 'X' && cfg.style === 'cumbia') noise(ctx, t, 0.04, 'bandpass', 1900, 1, 0.2, (gtrNow === 'nylon' ? m.vol.nylon : gtrNow === 'electric' ? m.vol.electric : m.vol.guitar), 0.04);
        voic.slice(-3).forEach((f, i) => pluck(ctx, t + i * 0.004, f, 3 + i, v, 0.5, { mute: 0.11 }));
      } else if (G.mode === 'funk') {
        if (ch === 'X') strum(ctx, t, chord, 'D', v * 0.5, 0.3, { mute: 0.03, spread: 0.003 });
        else strum(ctx, t + hum(), chord, ch, v, 0.4, { mute: 0.09, spread: 0.005 });
      } else if (G.mode === 'boogie') {
        const beat = Math.floor(s / S.sub);
        const top = voic[0]! * Math.pow(2, (beat % 2 === 1 ? 9 : 7) / 12);
        if (s % S.sub === 0 || s % S.sub === 2) [voic[0]!, top].forEach((f, i) => pluck(ctx, t, f, first + i, v * 0.8, 0.4, { mute: 0.14 }));
      } else if (G.mode === 'bossa') {
        if (ch === 'P') pluck(ctx, t, voic[0]!, first, v, 0.9);
        else voic.slice(-4).forEach((f, i) => pluck(ctx, t + i * 0.002, f, 2 + i, v * 0.7, 0.6, { mute: 0.3 }));
      } else {
        if (ch === 'P') pluck(ctx, t, voic[0]!, first, v * 1.1, 0.8);
        else if (ch === 'X') { strum(ctx, t, chord, 'D', v * 0.45, 0.2, { mute: 0.035, spread: 0.004 }); noise(ctx, t, 0.05, 'bandpass', 1800, 1, 0.18, (gtrNow === 'nylon' ? m.vol.nylon : gtrNow === 'electric' ? m.vol.electric : m.vol.guitar), 0.05); }
        else strum(ctx, t + hum(), chord, ch, v, cfg.style === 'rumba' ? 0.9 : 1.6);
      }
    }
  };
  if (st.guitar) { gtrNow = 'steel'; gtrPart(); }
  if (st.nylon) { gtrNow = 'nylon'; gtrPart(); }
  if (st.electric) { gtrNow = 'electric'; gtrPart(); }

  // Teclados (más presentes en el estribillo): piano y piano eléctrico tocan la parte de teclado del estilo.
  const barDur = stepDur * barSteps;
  const keyInsts: SpriteSampler[] = [];
  if (st.piano) keyInsts.push(piano);
  if (st.epiano) keyInsts.push(ePiano);
  for (const inst of keyInsts) {
    let K = S.keys.mode;
    if (K === 'none') K = 'pad';
    if (K === 'organ' && inst === piano) K = 'pad';
    if (K === 'pad' && s === 0) keysChord(ctx, t, chord, barDur * (perBar === 2 ? 0.5 : 1), section === 'chorus' ? 1 : 0.7, inst === piano ? m.vol.piano : m.vol.epiano, 'pad', inst);
    else if (K === 'pad' && perBar === 2 && s === barSteps / 2) keysChord(ctx, t, chord, barDur * 0.5, section === 'chorus' ? 1 : 0.7, inst === piano ? m.vol.piano : m.vol.epiano, 'pad', inst);
    else if (K === 'organ' && (section === 'chorus' ? s === 0 : s === 0 && songBar % 2 === 0)) keysChord(ctx, t, chord, barDur * (section === 'chorus' ? 0.95 : 1.9), 0.8, inst === piano ? m.vol.piano : m.vol.epiano, 'organ', inst);
    else if (K === 'rhodes' && (s === 0 || s === 6 || (s === 10 && section === 'chorus'))) keysChord(ctx, t + hum(), chord, stepDur * 3, 0.9, inst === piano ? m.vol.piano : m.vol.epiano, 'rhodes', inst);
    else if (K === 'stab' && section === 'chorus' && (s === 6 || s === 14)) keysChord(ctx, t, chord, 0.15, 0.9, inst === piano ? m.vol.piano : m.vol.epiano, 'stab', inst);
    else if (K === 'bubble' && (s % 8 === 6 || s % 8 === 7)) keysChord(ctx, t, chord, stepDur * 0.7, 0.6, inst === piano ? m.vol.piano : m.vol.epiano, 'stab', inst);
  }
  const notes = getChordNotes(chord);
  const near = (n: string, oct: number) => fToMidi(noteToFreq(n, oct));
  // Vibráfono: notas del acorde en los tiempos fuertes, suaves.
  if (st.vibes && (s === 0 || (S.beats === 4 && s === barSteps / 2))) {
    [notes[1] || notes[0]!, notes[2] || notes[0]!, notes[0]!].forEach((n, i) => sampled(ctx, vibes, t + i * stepDur, near(n, i === 2 ? 5 : 4), 0.12, 1.2, m.vol.vibes, 0.5));
  }
  // Armónica: el acorde mantenido en el estribillo; tercera y raíz largas cada dos compases en la estrofa.
  if (st.harmonica && s === 0) {
    const dur = Math.min(1.8, barDur * 0.9);
    if (section === 'chorus') notes.slice(0, 3).forEach((n) => sampled(ctx, harmonica, t, near(n, 4) < 60 ? near(n, 5) : near(n, 4), 0.09, dur, m.vol.harmonica, 0.2));
    else if (songBar % 2 === 0) [notes[0]!, notes[1] || notes[0]!].forEach((n) => sampled(ctx, harmonica, t, near(n, 4) < 60 ? near(n, 5) : near(n, 4), 0.08, Math.min(1.8, barDur * 1.8), m.vol.harmonica, 0.3));
  }
  // Saxo: nota larga (la tercera) cada dos compases en la estrofa; respuestas cortas en el estribillo.
  if (st.sax) {
    const third = notes[1] || notes[0]!;
    if (section === 'verse' && s === 0 && songBar % 2 === 0) sampled(ctx, tenorSax, t, near(third, 3) < 52 ? near(third, 4) : near(third, 3), 0.16, Math.min(1.8, barDur * 1.8), m.vol.sax, 0.25);
    if (section === 'chorus' && S.beats === 4 && (s === 6 || s === 10)) sampled(ctx, tenorSax, t + hum(), near(s === 6 ? notes[2] || notes[0]! : notes[0]!, 4), 0.17, stepDur * 1.6, m.vol.sax, 0.08);
  }
}

const TUMBAO = 'h-h-s-h-h-h-o-O-';

function tick() {
  const ctx = ensureAudio();
  if (!ctx || timer == null) return;
  const S = styleOf();
  const stepDur = 60 / tempo() / S.sub;
  while (nextTime < ctx.currentTime + 0.14) {
    if (nextTime < ctx.currentTime - 0.05) nextTime = ctx.currentTime + 0.02; // tras una pausa del navegador
    scheduleStep(ctx, nextTime, stepDur);
    nextTime += stepDur; step++;
    // Cambio de estilo a mitad: se aplica al empezar el compás siguiente.
    const st2 = styleOf(); const bs = st2.beats * st2.sub;
    if (step % bs !== 0 && st2 !== S) step = Math.ceil(step / bs) * bs;
  }
}

/** Secuencia de acordes de la canción (bandBuildChordSeq): sin repetir seguidos ni cerrar con el primero; con
 *  más de 24 acordes, dos por compás. */
export function bandSequence(chords: string[]): { seq: string[]; perBar: 1 | 2; firstIndex: number[] } {
  const out: string[] = [], idx: number[] = [];
  chords.forEach((c, i) => { if (out[out.length - 1] !== c) { out.push(c); idx.push(i); } });
  if (out.length > 1 && out[0] === out[out.length - 1]) { out.pop(); idx.pop(); }
  if (!out.length) return { seq: ['C', 'G', 'Am', 'F'], perBar: 1, firstIndex: [] };
  return { seq: out, perBar: out.length > 24 ? 2 : 1, firstIndex: idx };
}

export const isBandPlaying = () => timer != null;
/** Empieza a descargar los instrumentos al abrir la Banda. */
export function prefetchBand(): void { SAMPLERS.forEach((x) => x.prefetch()); }
/** Cambia estilo, tempo, velocidad o instrumentos (también mientras suena). */
export function setBandConfig(c: Partial<BandConfig>): void { cfg = { ...cfg, ...c, stems: { ...cfg.stems, ...(c.stems ?? {}) } }; applyVols(); }

export function startBand(chords: string[], c: BandConfig, cb: (t: BandTick | null) => void): void {
  stopBand();
  const ctx = ensureAudio();
  if (!ctx) return;
  cfg = { ...c, stems: { ...c.stems } };
  const b = bandSequence(chords); seq = b.seq; perBar = b.perBar;
  onTick = cb;
  getMix(ctx);
  // Muestras de guitarra y piano: se piden ya; mientras llegan suena la síntesis (la cuenta atrás da tiempo).
  void guitarReady(ctx); SAMPLERS.forEach((x) => void x.ready(ctx, 15000));
  step = 0; nextTime = ctx.currentTime + 0.08;
  timer = window.setInterval(tick, 25);
  tick();
}

export function stopBand(): void {
  if (timer != null) clearInterval(timer);
  timer = null;
  uiTimers.forEach((id) => clearTimeout(id)); uiTimers = [];
  if (mix) {
    const c = mix.ctx, now = c.currentTime;
    try { const g = mix.master.gain; g.cancelScheduledValues(now); g.setTargetAtTime(0.0001, now, 0.04); } catch { /* sin audio */ }
    for (const n of live) { try { n.stop(now + 0.15); } catch { /* ya parada */ } }
    live.clear();
    mix = null;
  }
  lastString.steel.fill(null); lastString.nylon.fill(null);
  const cb = onTick; onTick = null; cb?.(null);
}
