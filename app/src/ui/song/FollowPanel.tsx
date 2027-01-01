// «Seguir letra»: la letra avanza sola, acorde a acorde, al tempo que elijas (como hace la Banda, pero sin
// instrumentos). Opcionalmente marca el pulso con un clic. Usa la misma secuencia de acordes que la Banda.
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { bandSequence } from '../../audio/band';
import { ensureAudio, playClick } from '../../audio/synth';
import { usePrefs } from '../../state/prefs';

const KEY = 'trasteo_follow_v1';
interface Saved { bpm?: Record<string, number>; bars?: number; click?: boolean }
const read = (): Saved => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') as Saved; } catch { return {}; } };

export function FollowPanel({ songId, contentRef, onClose }: { songId: string | number; contentRef: RefObject<HTMLElement | null>; onClose(): void }) {
  const { tr, toast } = usePrefs();
  const { tx } = tr;
  const saved = useRef(read());
  const [bpm, setBpm] = useState(() => saved.current.bpm?.[String(songId)] ?? 90);
  const [bars, setBars] = useState<number>(() => saved.current.bars ?? 1);
  const [click, setClick] = useState(() => saved.current.click ?? false);
  const [playing, setPlaying] = useState(false);
  const [count, setCount] = useState(0);
  const [idx, setIdx] = useState<number | null>(null);
  const timer = useRef<number | null>(null);
  const state = useRef({ start: 0, lastBeat: -1, bpm, bars, click });
  state.current.bpm = bpm; state.current.bars = bars; state.current.click = click;
  const userScrolled = useRef(0);

  const chords = useMemo(() => Array.from(contentRef.current?.querySelectorAll<HTMLElement>('.chord-token[data-ch]') ?? []).map((el) => el.dataset.ch || ''), [songId, contentRef.current]); // eslint-disable-line react-hooks/exhaustive-deps
  const seq = useMemo(() => bandSequence(chords), [chords]);

  useEffect(() => { const s = saved.current; s.bpm = { ...(s.bpm ?? {}), [String(songId)]: bpm }; s.bars = bars; s.click = click; localStorage.setItem(KEY, JSON.stringify(s)); }, [bpm, bars, click, songId]);
  useEffect(() => {
    const mark = (e: Event) => { if ((e.target as HTMLElement | null)?.closest?.('#follow-panel')) return; userScrolled.current = Date.now(); };
    window.addEventListener('wheel', mark, { passive: true }); window.addEventListener('touchmove', mark, { passive: true });
    return () => { window.removeEventListener('wheel', mark); window.removeEventListener('touchmove', mark); stop(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Al abrir el panel (botón «Seguir letra») arranca solo, con la cuenta de entrada.
  useEffect(() => { const t = window.setTimeout(() => { if (timer.current == null) start(); }, 150); return () => window.clearTimeout(t); }, [seq]); // eslint-disable-line react-hooks/exhaustive-deps

  // Resalta el acorde y su línea; la letra le sigue si no has movido tú la pantalla.
  useEffect(() => {
    const root = contentRef.current; if (!root) return;
    root.querySelectorAll('.chord-token-live').forEach((el) => el.classList.remove('chord-token-live'));
    root.querySelectorAll('.song-line-live').forEach((el) => el.classList.remove('song-line-live'));
    if (idx == null) return;
    const el = root.querySelectorAll<HTMLElement>('.chord-token[data-ch]')[seq.firstIndex[idx] ?? -1];
    if (!el) return;
    el.classList.add('chord-token-live');
    (el.closest('.song-seg-line, .mb-2') as HTMLElement | null)?.classList.add('song-line-live');
  }, [idx, seq, contentRef]);

  // Autoscroll continuo: mientras suena, la letra se desliza con suavidad hasta dejar la línea que toca a un tercio de la pantalla.
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const scroller = (el: HTMLElement): HTMLElement => {
      for (let n = el.parentElement; n; n = n.parentElement) {
        const oy = getComputedStyle(n).overflowY;
        if ((oy === 'auto' || oy === 'scroll') && n.scrollHeight > n.clientHeight + 4) return n;
      }
      return (document.scrollingElement as HTMLElement) || document.documentElement;
    };
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (Date.now() - userScrolled.current < 2500) return;
      const live = contentRef.current?.querySelector<HTMLElement>('.chord-token-live'); if (!live) return;
      const sc = scroller(live);
      const isDoc = sc === document.scrollingElement || sc === document.documentElement;
      const box = isDoc ? { top: 0, height: window.innerHeight } : sc.getBoundingClientRect();
      const diff = live.getBoundingClientRect().top - (box.top + box.height * 0.33);
      if (Math.abs(diff) < 1) return;
      sc.scrollTop += diff * 0.06;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, contentRef]);

  function stop() { if (timer.current != null) window.clearInterval(timer.current); timer.current = null; setPlaying(false); setIdx(null); setCount(0); }
  function start() {
    if (!seq.firstIndex.length) { toast(tx('Esta canción no tiene acordes')); return; }
    if (state.current.click) ensureAudio();
    state.current.start = performance.now(); state.current.lastBeat = -1; setPlaying(true);
    timer.current = window.setInterval(() => {
      const s = state.current; const beatMs = 60000 / s.bpm;
      const beat = Math.floor((performance.now() - s.start) / beatMs);
      if (beat === s.lastBeat) return;
      s.lastBeat = beat;
      if (s.click) { const c = ensureAudio(); if (c) playClick(c.currentTime + 0.01, beat % 4 === 0); }
      if (beat < 4) { setCount(beat + 1); return; } // cuenta de entrada 1, 2, 3, 4
      setCount(0);
      const k = Math.floor((beat - 4) / (4 * s.bars));
      if (k >= seq.firstIndex.length) { stop(); return; }
      setIdx(k);
    }, 20);
  }
  // Al cambiar el tempo a mitad, se recoloca el reloj para no saltar de acorde.
  const changeBpm = (d: number) => setBpm((b) => {
    const nb = Math.max(40, Math.min(220, b + d)); const s = state.current;
    if (timer.current != null) { const now = performance.now(); const beats = (now - s.start) / (60000 / b); s.start = now - beats * (60000 / nb); }
    return nb;
  });

  return (
    <div id="follow-panel" className="flex flex-wrap items-center gap-1.5 bg-violet-950/90 border border-violet-700 text-violet-100 rounded-xl px-2 py-1.5 text-[11px] font-bold">
      <button type="button" id="follow-play" onClick={() => (playing ? stop() : start())} className={'px-2.5 py-1 rounded-lg font-extrabold ' + (playing ? 'bg-rose-600 text-white' : 'bg-violet-500 text-white')}>
        <i className={`fa-solid ${playing ? 'fa-stop' : 'fa-play'} mr-1`} aria-hidden="true"></i>{tx(playing ? 'Parar' : 'Seguir letra')}</button>
      <button type="button" id="follow-restart" onClick={() => { stop(); userScrolled.current = 0; contentRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }); window.setTimeout(start, 0); }}
        aria-label={tx('Volver a empezar')} title={tx('Volver a empezar')} className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20"><i className="fa-solid fa-rotate-left" aria-hidden="true"></i></button>
      <div className="flex items-center gap-0.5 bg-black/30 rounded-lg px-0.5 py-0.5">
        <button type="button" onClick={() => changeBpm(-5)} aria-label={tx('Más lento')} className="w-6 h-6 rounded bg-white/10">-</button>
        <span id="follow-bpm" className="font-mono w-14 text-center">{bpm} BPM</span>
        <button type="button" onClick={() => changeBpm(5)} aria-label={tx('Más rápido')} className="w-6 h-6 rounded bg-white/10">+</button>
      </div>
      <select id="follow-bars" value={bars} onChange={(e) => setBars(Number(e.target.value))} aria-label={tx('Cambio de acorde')} className="bg-black/30 border border-violet-700 rounded-lg px-1 py-1 text-violet-100">
        {[1, 2].map((n) => <option key={n} value={n} className="bg-zinc-900">{tx(n === 1 ? 'cada compás' : 'cada 2 compases')}</option>)}
      </select>
      <button type="button" id="follow-click" aria-pressed={click} onClick={() => setClick((c) => !c)} title={tx('Clic de metrónomo')}
        className={'px-2 py-1 rounded-lg border ' + (click ? 'bg-violet-500 border-violet-400 text-white' : 'border-violet-700 text-violet-200')}><i className="fa-solid fa-stopwatch mr-1" aria-hidden="true"></i>{tx('Clic')}</button>
      {count > 0 && <span className="font-mono text-amber-300 text-sm">{count}</span>}
      <button type="button" onClick={() => { stop(); onClose(); }} aria-label={tx('Cerrar')} className="ml-auto w-6 h-6 rounded hover:bg-white/10"><i className="fa-solid fa-xmark" aria-hidden="true"></i></button>
    </div>
  );
}
