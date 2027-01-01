// Piezas comunes de los juegos de percusión: cabecera, pads, teclado, BPM y calibración de latencia.
// Mismo aspecto oscuro que Héroe del Mástil.
import { useEffect, useRef, useState } from 'react';
import { AudioScheduler, audio, readLatency, tapTime, writeLatency } from '../../features/games/percussion';

export function PercHeader({ title, sub, onBack, tx, right }: { title: string; sub: string; onBack(): void; tx: (s: string) => string; right?: React.ReactNode }) {
  return (
    <header className="bg-zinc-900 text-white border-b border-zinc-800 px-2.5 lg:px-6 py-1.5 flex items-center justify-between gap-2">
      <button type="button" onClick={onBack} aria-label={tx('Volver')} title={tx('Volver')} className="w-7 h-7 rounded-lg bg-zinc-900 hover:bg-zinc-800 active:scale-95 flex items-center justify-center border border-zinc-700 shrink-0">
        <i className="fa-solid fa-arrow-left text-xs" aria-hidden="true"></i>
      </button>
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <h2 className="text-xs font-extrabold tracking-tight text-emerald-400 truncate">{tx(title)}</h2>
        <span className="hidden sm:inline text-[10px] text-zinc-400 truncate">· {tx(sub)}</span>
      </div>
      {right}
    </header>
  );
}

/** Teclado: carril 0 con F, A o Espacio; carril 1 con J o L. */
export function usePercKeys(onHit: (lane: 0 | 1, ev: KeyboardEvent) => void, enabled: boolean): void {
  const ref = useRef(onHit); ref.current = onHit;
  useEffect(() => {
    if (!enabled) return;
    const h = (ev: KeyboardEvent) => {
      if (ev.repeat) return;
      const tag = (ev.target as HTMLElement | null)?.tagName || '';
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag)) return;
      const lane = ev.code === 'KeyF' || ev.code === 'KeyA' || ev.code === 'Space' ? 0 : ev.code === 'KeyJ' || ev.code === 'KeyL' ? 1 : -1;
      if (lane < 0) return;
      ev.preventDefault(); ref.current(lane as 0 | 1, ev);
    };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [enabled]);
}

/** Pad grande para el dedo: reacciona en pointerdown (sin esperar al click). */
export function Pad({ label, keys, color, onHit, flash, id }: { label: string; keys: string; color: string; onHit(ev: React.PointerEvent): void; flash?: string | null; id?: string }) {
  return (
    <button type="button" id={id} onPointerDown={(e) => { e.preventDefault(); onHit(e); }}
      className="flex-1 min-h-[64px] rounded-2xl border-2 font-extrabold text-white select-none touch-none active:scale-[0.98] transition flex flex-col items-center justify-center gap-1"
      style={{ borderColor: color, background: flash ? `radial-gradient(circle at 50% 40%, ${flash}99, ${flash}33 70%)` : `radial-gradient(circle at 50% 35%, ${color}22, #2E3238 70%)`,
        boxShadow: flash ? `0 0 28px ${flash}, inset 0 0 24px ${flash}66` : `0 0 14px ${color}55, inset 0 1px 0 rgba(255,255,255,0.08)` }}>
      <span className="text-sm" style={{ textShadow: `0 0 10px ${color}` }}>{label}</span>
      <span className="text-[10px] font-mono text-zinc-400">{keys}</span>
    </button>
  );
}

export function BpmControl({ bpm, setBpm, disabled, tx }: { bpm: number; setBpm(v: number): void; disabled?: boolean; tx: (s: string) => string }) {
  const B = 'w-6 h-6 rounded bg-zinc-800 hover:bg-zinc-700 font-bold text-xs disabled:opacity-40';
  return (
    <div className="flex items-center gap-1 bg-zinc-950 border border-zinc-800 rounded-lg px-1.5 py-1" role="group" aria-label="BPM">
      <button type="button" disabled={disabled} onClick={() => setBpm(Math.max(50, bpm - 5))} aria-label={tx('Más lento')} className={B}>−</button>
      <span className="font-mono font-extrabold text-amber-400 text-[11px] w-14 text-center">{bpm} BPM</span>
      <button type="button" disabled={disabled} onClick={() => setBpm(Math.min(200, bpm + 5))} aria-label={tx('Más rápido')} className={B}>+</button>
    </div>
  );
}

/** Calibración rápida: 8 clics a 90 BPM; tocas con los últimos 6 y se guarda la mediana del retraso. */
export function Calibrate({ tx, onDone }: { tx: (s: string) => string; onDone?(ms: number): void }) {
  const [state, setState] = useState<'idle' | 'run'>('idle');
  const [lat, setLat] = useState(readLatency());
  const run = useRef<{ sch: AudioScheduler | null; clicks: number[]; taps: number[] }>({ sch: null, clicks: [], taps: [] });
  const start = () => {
    const c = audio(); if (!c) return;
    const t0 = c.currentTime + 0.3, beat = 60 / 90;
    const clicks = Array.from({ length: 8 }, (_, i) => t0 + i * beat);
    run.current = { sch: new AudioScheduler(c, clicks.map((t, i) => ({ t, sound: i < 2 ? 'accent' : 'click', vel: 1.6 }))), clicks, taps: [] };
    run.current.sch!.start(); setState('run');
    window.setTimeout(() => {
      run.current.sch?.stop();
      const R = run.current, ds: number[] = [];
      for (const cl of R.clicks.slice(2)) { const near = R.taps.reduce((b, t) => (Math.abs(t - cl) < Math.abs(b - cl) ? t : b), Infinity); if (Math.abs(near - cl) < 0.35) ds.push((near - cl) * 1000); }
      setState('idle');
      if (ds.length >= 3) { ds.sort((a, b) => a - b); const m = ds[Math.floor(ds.length / 2)]!; writeLatency(m); setLat(Math.round(m)); onDone?.(m); }
    }, (0.3 + 8 * beat + 0.4) * 1000);
  };
  const tap = (ev: { timeStamp: number }) => { const c = audio(); if (c && state === 'run') run.current.taps.push(tapTime(c, ev) + readLatency() / 1000); };
  usePercKeys((_l, ev) => tap(ev), state === 'run');
  return (
    <div className="flex items-center gap-1.5 flex-wrap text-[10px]">
      {state === 'idle'
        ? <button type="button" onClick={start} className="px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-200 font-bold"><i className="fa-solid fa-sliders mr-1" aria-hidden="true"></i>{tx('Calibrar latencia')}</button>
        : <button type="button" onPointerDown={(e) => { e.preventDefault(); tap(e); }} className="px-3 py-2 rounded-lg bg-amber-500 text-zinc-950 font-extrabold touch-none">{tx('Toca con cada clic (desde el 3.º)')}</button>}
      <span className="text-zinc-400">{tx('Latencia')}: <b className="text-zinc-200 font-mono">{lat} ms</b></span>
      <button type="button" onClick={() => { writeLatency(lat - 10); setLat(lat - 10); }} className="w-5 h-5 rounded bg-zinc-800 font-bold" aria-label={tx('Menos latencia')}>−</button>
      <button type="button" onClick={() => { writeLatency(lat + 10); setLat(lat + 10); }} className="w-5 h-5 rounded bg-zinc-800 font-bold" aria-label={tx('Más latencia')}>+</button>
    </div>
  );
}
