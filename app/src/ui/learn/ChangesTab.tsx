// Pestaña «Cambios en un minuto» de Aprende (renderChangesTab de la app actual): cuenta los cambios entre dos
// acordes en 60 s, escuchando por el micrófono o con el botón «¡Cambio!», y guarda récord e historial.
import { MIC_MIN_RMS } from '../../audio/micInput';
import { micSource } from '../../audio/micInput';
import { useEffect, useRef, useState } from 'react';
import { ensureAudio, playClick } from '../../audio/synth';
import { playChordAudio } from '../../audio/chordSound';
import { CHANGE_PAIRS, changesSparkline, chgData, chgLevel, saveChangesResult, type ChangesResult } from '../../features/learn/rhythms';
import { chordTemplateScore, micChroma } from '../../features/learn/micDetect';
import { formatChordDisplay } from '../../music/notes';
import { usePrefs } from '../../state/prefs';
import { ChordDiagram } from '../chords/ChordDiagram';
import { MicLevelMeter } from '../common/MicLevelMeter';

type Mode = 'mic' | 'tap';
// Como el objeto chg de la app actual: pareja, modo y último resultado se mantienen al cambiar de pestaña.
const keep: { pair: number; mode: Mode; lastResult: ChangesResult | null } = { pair: 0, mode: 'mic', lastResult: null };
/** Abre el entrenador con esta pareja de acordes (desde el resumen del Héroe del Mástil); la añade si no está en la lista. */
export function presetChangePair(a: string, b: string): void {
  let i = CHANGE_PAIRS.findIndex(([x, y]) => (x === a && y === b) || (x === b && y === a));
  if (i === -1) { CHANGE_PAIRS.push([a, b]); i = CHANGE_PAIRS.length - 1; }
  keep.pair = i; keep.lastResult = null;
}

interface Run { t0: number; count: number; cur: string | null; cand: string | null; n: number; timer: number; raf: number; lastTs: number;
  stream: MediaStream | null; src: MediaStreamAudioSourceNode | null; an: AnalyserNode | null; mode: Mode }

export function ChangesTab() {
  const { store, prefs, tr, toast } = usePrefs();
  const { tx } = tr;
  const [pair, setPair] = useState(keep.pair);
  const [mode, setMode] = useState<Mode>(keep.mode);
  const [lastResult, setLastResult] = useState<ChangesResult | null>(keep.lastResult);
  const [countdown, setCountdown] = useState(0);
  const [running, setRunning] = useState(false);
  const [count, setCount] = useState(0);
  const [cur, setCur] = useState<string | null>(null);
  const [left, setLeft] = useState(60);
  const [, setRev] = useState(0);
  const run = useRef<Run | null>(null);
  const cdTimer = useRef<number | undefined>(undefined);
  const countEl = useRef<HTMLDivElement>(null);
  const [a, b] = CHANGE_PAIRS[pair]!;
  const key = `${a}-${b}`;
  const fmt = (c: string) => formatChordDisplay(c, prefs.notation);

  const stopMic = (r: Run) => {
    cancelAnimationFrame(r.raf);
    try { r.src?.disconnect(); } catch { /* ya desconectado */ }
    r.stream?.getTracks().forEach((t) => t.stop());
    r.stream = null;
  };
  // finishChanges: completed = llegó al final del minuto.
  const finish = (completed: boolean) => {
    clearTimeout(cdTimer.current);
    const r = run.current;
    run.current = null;
    setCountdown(0);
    if (!r) return;
    clearInterval(r.timer);
    stopMic(r);
    const wasRunning = r.t0 > 0;
    setRunning(false);
    if (completed && wasRunning) {
      const res = saveChangesResult(store, key, r.mode, r.count);
      keep.lastResult = res.result; setLastResult(res.result);
      if (res.toast) { const m = res.toast; setTimeout(() => toast(tx(m)), 300); }
      if (res.routineToast) toast(tx(res.routineToast));
    }
    setRev((x) => x + 1);
  };
  const finishRef = useRef(finish);
  finishRef.current = finish;
  // Cambiar de pestaña o cerrar Aprende cancela el minuto en curso (setLearnTab / closeLessons).
  useEffect(() => () => finishRef.current(false), []);

  const flash = () => {
    const el = countEl.current;
    if (el) { el.classList.remove('fav-star-shine'); void el.offsetWidth; el.classList.add('fav-star-shine'); }
  };
  const register = (r: Run, chord: string) => {
    if (r.cur && r.cur !== chord) { r.count++; setCount(r.count); flash(); }
    r.cur = chord; setCur(chord);
  };

  const start = async () => {
    if (run.current) return;
    keep.lastResult = null; setLastResult(null);
    setCount(0); setCur(null); setLeft(60);
    const r: Run = { t0: 0, count: 0, cur: null, cand: null, n: 0, timer: 0, raf: 0, lastTs: 0, stream: null, src: null, an: null, mode };
    const m = mode;
    if (m === 'mic') {
      try {
        const ctx = ensureAudio(); if (!ctx || !navigator.mediaDevices?.getUserMedia) throw new Error('sin micrófono');
        const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
        const src = micSource(ctx, stream);
        const an = ctx.createAnalyser(); an.fftSize = 8192; an.smoothingTimeConstant = 0; src.connect(an);
        Object.assign(r, { stream, src, an });
      } catch {
        toast(tx('No pude acceder al micrófono: usa el modo «Toque»'));
        keep.mode = 'tap'; setMode('tap');
        return;
      }
    }
    if (run.current) { stopMic(r); return; }
    run.current = r;
    let cd = 3;
    setCountdown(cd);
    const tick = () => {
      if (run.current !== r) return;
      try { const ctx = ensureAudio(); if (ctx) playClick(ctx.currentTime + 0.01, cd === 1); } catch { /* sin audio */ }
      cd--;
      setCountdown(cd);
      if (cd > 0) { cdTimer.current = window.setTimeout(tick, 1000); return; }
      r.t0 = performance.now();
      setRunning(true);
      r.timer = window.setInterval(() => {
        const l = Math.max(0, 60 - (performance.now() - r.t0) / 1000);
        setLeft(l);
        if (l <= 0) finishRef.current(true);
      }, 200);
      if (m === 'mic' && r.an) {
        const an = r.an, ctx = an.context;
        const tb = new Float32Array(2048), fb = new Float32Array(an.frequencyBinCount);
        const listen = (ts: number) => {
          if (run.current !== r) return;
          r.raf = requestAnimationFrame(listen);
          if (ts - r.lastTs < 90) return;
          r.lastTs = ts;
          an.getFloatTimeDomainData(tb);
          let rms = 0; for (let i = 0; i < tb.length; i++) rms += tb[i]! * tb[i]!;
          if (Math.sqrt(rms / tb.length) < MIC_MIN_RMS) { r.n = 0; return; }
          an.getFloatFrequencyData(fb);
          const res = micChroma(fb, ctx.sampleRate, an.fftSize);
          if (!res || res.clarity < 0.38) return;
          const sa = chordTemplateScore(res.chroma, a), sb = chordTemplateScore(res.chroma, b);
          const best = sa >= sb ? a : b, bs = Math.max(sa, sb);
          if (bs < 0.72 || Math.abs(sa - sb) < 0.04) return;
          if (best === r.cand) r.n++; else { r.cand = best; r.n = 1; }
          if (r.n === 2) register(r, best);
        };
        r.raf = requestAnimationFrame(listen);
      }
    };
    cdTimer.current = window.setTimeout(tick, 250);
  };

  const tap = () => {
    const r = run.current;
    if (!r || !r.t0) { if (!r) void start(); return; }
    r.count++; setCount(r.count);
    r.cur = r.cur === a ? b : a; setCur(r.cur);
    flash();
  };

  const busy = running || countdown > 0;
  const d = chgData(store.readScores(), key);
  const best = mode === 'tap' ? (d.bestTap || 0) : (d.best || 0);
  const dia = (ch: string, i: number) => (
    <div id={`chg-chord-${i}`} className={`flex-1 rounded-2xl bg-white border border-[#E6DEC8] p-2 text-center ring-amber-400 transition ${cur === ch ? 'ring-4' : ''}`}>
      <div className="text-xl font-extrabold text-amber-800 font-mono">{fmt(ch)}</div>
      <div className="mx-auto w-24"><ChordDiagram chord={ch} inst="guitar" compact leftHanded={prefs.leftHanded} accentKey={prefs.accentTheme} /></div>
      <button type="button" onClick={() => playChordAudio(ch, prefs.instrument)} className="mt-1 text-[10px] font-bold text-stone-500"><i className="fa-solid fa-volume-high mr-1" aria-hidden="true"></i>{tx('Escuchar')}</button>
    </div>
  );
  let main;
  if (countdown) {
    main = <div className="text-center py-6"><div className="text-6xl font-extrabold text-amber-600 font-mono">{countdown}</div><div className="text-xs text-stone-500 mt-1">{tx(`Pon los dedos en ${fmt(a)}…`)}</div></div>;
  } else if (running) {
    main = (
      <div className="text-center py-2">
        <div className="h-2 rounded-full bg-stone-200 overflow-hidden mb-2"><div id="chg-bar" className="h-full bg-amber-500" style={{ width: `${(left / 60) * 100}%` }}></div></div>
        <div className="flex items-end justify-center gap-6">
          <div><div className="text-[10px] font-bold uppercase text-stone-500">{tx('Cambios')}</div><div id="chg-count" ref={countEl} className="text-6xl font-extrabold text-stone-900 font-mono leading-none">{count}</div></div>
          <div><div className="text-[10px] font-bold uppercase text-stone-500">{tx('Segundos')}</div><div id="chg-time" className="text-3xl font-extrabold text-stone-500 font-mono leading-none">{Math.ceil(left)}</div></div>
        </div>
        <div className="text-[11px] text-stone-500 mt-2">{tx(mode === 'mic' ? 'Rasguea cada acorde una vez y cambia. Cuento solo los cambios que suenan limpios.' : 'Toca el botón cada vez que cambies de acorde.')}</div>
        {mode === 'tap' && <button type="button" onClick={tap} className="w-full mt-2 py-5 rounded-2xl bg-amber-500 text-zinc-950 text-lg font-extrabold active:scale-95">{tx('¡Cambio!')}</button>}
        <button type="button" onClick={() => finish(false)} className="mt-2 text-[11px] font-bold text-stone-500 underline">{tx('Cancelar')}</button>
      </div>
    );
  } else {
    const r = lastResult;
    const lvl = chgLevel(r ? r.n : best);
    main = (
      <>
        {r && (
          <div className={`rounded-2xl ${r.record && r.n ? 'bg-emerald-50 border-emerald-300' : 'bg-[#F7F4EE] border-[#E6DEC8]'} border p-3 text-center mb-2`}>
            <div className="text-[10px] font-bold uppercase text-stone-500">{tx(r.record && r.n ? '¡Nuevo récord!' : 'Resultado')}</div>
            <div className="text-4xl font-extrabold text-stone-900 font-mono">{r.n}</div>
            <div className="text-xs font-bold text-stone-700">{tx(lvl[0])}</div>
            <div className="text-[11px] text-stone-500">{tx(lvl[1])}{!r.record && r.prev ? tx(` · tu récord es ${r.prev}`) : ''}</div>
          </div>
        )}
        <button type="button" onClick={() => void start()} className="w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-sm font-extrabold active:scale-95"><i className="fa-solid fa-stopwatch mr-1.5" aria-hidden="true"></i>{tx(r ? 'Otra vez' : 'Empezar 1 minuto')}</button>
      </>
    );
  }
  const modeBtn = (k: Mode, icon: string, label: string) => (
    <button type="button" onClick={() => { if (busy) return; keep.mode = k; setMode(k); }} className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold border ${mode === k ? 'bg-stone-900 border-stone-900 text-white' : 'bg-white border-[#DED5C1] text-stone-700'}`}><i className={`fa-solid ${icon} mr-1`} aria-hidden="true"></i>{tx(label)}</button>
  );
  return (
    <>
      <p className="text-xs text-stone-600 mb-2">{tx('Cambia entre dos acordes tantas veces como puedas en un minuto. Es el ejercicio que más rápido hace que las canciones te salgan fluidas: un minuto al día con cada pareja.')}</p>
      <div className={`flex gap-1 mb-2 ${busy ? 'opacity-50 pointer-events-none' : ''}`}>{modeBtn('mic', 'fa-microphone', 'Me escucha')}{modeBtn('tap', 'fa-hand-pointer', 'Toque')}</div>
      <div className={`flex gap-1 overflow-x-auto no-scrollbar mb-2 ${busy ? 'opacity-50 pointer-events-none' : ''}`}>{CHANGE_PAIRS.map((p, i) => {
        const pd = chgData(store.readScores(), p.join('-'));
        const pb = Math.max(pd.best || 0, pd.bestTap || 0);
        return <button key={i} type="button" onClick={() => { if (busy) return; keep.pair = i; keep.lastResult = null; setPair(i); setLastResult(null); }} className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold border ${i === pair ? 'bg-amber-500 border-amber-500 text-zinc-950' : 'bg-white border-[#DED5C1] text-stone-700'}`}>{fmt(p[0])} ↔ {fmt(p[1])}{pb ? <> <span className="opacity-70">{pb}</span></> : null}</button>;
      })}</div>
      <div className="flex gap-2 mb-2">{dia(a, 0)}{dia(b, 1)}</div>
      {main}
      <MicLevelMeter tx={tx} className="mt-2" />
      <div className="mt-3 rounded-xl bg-[#F7F4EE] border border-[#E6DEC8] p-2.5">
        <div className="flex justify-between text-[11px] font-bold text-stone-700"><span>{tx(`Récord ${fmt(a)} ↔ ${fmt(b)}`)}</span><span>{tx(`${d.best || 0} escuchando · ${d.bestTap || 0} con toque`)}</span></div>
        {changesSparkline(d.hist)
          ? <div dangerouslySetInnerHTML={{ __html: changesSparkline(d.hist) }} className="contents" />
          : <div className="text-[10px] text-stone-400 mt-1">{tx('Haz unos intentos y aquí verás cómo mejoras día a día.')}</div>}
      </div>
      <div className="text-[10px] text-stone-400 mt-2">{tx('Consejo: mueve todos los dedos a la vez y busca los «dedos ancla» que no cambian de cuerda entre los dos acordes.')}</div>
    </>
  );
}
