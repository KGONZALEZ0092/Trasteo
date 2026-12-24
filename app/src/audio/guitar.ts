// Guitarra para «Ritmos», «Cómo tocarla» y los arpegios de la canción.
// · Con muestras reales: «Meta Steel Guitar» (Meta Open Sound, CC0 1.0), 60 notas grabadas cuerda a cuerda
//   (trastes 0, 3, 6, 9 y 12 de cada cuerda, intensidad media y fuerte) en public/audio/guitar-steel.mp3.
//   Se descarga una sola vez (≈ 770 KB) la primera vez que se escucha algo y se afina cada nota con la
//   velocidad de reproducción (como mucho ±1,5 semitonos).
// · Sin muestras (sin conexión o mientras cargan): cuerda pulsada sintetizada con caja de resonancia,
//   ruido de púa y sala.
// En los dos casos: cada nota suena en la cuerda en la que la tocaría un guitarrista, sigue sonando hasta que
// esa cuerda se vuelve a tocar (o un ✕ la apaga) y el rasgueo se humaniza un poco.
import { ensureAudio, karplusStrongBuffer, noiseBuffer, playGameDrum, studioInput } from './synth';
import type { RhythmEvent } from '../features/learn/rhythms';
import { drumKit, electricGtr, nylonGtr, ukulele, type SpriteSampler } from './sampler';

export const OPEN_STRINGS = [40, 45, 50, 55, 59, 64]; // Mi grave … Mi agudo (MIDI)

export interface GuitarNote { freq: number; duration: number; delay: number; velocity: number; string?: number; staccato?: boolean }
export interface SampleInfo { string: number; midi: number; layer: 'mid' | 'hard'; at: number; peak: number }
export interface SampleManifest { rate: number; slot: number; lead: number; pre: number; samples: SampleInfo[] }

export const freqToMidi = (f: number) => 69 + 12 * Math.log2(f / 440);

/** Cuerda en la que suena la nota: la más aguda que la alcanza sin subir mucho por el mástil (posición abierta). */
export function guitarStringFor(midi: number): number {
  const m = Math.round(midi);
  for (let s = OPEN_STRINGS.length - 1; s >= 0; s--) if (OPEN_STRINGS[s]! <= m) return s;
  return 0;
}

export const HARD_VELOCITY = 0.11;
/** Muestra más cercana de esa cuerda e intensidad, y cuánto hay que afinarla (factor de velocidad). */
export function pickSample(man: SampleManifest, string: number, midi: number, velocity: number): { sample: SampleInfo; rate: number } | null {
  const layer = velocity >= HARD_VELOCITY ? 'hard' : 'mid';
  let best: SampleInfo | null = null;
  for (const s of man.samples) {
    if (s.string !== string || s.layer !== layer) continue;
    if (!best || Math.abs(s.midi - midi) < Math.abs(best.midi - midi)) best = s;
  }
  return best ? { sample: best, rate: Math.pow(2, (midi - best.midi) / 12) } : null;
}

/** cut: cómo deja de sonar (constante de tiempo en s): dedos al cambiar de acorde, palma en el ✕, cuerda repetida. */
export interface GuitarVoice { t: number; string: number; midi: number; freq: number; velocity: number; end: number; cut?: number; dead?: boolean }
export interface GuitarPlan { voices: GuitarVoice[]; mutes: number[]; drums: Extract<RhythmEvent, { kind: 'drum' }>[] }

type AnyEvent = RhythmEvent | ({ kind?: undefined } & GuitarNote);
const STRUM_GAP = 0.03;

/** Cuerdas de un rasgueo: las notas seguidas (≤ 30 ms) en la misma dirección son un rasgueo; si tiene 3 notas o
 *  más, ocupan cuerdas seguidas en orden de altura (así suenan bien también los acordes con cejilla). */
export function strumStrings(notes: { freq: number; delay: number; string?: number }[]): number[] {
  const out = notes.map((n) => n.string ?? guitarStringFor(freqToMidi(n.freq)));
  let i = 0;
  while (i < notes.length) {
    let j = i + 1, dir = 0;
    while (j < notes.length && notes[j]!.delay - notes[j - 1]!.delay <= STRUM_GAP) {
      const d = Math.sign(notes[j]!.freq - notes[j - 1]!.freq);
      if (dir && d && d !== dir) break;
      if (d) dir = d;
      j++;
    }
    const group = notes.slice(i, j);
    if (group.length >= 3 && group.length <= OPEN_STRINGS.length && group.every((n) => n.string === undefined)) {
      const byPitch = group.map((n, k) => ({ m: Math.round(freqToMidi(n.freq)), k })).sort((a, b) => a.m - b.m);
      // Bloque de cuerdas seguidas en el que el acorde se toca con la mano más cómoda (menos separación entre
      // trastes y lo más cerca posible de la cejuela).
      let bestStart = OPEN_STRINGS.length - group.length, bestCost = Infinity;
      for (let s0 = 0; s0 + group.length <= OPEN_STRINGS.length; s0++) {
        const frets = byPitch.map((x, rank) => x.m - OPEN_STRINGS[s0 + rank]!);
        if (frets.some((f) => f < 0 || f > 15)) continue;
        const pressed = frets.filter((f) => f > 0);
        const span = pressed.length ? Math.max(...pressed) - Math.min(...pressed) : 0;
        const cost = span * 4 + frets.reduce((a, f) => a + f, 0) / frets.length;
        if (cost < bestCost) { bestCost = cost; bestStart = s0; }
      }
      byPitch.forEach((x, rank) => { out[i + x.k] = bestStart + rank; });
    }
    i = j;
  }
  // Notas a la vez (intervalos, acordes de dos notas) que caerían en la misma cuerda: la más grave baja a la
  // cuerda siguiente que la alcanza, para que no se corten entre sí.
  for (let a = 0; a < notes.length;) {
    let b = a + 1;
    while (b < notes.length && notes[b]!.delay - notes[a]!.delay <= STRUM_GAP) b++;
    if (b - a > 1) {
      const idx = Array.from({ length: b - a }, (_, k) => a + k).sort((x, y) => notes[y]!.freq - notes[x]!.freq);
      const used = new Set<number>();
      for (const k of idx) {
        let st = out[k]!;
        if (used.has(st) && notes[k]!.string === undefined) {
          const m = Math.round(freqToMidi(notes[k]!.freq));
          for (let c = st - 1; c >= 0; c--) if (!used.has(c) && OPEN_STRINGS[c]! <= m) { st = c; break; }
          out[k] = st;
        }
        used.add(st);
      }
    }
    a = b;
  }
  return out;
}

/** Reparte notas y golpes en el tiempo: cuerda de cada nota, cuándo deja de sonar y dónde un ✕ apaga las cuerdas. */
export function planGuitar(events: AnyEvent[], opts: { ring?: number; humanize?: () => number } = {}): GuitarPlan {
  const ring = opts.ring ?? 1.5;
  const hum = opts.humanize ?? (() => 0);
  const sorted = [...events].sort((a, b) => a.delay - b.delay);
  const notes = sorted.filter((e): e is Exclude<AnyEvent, { kind: 'drum' }> => e.kind !== 'drum');
  const strings = strumStrings(notes);
  const stringOf = new Map(notes.map((n, k) => [n, strings[k]!]));
  const voices: GuitarVoice[] = [], mutes: number[] = [], drums: GuitarPlan['drums'] = [];
  const last: (GuitarVoice | null)[] = OPEN_STRINGS.map(() => null);
  // Rasgueos: notas que empiezan casi a la vez. Si el rasgueo trae otro acorde (otras notas), la mano izquierda
  // suelta el anterior justo antes: las cuerdas que no se vuelven a tocar se apagan, como en una guitarra.
  let strumAt = -1; let strumPcs = new Set<number>(); let prevPcs = new Set<number>();
  const strumOf = (i: number) => { const t0 = notes[i]!.delay; const pcs = new Set<number>(); for (let j = i; j < notes.length && notes[j]!.delay - t0 < 0.06; j++) pcs.add(Math.round(freqToMidi(notes[j]!.freq)) % 12); return pcs; };
  const silence = (at: number, cut: number) => last.forEach((v, s) => { if (v && v.end > at) { v.end = Math.max(v.t, at); v.cut = cut; last[s] = null; } });
  for (const e of sorted) {
    if (e.kind === 'drum') {
      drums.push(e);
      if (e.drum === 'chuck') {
        mutes.push(e.delay);
        // ✕: la palma apaga las cuerdas y la púa raspa las cuerdas muertas (notas muy cortas y suaves).
        const ringing = last.map((v, s) => (v && v.end > e.delay ? { v, s } : null)).filter((x): x is { v: GuitarVoice; s: number } => !!x);
        silence(e.delay, 0.008);
        ringing.forEach(({ v, s }, k) => voices.push({ t: e.delay + 0.004 + k * 0.004, string: s, midi: v.midi, freq: v.freq, velocity: v.velocity * 0.35 * (e.velocity || 1), end: e.delay + 0.03 + k * 0.004, cut: 0.006, dead: true }));
        prevPcs = new Set(); strumAt = -1;
      }
      continue;
    }
    const i = notes.indexOf(e);
    if (strumAt < 0 || e.delay - strumAt >= 0.06) {
      strumAt = e.delay; strumPcs = strumOf(i);
      const changed = prevPcs.size > 0 && [...strumPcs].some((pc) => !prevPcs.has(pc));
      if (changed) silence(e.delay - 0.012, 0.03);
      prevPcs = strumPcs;
    }
    const midi = freqToMidi(e.freq);
    const string = stringOf.get(e)!;
    const t = Math.max(0, e.delay + hum() * 0.002);
    const prev = last[string];
    if (prev && prev.end > t) { prev.end = Math.max(prev.t + 0.01, t); prev.cut = 0.015; }
    // staccato (funk, skank): la mano izquierda apaga la cuerda justo al acabar la nota; si no, la cuerda sigue sonando.
    const stac = 'staccato' in e && !!e.staccato;
    const v: GuitarVoice = { t, string, midi, freq: e.freq, velocity: e.velocity * (1 + hum() * 0.08), end: t + (stac ? e.duration : Math.max(ring, e.duration)) };
    if (stac) v.cut = 0.012;
    voices.push(v); last[string] = v;
  }
  return { voices, mutes, drums };
}

// ---------- Guitarra elegida (acústica, clásica o eléctrica) ----------
/** flamenco: la guitarra española con ataque más brillante y seco, menos sustain y golpe en la tapa en los ✕
 *  (aproximación: no hay guitarra flamenca grabada con licencia CC0). */
export type GuitarTone = 'steel' | 'nylon' | 'electric' | 'ukulele' | 'flamenco';
let tone: GuitarTone = 'steel';
const TONE_SAMPLER: Partial<Record<GuitarTone, SpriteSampler>> = { nylon: nylonGtr, electric: electricGtr, ukulele, flamenco: nylonGtr };
const GOLPE = 26; // drums.mp3: golpe en la tapa
/** Guitarra con la que suenan Ritmos (y lo que use playStrumEvents) a partir de ahora. */
export function setGuitarTone(t: GuitarTone): void { tone = t; TONE_SAMPLER[t]?.prefetch(); if (t === 'flamenco') drumKit.prefetch(); }
export const getGuitarTone = () => tone;

// ---------- Muestras ----------
const SAMPLE_URL = `${import.meta.env.BASE_URL}audio/guitar-steel`;
let manifest: SampleManifest | null = null;
let fetching: Promise<{ man: SampleManifest; data: ArrayBuffer } | null> | null = null;
let decoded: { ctx: BaseAudioContext; buffer: AudioBuffer; shift: number; peaks: Record<string, number> } | null = null;
let decoding: Promise<boolean> | null = null;

/** Descarga las muestras (sin decodificar). Se puede llamar al abrir la pantalla para ganar tiempo. */
export function prefetchGuitar(): void {
  if (fetching) return;
  fetching = (async () => {
    try {
      const [m, d] = await Promise.all([fetch(`${SAMPLE_URL}.json`), fetch(`${SAMPLE_URL}.mp3`)]);
      if (!m.ok || !d.ok) return null;
      const man = (await m.json()) as SampleManifest;
      manifest = man;
      return { man, data: await d.arrayBuffer() };
    } catch { return null; }
  })();
  fetching.then((r) => { if (!r) fetching = null; }); // sin conexión: se reintenta la próxima vez
}

/** Prepara las muestras para este contexto de audio. Devuelve false si no hay (y se usará la síntesis). */
export function guitarReady(c: BaseAudioContext, timeoutMs = 4000): Promise<boolean> {
  if (decoded && decoded.ctx === c) return Promise.resolve(true);
  // Audio nuevo (p. ej. al volver a la app en iPhone): el AudioBuffer no depende del contexto, se reutiliza al instante.
  if (decoded && decoded.buffer.sampleRate === c.sampleRate) { decoded = { ...decoded, ctx: c }; return Promise.resolve(true); }
  prefetchGuitar();
  if (!decoding) decoding = (async () => {
    const got = await fetching;
    if (!got) return false;
    try {
      const buffer = await c.decodeAudioData(got.data.slice(0));
      // El MP3 añade un pequeño silencio al principio: se mide con el ataque de la primera nota.
      const x = buffer.getChannelData(0); const first = Math.round(got.man.lead * buffer.sampleRate);
      let pk = 0; for (let i = first; i < first + buffer.sampleRate * 0.2 && i < x.length; i++) pk = Math.max(pk, Math.abs(x[i]!));
      let on = 0; while (on < x.length && Math.abs(x[on]!) < pk * 0.05) on++;
      const shift = Math.min(0.08, Math.max(0, on / buffer.sampleRate - got.man.lead - got.man.pre));
      const peaks: Record<string, number> = {};
      for (const layer of ['mid', 'hard']) { const l = got.man.samples.filter((s) => s.layer === layer); peaks[layer] = l.reduce((a, s) => a + s.peak, 0) / l.length; }
      decoded = { ctx: c, buffer, shift, peaks };
      return true;
    } catch { return false; } finally { decoding = null; }
  })();
  return Promise.race([decoding, new Promise<boolean>((r) => setTimeout(() => r(false), timeoutMs))]);
}

/** ¿Suenan las muestras grabadas? (para la interfaz y las pruebas) */
export const guitarUsesSamples = () => !!decoded;

// ---------- Mezcla ----------
const GUITAR_GAIN = 0.9; // misma referencia que la cuerda pulsada (PLUCK_GAIN)
let session: { ctx: BaseAudioContext; out: GainNode; nodes: AudioScheduledSourceNode[] } | null = null;
const rooms = new WeakMap<BaseAudioContext, { body: AudioNode; dry: GainNode }>();

function roomChain(c: BaseAudioContext, dest: AudioNode) {
  // Caja de resonancia (para la síntesis) + una sala pequeña para las dos.
  const dry = c.createGain(); dry.gain.value = 1;
  const wet = c.createGain(); wet.gain.value = 0.16;
  const conv = c.createConvolver();
  const len = Math.floor(c.sampleRate * 0.9); const ir = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let seed = 1234 + ch; for (let i = 0; i < len; i++) { seed = (seed * 16807) % 2147483647; d[i] = ((seed / 2147483647) * 2 - 1) * Math.pow(1 - i / len, 3) * 0.35; } }
  conv.buffer = ir;
  dry.connect(dest); dry.connect(conv); conv.connect(wet); wet.connect(dest);
  const lo = c.createBiquadFilter(); lo.type = 'peaking'; lo.frequency.value = 110; lo.Q.value = 1.1; lo.gain.value = 4;
  const mid = c.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 220; mid.Q.value = 1.4; mid.gain.value = 2.5;
  const hi = c.createBiquadFilter(); hi.type = 'highshelf'; hi.frequency.value = 4500; hi.gain.value = -5;
  lo.connect(mid); mid.connect(hi); hi.connect(dry);
  return { body: lo, dry };
}

function newSession(c: BaseAudioContext, dest?: AudioNode) {
  stopGuitar();
  const out = c.createGain(); out.gain.value = 1;
  out.connect(dest ?? studioInput(c as AudioContext));
  session = { ctx: c, out, nodes: [] };
  const room = roomChain(c, out);
  rooms.set(c, room);
  return { out, room, nodes: session.nodes };
}

// Cada petición de sonido lleva un número; al pararse o pedir otro, las que esperaban las muestras se descartan.
let playSeq = 0;

/** Para lo que esté sonando (también lo que estaba programado) con un final suave. */
export function stopGuitar(): void {
  playSeq++;
  if (!session) return;
  const { ctx: c, out, nodes } = session; session = null;
  const now = c.currentTime;
  out.gain.cancelScheduledValues(now); out.gain.setValueAtTime(out.gain.value, now); out.gain.setTargetAtTime(0, now, 0.03);
  // Además del final suave, cada nota y golpe se para de verdad (también los que aún no habían empezado): en
  // Safari para iPhone el fundido solo no siempre basta y el ritmo anterior se oía debajo del nuevo.
  const end = now + 0.15;
  for (const n of nodes) { try { n.stop(end); } catch { /* ya parado */ } }
  setTimeout(() => { try { out.disconnect(); } catch { /* ya desconectado */ } }, 400);
}

// Registro opcional para las pruebas de navegador (solo si la prueba crea window.__trasteoGuitar).
type LogEntry = { f: number; t: number; end: number; at: number; string: number; mode: 'muestra' | 'sintesis'; sampleMidi?: number; rate?: number; offset?: number };
const testLog = (e: LogEntry) => { const w = window as unknown as { __trasteoGuitar?: LogEntry[] }; if (Array.isArray(w.__trasteoGuitar)) w.__trasteoGuitar.push(e); };

function renderVoice(c: BaseAudioContext, v: GuitarVoice, t0: number, room: { body: AudioNode; dry: GainNode }, nodes: AudioScheduledSourceNode[], alt?: SpriteSampler, altDest?: AudioNode) {
  const start = t0 + v.t, end = t0 + v.end;
  const log: LogEntry = { f: v.freq, t: v.t, end: v.end, at: start, string: v.string, mode: 'sintesis' };
  const cut = v.cut ?? 0.025;
  if (alt) {
    // Guitarra clásica o eléctrica grabada: misma nota, mismo final.
    let midi = Math.round(v.midi);
    if (alt === ukulele) {
      // Ukelele: 4 cuerdas. Las dos graves de la guitarra no existen; el resto sube a su registro (Do4–La5).
      if (v.string < 2) return;
      while (midi < 60) midi += 12;
    }
    const g = c.createGain(); g.connect(altDest ?? room.dry);
    const src = alt.note(c, start, midi, v.velocity * GUITAR_GAIN * (alt === ukulele ? 1.3 : 1.15), Math.max(0.02, end - start), g, cut * 3);
    if (src) { nodes.push(src); testLog({ ...log, mode: 'muestra' }); }
    return;
  }
  const g = c.createGain();
  const src = c.createBufferSource();
  let level: number;
  if (decoded && decoded.ctx === c && manifest) {
    const pick = pickSample(manifest, v.string, v.midi, v.velocity);
    if (!pick) return;
    src.buffer = decoded.buffer;
    src.playbackRate.value = pick.rate;
    level = (v.velocity * GUITAR_GAIN) / decoded.peaks[pick.sample.layer]!;
    g.gain.setValueAtTime(level, start);
    const off = manifest.lead + pick.sample.at + decoded.shift;
    // Duración en tiempo de la muestra, con margen para no llegar nunca a la ranura siguiente.
    const len = Math.min(manifest.slot - 0.2, (end - start + 0.2) * pick.rate);
    src.connect(g); g.connect(room.dry);
    src.start(start, off, len);
    nodes.push(src);
    Object.assign(log, { mode: 'muestra', sampleMidi: pick.sample.midi, rate: pick.rate, offset: off });
  } else {
    // Síntesis: cuerda pulsada (más brillante si es fuerte) + ruido de púa, por la caja de resonancia.
    src.buffer = karplusStrongBuffer(c, Math.max(32, Math.min(4200, v.freq)));
    level = v.velocity * GUITAR_GAIN;
    g.gain.setValueAtTime(level, start);
    src.connect(g); g.connect(room.body);
    src.start(start);
    nodes.push(src);
    const n = c.createBufferSource(); n.buffer = noiseBuffer(c);
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2500;
    const ng = c.createGain(); ng.gain.setValueAtTime(v.velocity * 0.5, start); ng.gain.exponentialRampToValueAtTime(0.0001, start + 0.012);
    n.connect(hp); hp.connect(ng); ng.connect(room.dry); n.start(start); n.stop(start + 0.02); nodes.push(n);
  }
  // Suena hasta que se vuelve a tocar la cuerda o se apaga; luego cae rápido como al apoyar los dedos.
  g.gain.setValueAtTime(level, end);
  g.gain.setTargetAtTime(0, end, cut);
  src.stop(end + Math.max(0.2, cut * 8));
  testLog(log);
}

function renderPlan(plan: GuitarPlan, dest?: AudioNode, c0?: BaseAudioContext, useTone: GuitarTone = 'steel') {
  const c = c0 ?? ensureAudio();
  if (!c) return;
  const { out, room, nodes } = newSession(c, dest);
  const t0 = c.currentTime;
  const alt = TONE_SAMPLER[useTone];
  const flamenco = useTone === 'flamenco';
  let altDest: AudioNode = room.dry;
  if (flamenco) {
    // Brillo y ataque de una guitarra flamenca (tapa fina, cuerdas bajas): más agudos y presencia, menos graves.
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 170; hp.Q.value = 0.9;
    const lo = c.createBiquadFilter(); lo.type = 'lowshelf'; lo.frequency.value = 400; lo.gain.value = -8;
    const pres = c.createBiquadFilter(); pres.type = 'peaking'; pres.frequency.value = 2800; pres.Q.value = 0.7; pres.gain.value = 12;
    const air = c.createBiquadFilter(); air.type = 'highshelf'; air.frequency.value = 6000; air.gain.value = 8;
    // Compresión rápida: más «chasquido» en el ataque, como la púa de uña del rasgueado.
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -24; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.08;
    const make = c.createGain(); make.gain.value = 1.6;
    hp.connect(lo); lo.connect(pres); pres.connect(air); air.connect(comp); comp.connect(make); make.connect(room.dry); altDest = hp;
  }
  // Flamenca: notas secas y fuertes (el rasgueado lo dibuja flamencoStrumAt, golpe a golpe).
  let voices = plan.voices;
  if (flamenco) voices = plan.voices.map((v) => (v.dead ? v : { ...v, end: Math.min(Math.max(v.end, v.t + 0.05), v.t + 0.3), velocity: v.velocity * 1.35, cut: Math.min(v.cut ?? 0.025, 0.02) }));
  for (const v of voices) renderVoice(c, v, t0, room, nodes, alt && alt.isReady(c) ? alt : undefined, altDest);
  for (const d of plan.drums) {
    if (flamenco && d.drum === 'chuck' && drumKit.isReady(c)) {
      const g = c.createGain(); g.connect(out);
      const src = drumKit.note(c, t0 + d.delay, GOLPE, 0.95 * Math.max(0.6, d.velocity || 1), 0.25, g, 0.05);
      if (src) nodes.push(src);
    }
    nodes.push(...playGameDrum(d.drum, d.delay, flamenco && d.drum === 'chuck' ? d.velocity * 0.5 : d.velocity, out));
  }
}

const humanize = () => Math.random() * 2 - 1;

/** Ritmo: notas y golpes de rhythmDemo. Espera (como mucho un momento) a que estén las muestras. */
export async function playStrumEvents(events: RhythmEvent[], opts: { dest?: AudioNode } = {}): Promise<void> {
  const c = ensureAudio();
  if (!c) return;
  stopGuitar(); const my = ++playSeq;
  await guitarReady(c);
  const alt = TONE_SAMPLER[tone]; if (alt) await alt.ready(c, 4000);
  if (tone === 'flamenco') await drumKit.ready(c, 4000);
  if (my !== playSeq) return; // mientras cargaban las muestras se pidió otro sonido o se paró
  renderPlan(planGuitar(events, { humanize }), opts.dest, c, tone);
}

/** Arpegio u otras notas sueltas de guitarra. */
export async function playGuitarNotes(notes: GuitarNote[], opts: { dest?: AudioNode; tone?: GuitarTone } = {}): Promise<void> {
  const c = ensureAudio();
  if (!c) return;
  stopGuitar(); const my = ++playSeq;
  await guitarReady(c);
  if (my !== playSeq) return;
  if (opts.tone) { const s = TONE_SAMPLER[opts.tone]; if (s) await s.ready(c, 2500); if (opts.tone === 'flamenco') await drumKit.ready(c, 1500); if (my !== playSeq) return; }
  renderPlan(planGuitar(notes, { humanize, ring: 1.2 }), opts.dest, c, opts.tone ?? 'steel');
}

// ---------- Notas sueltas programadas (Banda) ----------
/** Una cuerda de guitarra en el instante `when` (tiempo del contexto) que suena `dur` s y luego se apaga como al
 *  apoyar los dedos. Con las muestras grabadas si están listas; si no, con la cuerda pulsada sintetizada.
 *  Devuelve la fuente y su ganancia (para cortarla si la misma cuerda se vuelve a tocar). */
export function guitarNoteAt(c: BaseAudioContext, when: number, freq: number, string: number, velocity: number, dur: number, dest: AudioNode, release = 0.06): { src: AudioBufferSourceNode; gain: GainNode } | null {
  const midi = freqToMidi(freq);
  const g = c.createGain();
  const src = c.createBufferSource();
  let level: number;
  if (decoded && decoded.ctx === c && manifest) {
    const pick = pickSample(manifest, string, midi, velocity);
    if (!pick) return null;
    src.buffer = decoded.buffer; src.playbackRate.value = pick.rate;
    level = (velocity * GUITAR_GAIN) / decoded.peaks[pick.sample.layer]!;
    const len = Math.min(manifest.slot - 0.2, (dur + release + 0.2) * pick.rate);
    src.start(when, manifest.lead + pick.sample.at + decoded.shift, len);
  } else {
    src.buffer = karplusStrongBuffer(c, Math.max(32, Math.min(4200, freq)));
    level = velocity * GUITAR_GAIN;
    src.start(when);
  }
  g.gain.setValueAtTime(level, when);
  g.gain.setValueAtTime(level, when + dur);
  g.gain.setTargetAtTime(0, when + dur, release / 3);
  src.stop(when + dur + release * 4 + 0.05);
  src.connect(g); g.connect(dest);
  testLog({ f: freq, t: 0, end: dur, at: when, string, mode: decoded && decoded.ctx === c ? 'muestra' : 'sintesis' });
  return { src, gain: g };
}
