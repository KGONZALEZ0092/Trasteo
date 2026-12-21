// Looper Pedal · Grabadora (Escalas y Quintas). Graba una base con el micrófono, la repite en bucle y deja grabar
// capas encima (overdub). Duración libre o de 1, 2, 4 u 8 compases al tempo elegido, con clic y cuenta atrás de un
// compás; «Quitar» deshace la última capa y la descarga mezcla todas las capas en un WAV.
import { useEffect, useRef, useState } from 'react';
import { ensureAudio, playGameDrum } from '../../audio/synth';
import { micSource, readMicGain } from '../../audio/micInput';
import { MicLevelMeter } from '../common/MicLevelMeter';

type Phase = 'idle' | 'countin' | 'rec' | 'play';
const BARS = [0, 1, 2, 4, 8];
const BUF = 2048;

function wavUrl(layers: AudioBuffer[]): string {
  const sr = layers[0]!.sampleRate, n = Math.max(...layers.map((b) => b.length));
  const mix = new Float32Array(n);
  for (const b of layers) { const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) mix[i]! += d[i]!; }
  let pk = 0; for (const v of mix) pk = Math.max(pk, Math.abs(v)); const k = pk > 0.98 ? 0.98 / pk : 1;
  const out = new DataView(new ArrayBuffer(44 + n * 2));
  const w = (o: number, s: string) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); out.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true);
  out.setUint16(22, 1, true); out.setUint32(24, sr, true); out.setUint32(28, sr * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true);
  w(36, 'data'); out.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, mix[i]! * k)) * 32767, true);
  return URL.createObjectURL(new Blob([out], { type: 'audio/wav' }));
}

export function Looper({ tx }: { tx: (s: string) => string }) {
  const [bpm, setBpm] = useState(90);
  const [bars, setBars] = useState(4);
  const [click, setClick] = useState(true);
  const [phase, setPhase] = useState<Phase>('idle');
  const [layers, setLayers] = useState<AudioBuffer[]>([]);
  const [secs, setSecs] = useState(0);
  const [msg, setMsg] = useState('Graba una base de acordes con el micro y puntea encima en bucle.');
  const [dl, setDl] = useState<string | null>(null);
  const r = useRef({ stream: null as MediaStream | null, proc: null as ScriptProcessorNode | null, srcs: [] as AudioBufferSourceNode[],
    t0: 0, len: 0, timer: 0, clickNext: 0, raf: 0, chunks: [] as { t: number; d: Float32Array }[], recStart: 0, recEnd: 0, layers: [] as AudioBuffer[] });
  r.current.layers = layers;
  const barSec = 4 * 60 / bpm;

  const stopSources = () => { r.current.srcs.forEach((s) => { try { s.stop(); } catch { /* ya parada */ } }); r.current.srcs = []; };
  const stopClick = () => { clearInterval(r.current.timer); r.current.timer = 0; };
  const startClick = (c: AudioContext, from: number) => {
    stopClick(); r.current.clickNext = from;
    const beat = 60 / bpm;
    const tick = () => {
      while (r.current.clickNext < c.currentTime + 0.2) {
        const t = r.current.clickNext, first = Math.round((t - from) / beat) % 4 === 0;
        playGameDrum(first ? 'snare' : 'hihat', t - c.currentTime, first ? 0.08 : 0.05);
        r.current.clickNext += beat;
      }
    };
    tick(); r.current.timer = window.setInterval(tick, 50);
  };
  const playLayers = (c: AudioContext, list: AudioBuffer[], at: number) => {
    stopSources();
    r.current.srcs = list.map((b) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.loopEnd = r.current.len; s.connect(c.destination); s.start(at); return s; });
    r.current.t0 = at;
  };
  const stopAll = () => {
    stopSources(); stopClick(); cancelAnimationFrame(r.current.raf);
    if (r.current.proc) { r.current.proc.disconnect(); r.current.proc.onaudioprocess = null; r.current.proc = null; }
    setPhase('idle');
  };
  useEffect(() => () => { stopAll(); r.current.stream?.getTracks().forEach((t) => t.stop()); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (dl) URL.revokeObjectURL(dl); }, [dl]);

  const finishRec = (c: AudioContext) => {
    const R = r.current;
    if (R.proc) { R.proc.disconnect(); R.proc.onaudioprocess = null; R.proc = null; }
    if (!R.len) R.len = Math.max(0.5, R.recEnd - R.recStart);
    // Compensa la latencia de entrada y salida para que la capa caiga a tiempo con el bucle.
    const lat = (c.baseLatency || 0) + ((c as AudioContext & { outputLatency?: number }).outputLatency || 0);
    const n = Math.round(R.len * c.sampleRate), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (const ch of R.chunks) {
      const off = Math.round((ch.t - (R.recStart + lat)) * c.sampleRate);
      for (let i = 0; i < ch.d.length; i++) { const j = off + i; if (j >= 0 && j < n) d[j] = ch.d[i]!; }
    }
    const fade = Math.min(256, n >> 2); for (let i = 0; i < fade; i++) { d[i]! *= i / fade; d[n - 1 - i]! *= i / fade; }
    R.chunks = [];
    const next = [...R.layers, buf];
    setLayers(next); setDl(null);
    const at = R.layers.length ? R.t0 : c.currentTime + 0.05;
    if (!R.layers.length) { playLayers(c, next, at); } else { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.loopEnd = R.len; s.connect(c.destination); s.start(R.t0 + Math.ceil((c.currentTime - R.t0) / R.len) * R.len); R.srcs.push(s); }
    if (click && bars) startClick(c, R.t0 + Math.ceil((c.currentTime - R.t0) / R.len) * R.len);
    setPhase('play'); setMsg(`Capa ${next.length} grabada. Pulsa Grabar para añadir otra encima.`);
  };

  const record = async () => {
    const R = r.current;
    if (phase === 'rec' || phase === 'countin') { // parar (solo en duración libre, o cancelar la cuenta atrás)
      const c = ensureAudio(); if (!c) return;
      if (phase === 'rec' && !R.len) { R.recEnd = c.currentTime; finishRec(c); } else { stopAll(); R.chunks = []; }
      return;
    }
    const c = ensureAudio(); if (!c) return;
    if (!R.stream) {
      try { R.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); }
      catch { setMsg('No se pudo usar el micrófono. Revisa los permisos del navegador.'); return; }
    }
    const src = micSource(c, R.stream, Math.min(readMicGain(), 3));
    const proc = c.createScriptProcessor(BUF, 1, 1); const mute = c.createGain(); mute.gain.value = 0;
    src.connect(proc); proc.connect(mute); mute.connect(c.destination);
    R.chunks = [];
    proc.onaudioprocess = (e) => {
      const t = c.currentTime - BUF / c.sampleRate;
      R.chunks.push({ t, d: new Float32Array(e.inputBuffer.getChannelData(0)) });
      if (R.len && c.currentTime >= R.recEnd + 0.15) finishRec(c);
    };
    R.proc = proc;
    if (!R.layers.length) {
      if (bars) R.len = bars * barSec; else R.len = 0;
      const lead = bars ? barSec : 0;
      R.recStart = c.currentTime + 0.1 + lead; R.recEnd = R.recStart + R.len; R.t0 = R.recStart;
      if (bars && click) startClick(c, c.currentTime + 0.1);
      setPhase(bars ? 'countin' : 'rec');
      setMsg(bars ? 'Cuenta atrás de un compás…' : 'Grabando. Pulsa otra vez para cerrar el bucle.');
      if (bars) window.setTimeout(() => { if (r.current.proc === proc) { setPhase('rec'); setMsg('Grabando…'); } }, (lead + 0.1) * 1000);
    } else {
      if (!R.srcs.length) playLayers(c, R.layers, c.currentTime + 0.05);
      const k = Math.ceil((c.currentTime + 0.05 - R.t0) / R.len);
      R.recStart = R.t0 + k * R.len; R.recEnd = R.recStart + R.len;
      setPhase('rec'); setMsg('Grabando otra capa en la siguiente vuelta…');
    }
    const t0 = performance.now();
    const loop = () => { setSecs((performance.now() - t0) / 1000); R.raf = requestAnimationFrame(loop); };
    cancelAnimationFrame(R.raf); R.raf = requestAnimationFrame(loop);
  };

  const togglePlay = () => {
    const c = ensureAudio(); if (!c || !layers.length) return;
    if (phase === 'play') { stopAll(); return; }
    playLayers(c, layers, c.currentTime + 0.05);
    if (click && bars) startClick(c, r.current.t0);
    setPhase('play');
  };
  const undo = () => { const c = ensureAudio(); const next = layers.slice(0, -1); setLayers(next); setDl(null); if (!next.length) { stopAll(); r.current.len = 0; return; } if (c && phase === 'play') playLayers(c, next, r.current.t0); };
  const clear = () => { stopAll(); setLayers([]); r.current.len = 0; setDl(null); setSecs(0); setMsg('Graba una base de acordes con el micro y puntea encima en bucle.'); };

  const rec = phase === 'rec' || phase === 'countin';
  const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const BTN = 'py-1.5 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5';
  return (
    <div id="fifths-looper-box" className="bg-[#F7F4EE] border border-[#E6DEC8] rounded-2xl p-3 space-y-2 mt-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className={`w-2.5 h-2.5 rounded-full inline-block ${rec ? 'bg-rose-600 animate-pulse' : phase === 'play' ? 'bg-emerald-600' : 'bg-stone-400'}`}></span>
          <h4 className="text-xs font-extrabold text-stone-900">{tx('Looper Pedal · Grabadora')}</h4>
        </div>
        <span className="font-mono text-xs font-extrabold text-amber-800 bg-white border border-[#DED5C1] px-2 py-0.5 rounded-lg">{mmss(rec ? secs : layers.length ? r.current.len : 0)}</span>
      </div>
      <p className="text-[11px] text-stone-500" aria-live="polite">{tx(msg)}</p>
      <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
        <label className="flex items-center gap-1 text-stone-600 font-bold">{tx('Duración')}
          <select value={bars} disabled={layers.length > 0 || rec} onChange={(e) => setBars(Number(e.target.value))} className="bg-white border border-[#DED5C1] rounded-lg px-1.5 py-1 text-[11px] font-bold text-stone-800">
            {BARS.map((b) => <option key={b} value={b}>{b ? tx(`${b} ${b === 1 ? 'compás' : 'compases'}`) : tx('Libre')}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-1 text-stone-600 font-bold">BPM
          <input type="number" min={40} max={200} value={bpm} disabled={layers.length > 0 || rec} onChange={(e) => setBpm(Math.max(40, Math.min(200, Number(e.target.value) || 90)))} className="w-14 bg-white border border-[#DED5C1] rounded-lg px-1.5 py-1 text-[11px] font-bold text-stone-800" />
        </label>
        <button type="button" aria-pressed={click} onClick={() => setClick((v) => !v)} className={`px-2 py-1 rounded-lg text-[10px] font-bold border ${click ? 'bg-stone-900 border-stone-900 text-white' : 'bg-white border-[#DED5C1] text-stone-700'}`}><i className="fa-solid fa-stopwatch mr-1" aria-hidden="true"></i>{tx('Clic')}</button>
        {layers.length > 0 && <button type="button" onClick={undo} disabled={rec} className="px-2 py-1 rounded-lg text-[10px] font-bold border bg-white border-[#DED5C1] text-stone-700"><i className="fa-solid fa-rotate-left mr-1" aria-hidden="true"></i>{tx('Quitar capa')}</button>}
      </div>
      <div className="flex items-center gap-1.5 flex-wrap">
        <button type="button" id="looper-rec-btn" onClick={() => void record()} className={`flex-1 min-w-[96px] ${BTN} bg-rose-600 hover:bg-rose-700 text-white font-extrabold`}>
          <i className={`fa-solid ${rec ? 'fa-stop' : 'fa-circle'}`} aria-hidden="true"></i><span>{rec ? (bars && !layers.length && phase === 'countin' ? tx('Cancelar') : r.current.len ? tx('Grabando…') : tx('Cerrar bucle')) : layers.length ? tx('Grabar capa') : tx('Grabar')}</span>
        </button>
        <button type="button" id="looper-play-btn" onClick={togglePlay} disabled={!layers.length || rec} className={`flex-1 min-w-[96px] ${BTN} bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-extrabold`}>
          <i className={`fa-solid ${phase === 'play' ? 'fa-stop' : 'fa-repeat'}`} aria-hidden="true"></i><span>{phase === 'play' ? tx('Parar') : tx('Loop')}</span>
        </button>
        {layers.length > 0 && (dl
          ? <a href={dl} download="trasteo-loop.wav" className={`${BTN} bg-white border border-[#DED5C1] text-stone-800`} title={tx('Descargar')}><i className="fa-solid fa-download text-amber-700" aria-hidden="true"></i></a>
          : <button type="button" onClick={() => setDl(wavUrl(layers))} className={`${BTN} bg-white border border-[#DED5C1] text-stone-800`} title={tx('Preparar descarga')}><i className="fa-solid fa-file-arrow-down text-amber-700" aria-hidden="true"></i></button>)}
        {layers.length > 0 && <button type="button" onClick={clear} disabled={rec} className={`${BTN} bg-white border border-[#DED5C1] text-rose-600`} title={tx('Borrar')}><i className="fa-solid fa-trash-can" aria-hidden="true"></i></button>}
      </div>
      {layers.length > 0 && <div className="text-[10px] text-stone-500">{tx(`${layers.length} ${layers.length === 1 ? 'capa' : 'capas'}. Con auriculares las capas nuevas no recogen el sonido del bucle.`)}</div>}
      {rec && <MicLevelMeter tx={tx} />}
    </div>
  );
}
