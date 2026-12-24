// Instrumento de muestras en un solo MP3 (como la guitarra): se descarga una vez, se decodifica para el
// contexto de audio y cada nota sale de la muestra más cercana, afinada con la velocidad de reproducción.
// Lo usa el piano de la Banda (public/audio/piano.mp3, «Meta Piano», CC0).
export interface SpriteSample { midi: number; at: number; peak: number }
export interface SpriteManifest { rate: number; slot: number; lead: number; pre: number; samples: SpriteSample[] }

export class SpriteSampler {
  /** Notas reproducidas con muestras (para las pruebas). */
  static played = 0;
  private man: SpriteManifest | null = null;
  private fetching: Promise<{ man: SpriteManifest; data: ArrayBuffer } | null> | null = null;
  private decoded: { ctx: BaseAudioContext; buffer: AudioBuffer; shift: number; peak: number } | null = null;
  private decoding: Promise<boolean> | null = null;
  constructor(private url: string) {}

  prefetch(): void {
    if (this.fetching) return;
    this.fetching = (async () => {
      try {
        const [m, d] = await Promise.all([fetch(`${this.url}.json`), fetch(`${this.url}.mp3`)]);
        if (!m.ok || !d.ok) return null;
        const man = (await m.json()) as SpriteManifest;
        this.man = man;
        return { man, data: await d.arrayBuffer() };
      } catch { return null; }
    })();
    void this.fetching.then((r) => { if (!r) this.fetching = null; });
  }

  ready(c: BaseAudioContext, timeoutMs = 4000): Promise<boolean> {
    if (this.decoded && this.decoded.ctx === c) return Promise.resolve(true);
    // Audio nuevo (p. ej. al volver a la app en iPhone): el AudioBuffer no depende del contexto, se reutiliza al instante.
    if (this.decoded && this.decoded.buffer.sampleRate === c.sampleRate) { this.decoded = { ...this.decoded, ctx: c }; return Promise.resolve(true); }
    this.prefetch();
    if (!this.decoding) this.decoding = (async () => {
      const got = await this.fetching;
      if (!got) return false;
      try {
        const buffer = await c.decodeAudioData(got.data.slice(0));
        // Silencio que añade el MP3 al principio: se mide con el ataque de la primera nota.
        const x = buffer.getChannelData(0); const first = Math.round(got.man.lead * buffer.sampleRate);
        let pk = 0; for (let i = first; i < first + buffer.sampleRate * 0.2 && i < x.length; i++) pk = Math.max(pk, Math.abs(x[i]!));
        let on = 0; while (on < x.length && Math.abs(x[on]!) < pk * 0.05) on++;
        const shift = Math.min(0.08, Math.max(0, on / buffer.sampleRate - got.man.lead - got.man.pre));
        const peak = got.man.samples.reduce((a, s) => a + s.peak, 0) / got.man.samples.length;
        this.decoded = { ctx: c, buffer, shift, peak };
        return true;
      } catch { return false; } finally { this.decoding = null; }
    })();
    return Promise.race([this.decoding, new Promise<boolean>((r) => setTimeout(() => r(false), timeoutMs))]);
  }

  isReady(c: BaseAudioContext): boolean { return !!this.decoded && this.decoded.ctx === c; }

  /** Nota en `when` durante `dur` s (luego se apaga en ~`release` s). Devuelve el nodo fuente, o null si no hay muestras. */
  note(c: BaseAudioContext, when: number, midi: number, velocity: number, dur: number, dest: AudioNode, release = 0.12): AudioBufferSourceNode | null {
    const d = this.decoded, man = this.man;
    if (!d || d.ctx !== c || !man) return null;
    let best = man.samples[0]!;
    for (const s of man.samples) if (Math.abs(s.midi - midi) < Math.abs(best.midi - midi)) best = s;
    const rate = Math.pow(2, (midi - best.midi) / 12);
    const src = c.createBufferSource(); src.buffer = d.buffer; src.playbackRate.value = rate;
    const g = c.createGain();
    const level = velocity / d.peak;
    g.gain.setValueAtTime(level, when);
    g.gain.setValueAtTime(level, when + dur);
    g.gain.setTargetAtTime(0, when + dur, release / 3);
    src.connect(g); g.connect(dest);
    const len = Math.min(man.slot - 0.25, (dur + release + 0.1) * rate);
    src.start(when, man.lead + best.at + d.shift, len);
    src.stop(when + len / rate + 0.05);
    SpriteSampler.played++;
    return src;
  }
}

const sprite = (id: string) => new SpriteSampler(`${import.meta.env.BASE_URL}audio/${id}`);
export const piano = sprite('piano');
/** Instrumentos de la Banda (CC0, ver public/audio/LICENSE-band.txt). */
export const drumKit = sprite('drums');
export const nylonGtr = sprite('nylon');
export const ePiano = sprite('epiano');
export const vibes = sprite('vibes');
export const harmonica = sprite('harmonica');
export const tenorSax = sprite('sax');
/** Diccionario de acordes: bajo eléctrico (Karoryfer «Black and Blue Basses») y ukelele (FreePats), CC0. */
export const bassGtr = sprite('bass');
export const ukulele = sprite('ukulele');
/** Ritmos: guitarra eléctrica (Karoryfer «Black And Green Guitars», Gretsch limpia), CC0. */
export const electricGtr = sprite('electric');
