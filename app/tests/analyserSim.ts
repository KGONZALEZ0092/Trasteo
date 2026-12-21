// Réplica del AnalyserNode de Web Audio para probar el detector sin navegador (especificación W3C):
// ventana de Blackman (α = 0,16) sobre los últimos fftSize valores, FFT, |X[k]| / fftSize,
// suavizado X̂ = τ·X̂ₚ + (1 − τ)·|X| y conversión a dB (20·log10).
export class AnalyserSim {
  private win: Float64Array;
  private re: Float64Array;
  private im: Float64Array;
  private smooth: Float64Array;
  constructor(public fftSize = 4096, public smoothing = 0.2) {
    const N = fftSize;
    this.win = new Float64Array(N);
    const a0 = 0.42, a1 = 0.5, a2 = 0.08;
    for (let n = 0; n < N; n++) this.win[n] = a0 - a1 * Math.cos((2 * Math.PI * n) / N) + a2 * Math.cos((4 * Math.PI * n) / N);
    this.re = new Float64Array(N); this.im = new Float64Array(N); this.smooth = new Float64Array(N / 2);
  }
  /** Analiza la ventana que termina en `end` (muestra exclusiva) y escribe dB en `outDb`; devuelve el RMS. */
  frame(x: Float32Array, end: number, outDb: Float32Array): number {
    const N = this.fftSize, re = this.re, im = this.im;
    let s = 0;
    for (let n = 0; n < N; n++) { const i = end - N + n; const v = i >= 0 && i < x.length ? x[i]! : 0; s += v * v; re[n] = v * this.win[n]!; im[n] = 0; }
    fft(re, im);
    for (let k = 0; k < N / 2; k++) {
      const mag = Math.hypot(re[k]!, im[k]!) / N;
      this.smooth[k] = this.smoothing * this.smooth[k]! + (1 - this.smoothing) * mag;
      outDb[k] = this.smooth[k]! > 0 ? 20 * Math.log10(this.smooth[k]!) : -Infinity;
    }
    return Math.sqrt(s / N);
  }
}

function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j]!, re[i]!]; [im[i], im[j]] = [im[j]!, im[i]!]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2;
        const tr = re[b]! * cr - im[b]! * ci, ti = re[b]! * ci + im[b]! * cr;
        re[b] = re[a]! - tr; im[b] = im[a]! - ti; re[a] = re[a]! + tr; im[a] = im[a]! + ti;
        const ncr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = ncr;
      }
    }
  }
}
