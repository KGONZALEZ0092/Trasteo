// Metrónomo de la canción (antes solo en Trasteo clásico): punto que late, BPM ±5, compás 4/4 ↔ 3/4 y «Tap»
// para fijar el tempo tocando al ritmo. Los clics se programan sobre el reloj de audio (sin desfase).
import { useEffect, useRef, useState } from 'react';
import { audio, playPerc } from '../../features/games/percussion';

const KEY = 'trasteo_metronome_v3';
function load(): { bpm: number; beats: number } {
  try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return { bpm: Math.max(40, Math.min(220, +v.bpm || 90)), beats: v.beats === 3 ? 3 : 4 }; } catch { return { bpm: 90, beats: 4 }; }
}

export function Metronome({ tx, compact = false }: { tx: (s: string) => string; compact?: boolean }) {
  const [cfg, setCfg] = useState(load);
  const [on, setOn] = useState(false);
  const [beat, setBeat] = useState(-1);
  const R = useRef({ timer: 0, next: 0, n: 0, bpm: cfg.bpm, beats: cfg.beats, taps: [] as number[], ui: [] as number[] });
  useEffect(() => { R.current.bpm = cfg.bpm; R.current.beats = cfg.beats; try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch { /* sin almacenamiento */ } }, [cfg]);
  const stop = () => { const X = R.current; clearInterval(X.timer); X.timer = 0; X.ui.forEach(clearTimeout); X.ui = []; setOn(false); setBeat(-1); };
  useEffect(() => () => { const X = R.current; clearInterval(X.timer); X.ui.forEach(clearTimeout); }, []);
  const start = () => {
    const c = audio(); if (!c) return;
    const X = R.current; X.n = 0; X.next = c.currentTime + 0.08; setOn(true);
    const sched = () => {
      while (X.next < c.currentTime + 0.15) {
        const k = X.n % X.beats; playPerc(c, X.next, k === 0 ? 'accent' : 'click', k === 0 ? 1.4 : 1);
        const ms = Math.max(0, (X.next - c.currentTime) * 1000);
        X.ui.push(window.setTimeout(() => setBeat(k), ms));
        if (X.ui.length > 16) X.ui.splice(0, 8);
        X.n++; X.next += 60 / X.bpm;
      }
    };
    sched(); X.timer = window.setInterval(sched, 25);
  };
  const tap = () => {
    const X = R.current, now = performance.now();
    X.taps = [...X.taps.filter((t) => now - t < 2500), now].slice(-6);
    if (X.taps.length >= 2) {
      const gaps = X.taps.slice(1).map((t, i) => t - X.taps[i]!);
      const bpm = Math.round(60000 / (gaps.reduce((a, b) => a + b, 0) / gaps.length));
      if (bpm >= 40 && bpm <= 220) setCfg((v) => ({ ...v, bpm }));
    }
  };
  const B = 'rounded-md bg-white border border-[#DED5C1] font-bold';
  return (
    <div id="metronome" className="flex items-center gap-0.5 shrink-0 text-[10px]" role="group" aria-label={tx('Metrónomo')}>
      <button type="button" id="metro-btn" onClick={() => (on ? stop() : start())} aria-pressed={on} title={tx('Metrónomo')}
        className={`px-1.5 py-0.5 rounded-md border font-semibold flex items-center gap-1 ${on ? 'border-amber-500 bg-amber-50 text-stone-900' : 'bg-white border-[#DED5C1] text-stone-800'}`}>
        <span className={`rounded-full inline-block shrink-0 transition-transform ${beat === 0 ? 'w-2 h-2 bg-amber-500 scale-125' : beat > 0 ? 'w-2 h-2 bg-emerald-500' : 'w-1.5 h-1.5 bg-stone-400'}`}></span>
        {!compact && <i className="fa-solid fa-stopwatch text-[9px] text-stone-500" aria-hidden="true"></i>}
        <span id="metro-bpm-label">{cfg.bpm}</span>
      </button>
      <button type="button" id="metro-sig-btn" onClick={() => setCfg((v) => ({ ...v, beats: v.beats === 4 ? 3 : 4 }))} title={tx('Compás')} className={`px-1 py-0.5 ${B} text-stone-700 font-mono text-[9px]`}>{cfg.beats}/4</button>
      <button type="button" onClick={() => setCfg((v) => ({ ...v, bpm: Math.max(40, v.bpm - 5) }))} aria-label={tx('Más lento')} className={`w-4 h-5 ${B}`}>-</button>
      <button type="button" onClick={() => setCfg((v) => ({ ...v, bpm: Math.min(220, v.bpm + 5) }))} aria-label={tx('Más rápido')} className={`w-4 h-5 ${B}`}>+</button>
      <button type="button" id="metro-tap" onClick={tap} title={tx('Toca varias veces al ritmo para fijar el tempo')} className={`px-1 py-0.5 ${B} text-stone-700 font-semibold`}>Tap</button>
    </div>
  );
}
