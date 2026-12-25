// «Tocar con micro»: el micrófono sigue la canción acorde a acorde. Tras cada rasgueo (mismo detector de ataques
// y de acordes que el Héroe del Mástil) se comprueba si suena el acorde que toca o el siguiente; si suena, se
// marca y se avanza. Lo dudoso no cuenta: ni avanza ni penaliza.
import { MIC_MIN_RMS, levelFromSamples } from '../../audio/micInput';
import { DEFAULT_OPTIONS, spectrumToChroma } from '../../audio/ChordDetector';
import { MIC_DECIDE_MAX, chordDecision, verifyExpected } from '../games/mastilMic';

export interface FollowCallbacks {
  /** El acorde idx ha sonado (puede ser el siguiente al esperado: el usuario iba por delante). */
  matched(idx: number): void;
  /** Se ha oído otro acorde claro (ya formateado por quien llama). */
  heard(label: string, ok: boolean): void;
  level(level: number): void;
}

export class SongFollower {
  private onset: AnalyserNode; private det: AnalyserNode;
  private onsetBuf: Float32Array<ArrayBuffer>; private detBuf: Float32Array<ArrayBuffer>;
  private chroma = new Float32Array(12);
  private prevRms = 0; private baseRms = 0.004; private lastOnset = 0;
  private pending: { at: number; cand: string | null; n: number; since: number } | null = null;
  private raf = 0; private alive = true;
  /** Índice del acorde que toca ahora (lo mueve quien llama al saltar o al tocar un acorde de la letra). */
  idx = 0;

  constructor(private ctx: AudioContext, private stream: MediaStream, private source: AudioNode, public chords: string[], private cb: FollowCallbacks) {
    this.onset = ctx.createAnalyser(); this.onset.fftSize = 2048; this.onset.smoothingTimeConstant = 0;
    this.det = ctx.createAnalyser(); this.det.fftSize = DEFAULT_OPTIONS.fftSize; this.det.smoothingTimeConstant = 0.2;
    source.connect(this.onset); source.connect(this.det);
    this.onsetBuf = new Float32Array(this.onset.fftSize);
    this.detBuf = new Float32Array(this.det.frequencyBinCount);
    this.loop();
  }

  stop(): void {
    this.alive = false;
    cancelAnimationFrame(this.raf);
    try { this.source.disconnect(); } catch { /* ya desconectado */ }
    this.stream.getTracks().forEach((t) => t.stop());
  }

  private pool(): { label: string; isChord: boolean }[] {
    return [...new Set(this.chords)].map((label) => ({ label, isChord: true }));
  }

  private loop = (): void => {
    if (!this.alive) return;
    const buf = this.onsetBuf;
    this.onset.getFloatTimeDomainData(buf);
    const N = buf.length, blk = N >> 2;
    const blockRms = (from: number) => { let s2 = 0; for (let i = from; i < from + blk; i++) s2 += buf[i]! * buf[i]!; return Math.sqrt(s2 / blk); };
    const pre = blockRms(0);
    let post = 0, sAll = 0;
    for (let from = blk; from + blk <= N; from += blk) post = Math.max(post, blockRms(from));
    for (let i = 0; i < N; i++) sAll += buf[i]! * buf[i]!;
    const rms = Math.sqrt(sAll / N);
    this.cb.level(Math.round(levelFromSamples(buf).level * 100));
    const nowS = performance.now() / 1000;
    this.baseRms = rms < this.baseRms ? this.baseRms * 0.8 + rms * 0.2 : this.baseRms * 0.995 + rms * 0.005;
    const isOnset = post > Math.max(MIC_MIN_RMS, this.baseRms * 1.6) && post > pre * 1.4 && post > this.prevRms * 1.2 && nowS - this.lastOnset > 0.11;
    this.prevRms = rms;
    if (isOnset) { this.lastOnset = nowS; this.pending = { at: nowS, cand: null, n: 0, since: 0 }; }
    if (this.pending) this.step(nowS);
    this.raf = requestAnimationFrame(this.loop);
  };

  private step(nowS: number): void {
    const p = this.pending!;
    const o = DEFAULT_OPTIONS;
    const age = nowS - p.at;
    if (age < o.attackMaskMs / 1000) return;
    if (age > MIC_DECIDE_MAX) { this.pending = null; return; }
    if (this.idx >= this.chords.length) { this.pending = null; return; }
    this.det.getFloatFrequencyData(this.detBuf);
    const chroma = spectrumToChroma(this.detBuf, this.ctx.sampleRate, this.det.fftSize, this.chroma, o);
    // Esperados: el acorde actual y el siguiente distinto (por si el usuario va por delante).
    const expected: { lane: number; label: string }[] = [{ lane: this.idx, label: this.chords[this.idx]! }];
    const nextIdx = this.chords.findIndex((c, i) => i > this.idx && c !== this.chords[this.idx]);
    if (nextIdx > 0 && nextIdx === this.idx + 1) expected.push({ lane: nextIdx, label: this.chords[nextIdx]! });
    const pool = this.pool();
    const v = verifyExpected(chroma, expected, pool);
    const d = v ? null : chordDecision(chroma, pool);
    const key = v ? `ok:${v.lane}` : d ? `no:${d.fam}` : null;
    if (!key) { p.cand = null; p.n = 0; return; }
    if (p.cand !== key) { p.cand = key; p.n = 0; p.since = nowS; }
    p.n++;
    if (p.n >= o.hitFrames && (nowS - p.since) * 1000 >= o.minConfirmMs - 1) {
      this.pending = null;
      if (v) { this.cb.heard(v.label, true); this.cb.matched(v.lane); }
      else this.cb.heard(d!.label, false);
    }
  }
}

/** Acordes de la canción en el orden en que aparecen (los rótulos que no son acordes se ignoran). */
export function followableChords(raw: string[], isChord: (c: string) => boolean): number[] {
  return raw.map((c, i) => (isChord(c) ? i : -1)).filter((i) => i >= 0);
}
