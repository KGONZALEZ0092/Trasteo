// Afinador: traslado de #view-tuner (openTuner, setTunerMode, setTunerTuning, changeTunerRef, renderTunerStrings,
// playTunerString, ensureTunerDial, setTunerNeedle, updateTunerGauge, startTunerPitchLoop y toggleTunerMic).
// La aguja se mueve en cada fotograma tocando el SVG directamente, como en la app actual (barato en móviles).
import { micSource } from '../../audio/micInput';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ensureAudio, playAcousticString } from '../../audio/synth';
import { LEGACY_KEYS } from '../../data/localStore';
import { micAutoDecision, micAvailable, micRemember } from '../../features/tuner/mic';
import {
  detectPitchMPM, parseRef, parseTuning, presetStrings, REF_MAX, REF_MIN, searchRange, TunerTracker, tunerStatus, windowLength,
  GUITAR_TUNINGS, type TunerMode,
} from '../../features/tuner/pitch';
import { accentHex } from '../../music/diagram';
import { formatChordDisplay } from '../../music/notes';
import { usePrefs } from '../../state/prefs';
import { MicPermissionPopup } from './MicPermissionPopup';
import { MicLevelMeter } from '../common/MicLevelMeter';

const TUNING_OPTIONS: [string, string][] = [
  ['standard', 'Estándar (Mi La Re Sol Si Mi)'], ['dropD', 'Drop D (Re La Re Sol Si Mi)'], ['halfDown', 'Medio tono abajo (Mib)'],
  ['fullDown', 'Un tono abajo (Re)'], ['doubleDropD', 'Doble Drop D'], ['dropC', 'Drop C'], ['dadgad', 'DADGAD'], ['openG', 'Open G'],
  ['openD', 'Open D'], ['openE', 'Open E'], ['openC', 'Open C'],
];

interface Gauge { note: string; freq: number; cents: number; status: string; reference: boolean; inTune?: boolean }


export function TunerView({ onBack }: { onBack(): void }) {
  const { prefs, store, tr, toast } = usePrefs();
  const { t, tx } = tr;
  const show = useCallback((n: string) => formatChordDisplay(n, prefs.notation), [prefs.notation]);
  const [mode, setMode] = useState<TunerMode>('guitar');
  const [tuning, setTuningState] = useState(() => parseTuning(store.readText(LEGACY_KEYS.TUNING)));
  const [refA, setRefA] = useState(() => parseRef(store.readText(LEGACY_KEYS.TUNER_REF)));
  const [selected, setSelected] = useState<string | null>(null);
  const [live, setLive] = useState<string | null>(null);
  const [micOn, setMicOn] = useState(false);
  const [askMic, setAskMic] = useState(false);
  const strings = useMemo(() => presetStrings(mode, tuning, refA), [mode, tuning, refA]);

  const idleText = useCallback(() => t('tunerReady')
    + (mode === 'guitar' && tuning !== 'standard' ? ` · ${tx('Afinación')}: ` + tx(GUITAR_TUNINGS[tuning]?.name ?? '') : '')
    + (refA !== 440 ? ` · ${tx(`La = ${refA} Hz`)}` : ''), [t, tx, mode, tuning, refA]);
  const [gauge, setGauge] = useState<Gauge>(() => ({ note: '--', freq: 0, cents: 0, status: '', reference: false }));

  // ---- Aguja (setTunerNeedle) ----
  const dial = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  // ---- Historial (gráfico que baja: cada fila es un instante; arriba, lo más reciente) ----
  const graph = useRef<HTMLCanvasElement>(null);
  const hist = useRef<number[]>([]);
  const cur = useRef<number>(NaN);
  const drawGraph = useCallback(() => {
    const cv = graph.current; if (!cv) return;
    const dpr = window.devicePixelRatio || 1; const W = cv.clientWidth, H = cv.clientHeight;
    if (!W || !H) return;
    if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const g = cv.getContext('2d'); if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const x = (c: number) => W / 2 + (Math.max(-50, Math.min(50, c)) / 50) * (W / 2 - 6);
    const last = hist.current.find((v) => !Number.isNaN(v));
    const acc = getComputedStyle(cv).getPropertyValue('--ac-500').trim() || '245 158 11';
    // Lado desafinado (el de la última lectura) teñido con el color de acento; la zona afinada (±5 ¢) en verde.
    if (last !== undefined && Math.abs(last) > 5) { g.fillStyle = `rgb(${acc} / 0.55)`; if (last > 0) g.fillRect(x(5), 0, x(50) - x(5) + 6, H); else g.fillRect(0, 0, x(-5), H); }
    g.fillStyle = 'rgba(16,185,129,0.85)'; g.fillRect(x(-5), 0, x(5) - x(-5), H);
    g.fillStyle = 'rgba(255,255,255,0.10)'; [-50, -25, 25, 50].forEach((c) => g.fillRect(x(c) - 0.5, 0, 1, H));
    g.fillStyle = 'rgba(209,250,229,0.9)'; g.fillRect(x(0) - 1, 0, 2, H);
    g.strokeStyle = '#fff'; g.lineWidth = 3; g.lineJoin = 'round'; g.lineCap = 'round';
    const step = 2; let drawing = false; g.beginPath();
    hist.current.forEach((v, i) => {
      const y = i * step;
      if (Number.isNaN(v)) { drawing = false; return; }
      if (!drawing) { g.moveTo(x(v), y); drawing = true; } else g.lineTo(x(v), y);
    });
    g.stroke();
  }, []);
  const pushGraph = useCallback(() => {
    const cv = graph.current; const max = Math.ceil((cv?.clientHeight || 300) / 2) + 2;
    hist.current.unshift(cur.current); if (hist.current.length > max) hist.current.length = max;
    drawGraph();
  }, [drawGraph]);
  useEffect(() => { drawGraph(); if (typeof ResizeObserver === 'undefined') { window.addEventListener('resize', drawGraph); return () => window.removeEventListener('resize', drawGraph); } const ro = new ResizeObserver(drawGraph); if (graph.current) ro.observe(graph.current); return () => ro.disconnect(); }, [drawGraph]);

  const setNeedle = useCallback((cents: number, inTune: boolean, active = true) => {
    const c = Math.max(-50, Math.min(50, Number(cents) || 0));
    cur.current = active ? c : NaN;
    const root = dial.current;
    const color = inTune ? '#34D399' : accentHex(400);
    const g = root?.querySelector<SVGGElement>('#tuner-needle-g');
    if (g) { g.setAttribute('transform', `rotate(${((c / 50) * 65).toFixed(2)} 130 116)`); g.style.opacity = active ? '1' : '0.45'; }
    root?.querySelector('#tuner-needle-line')?.setAttribute('stroke', color);
    root?.querySelector('#tuner-needle-hub')?.setAttribute('fill', color);
    root?.querySelector('#tuner-zone')?.setAttribute('opacity', inTune ? '1' : '0.55');
    if (bar.current) {
      bar.current.style.marginLeft = `calc(${(c + 50).toFixed(1)}% - 8px)`;
      bar.current.style.backgroundColor = inTune ? '#34D399' : '';
    }
  }, []);

  /** updateTunerGauge: textos y, salvo que se pida lo contrario, la aguja. */
  const showGauge = useCallback((g: Gauge, skipNeedle = false) => {
    setGauge(g);
    if (skipNeedle) return;
    const inTune = g.inTune ?? (!g.reference && g.freq > 0 && Math.abs(Math.max(-50, Math.min(50, g.cents))) <= 5);
    setNeedle(g.reference ? 0 : g.cents, inTune, g.freq > 0);
  }, [setNeedle]);

  // Al abrir, al cambiar de modo o de afinación (con el micro apagado), vuelve al texto de reposo.
  const micOnRef = useRef(false);
  useEffect(() => { if (!micOnRef.current) showGauge({ note: '--', freq: 0, cents: 0, status: idleText(), reference: false }); },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mode, tuning]);

  // ---- Micrófono ----
  const mic = useRef<{ stream: MediaStream; analyser: AnalyserNode; buf: Float32Array<ArrayBuffer>; raf: number } | null>(null);
  const tracker = useRef(new TunerTracker());
  const alive = useRef(true);
  const live$ = useRef({ mode, strings, refA, show });
  live$.current = { mode, strings, refA, show };

  const stopMic = useCallback(() => {
    micOnRef.current = false;
    const m = mic.current;
    if (m) { cancelAnimationFrame(m.raf); m.stream.getTracks().forEach((tk) => tk.stop()); mic.current = null; }
    tracker.current.reset();
    setLive(null);
    setMicOn(false);
  }, []);

  const loop = useCallback(() => {
    const m = mic.current;
    const c = ensureAudio();
    if (!m || !c || !micOnRef.current) return;
    m.analyser.getFloatTimeDomainData(m.buf);
    const { mode: md, strings: st, refA: ra, show: sh } = live$.current;
    const { minF, maxF } = searchRange(md === 'chromatic' ? null : st);
    const win = m.buf.subarray(m.buf.length - windowLength(c.sampleRate, minF, m.buf.length));
    const det = detectPitchMPM(win, c.sampleRate, minF, maxF);
    const f = tracker.current.step(det, performance.now(), md, st, ra);
    if (f) {
      setNeedle(f.needle, f.inTune, f.active);
      if (f.text) {
        showGauge({ note: sh(f.note) + f.octave, freq: f.freq, cents: f.needle, status: tunerStatus(f), reference: false, inTune: f.inTune }, true);
        setLive(f.string?.label ?? null);
      } else if (f.cleared) {
        showGauge({ note: '--', freq: 0, cents: 0, status: 'Escuchando… toca una cuerda', reference: false }, true);
        setNeedle(0, false, false);
        setLive(null);
      }
    }
    pushGraph();
    m.raf = requestAnimationFrame(loop);
  }, [setNeedle, showGauge, pushGraph]);

  const startMic = useCallback(async () => {
    if (micOnRef.current) return;
    if (!micAvailable()) { toast(tx('Micrófono no disponible en este navegador')); return; }
    const c = ensureAudio();
    if (!c) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      if (!alive.current) { stream.getTracks().forEach((tk) => tk.stop()); return; }
      const analyser = c.createAnalyser();
      analyser.fftSize = 4096;
      micSource(c, stream).connect(analyser);
      mic.current = { stream, analyser, buf: new Float32Array(analyser.fftSize), raf: 0 };
      tracker.current.reset();
      micOnRef.current = true;
      micRemember(store, true);
      setMicOn(true);
      setGauge((g) => ({ ...g, status: 'Escuchando… toca una cuerda' }));
      setNeedle(0, false, false);
      loop();
    } catch (e) {
      stopMic();
      const name = (e as { name?: string })?.name;
      if (name === 'NotAllowedError' || name === 'SecurityError') micRemember(store, false);
      toast(tx('Permiso de micrófono denegado'));
    }
  }, [loop, setNeedle, stopMic, store, toast, tx]);

  const toggleMic = () => {
    if (micOnRef.current) { stopMic(); showGauge({ note: '--', freq: 0, cents: 0, status: t('tunerReady'), reference: false }); return; }
    void startMic();
  };

  // Al entrar: si ya diste permiso, el micro se enciende solo; si no, se explica antes de pedirlo (micAutoStart).
  useEffect(() => {
    alive.current = true;
    void micAutoDecision(store).then((d) => {
      if (!alive.current || micOnRef.current) return;
      if (d === 'start') void startMic();
      else if (d === 'ask') setAskMic(true);
    });
    return () => { alive.current = false; stopMic(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- Controles ----
  const setTuning = (key: string) => {
    const k = parseTuning(key);
    setTuningState(k);
    store.writeText(LEGACY_KEYS.TUNING, k);
    setSelected(null);
  };
  const changeRef = (d: number) => {
    const v = Math.max(REF_MIN, Math.min(REF_MAX, refA + d));
    setRefA(v);
    store.writeText(LEGACY_KEYS.TUNER_REF, String(v));
  };
  const playString = (l: string, n: string, f: number) => {
    setSelected(l);
    playAcousticString(f, 1.35, 0, 0.16);
    showGauge({ note: show(n), freq: f, cents: 0, status: `Referencia: ${l} (${f.toFixed(1)} Hz). Activa el micrófono para afinar.`, reference: true });
  };

  const inTune = gauge.inTune ?? (!gauge.reference && gauge.freq > 0 && Math.abs(Math.max(-50, Math.min(50, gauge.cents))) <= 5);
  const r = Math.round(Math.max(-50, Math.min(50, gauge.cents)));
  const MODE_BTN_ON = 'py-1.5 rounded-xl text-[11px] font-extrabold bg-amber-600 text-white shadow-xs transition';
  const MODE_BTN_OFF = 'py-1.5 rounded-xl text-[11px] font-bold text-stone-700 hover:text-stone-950 transition';

  return (
    <div id="view-tuner" className="flex-1 flex flex-col bg-[#F7F4EE] view-neon-enter">
      <header className="app-bar bg-black text-white border-b border-zinc-800 px-3 lg:px-6 py-2.5 flex items-center justify-between">
        <button type="button" onClick={onBack} aria-label={tx('Volver')} title={tx('Volver')} className="w-8 h-8 rounded-lg bg-zinc-900 hover:bg-zinc-800 active:scale-95 flex items-center justify-center border border-zinc-700 text-xs transition"><i className="fa-solid fa-arrow-left" aria-hidden="true"></i></button>
        <div className="text-center">
          <h2 id="tuner-title" className="text-sm font-extrabold tracking-tight text-amber-300">{t('tunerTitle')}</h2>
          <p id="tuner-subtitle" className="text-[10px] text-zinc-400">{tx(`Referencia ${refA} Hz · Micrófono en vivo`)}</p>
        </div>
        <button type="button" onClick={toggleMic} id="tuner-mic-btn" aria-pressed={micOn} className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-95 text-zinc-950 font-extrabold text-xs shadow-[0_0_16px_rgb(var(--ac-400)/0.45)] transition">
          <i className="fa-solid fa-microphone mr-1" aria-hidden="true"></i><span id="tuner-mic-label">{micOn ? 'ON' : 'Mic'}</span>
        </button>
      </header>
      <div className="p-3.5 lg:p-6 space-y-3.5 lg:max-w-lg lg:mx-auto lg:w-full flex-1 overflow-y-auto">
        {/* mt-3.5: el mismo hueco que deja el anuncio oculto de la app actual */}
        <MicLevelMeter tx={tx} className="mt-3.5" />
        <div className="mt-3.5 grid grid-cols-3 gap-1.5 bg-white border border-[#E6DEC8] rounded-2xl p-1.5" role="group" aria-label={tx('Instrumento')}>
          {(['guitar', 'ukulele', 'chromatic'] as const).map((m) => (
            <button key={m} type="button" id={'tmode-' + m} aria-pressed={mode === m} onClick={() => setMode(m)} className={m === mode ? MODE_BTN_ON : MODE_BTN_OFF}>{t(m)}</button>
          ))}
        </div>

        <div id="tuner-display-card" className={`tuner-neon-card rounded-3xl border border-zinc-800 p-4 text-white ${inTune ? 'in-tune' : ''}`}>
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <div className="text-center">
              <div id="tuner-freq" className="font-mono text-2xl font-bold text-white leading-none">{gauge.freq > 0 ? gauge.freq.toFixed(1) : '0.0'}</div>
              <div className="text-[10px] font-bold tracking-widest text-zinc-400 mt-1">HZ</div>
            </div>
            <div id="tuner-note" aria-live="polite" className={`tuner-note-neon font-extrabold font-mono text-amber-300 leading-none tracking-tight text-6xl ${inTune ? 'in-tune' : ''}`}>
              {(() => { const m = /^(.*?)(-?\d+)?$/.exec(gauge.note || '--')!; return <>{m[1]}{m[2] && <sub className="text-2xl align-baseline ml-0.5">{m[2]}</sub>}</>; })()}
            </div>
            <div className="text-center">
              <div id="tuner-cents-badge" className={`font-mono text-2xl font-bold leading-none ${inTune ? 'text-emerald-300' : 'text-amber-200'}`}>
                {gauge.freq > 0 && !gauge.reference ? `${r > 0 ? '+' : ''}${r}` : '—'}
              </div>
              <div className="text-[10px] font-bold tracking-widest text-zinc-400 mt-1">CENTS</div>
            </div>
          </div>
          <div className="mt-1 flex items-center justify-between text-[10px] font-mono text-zinc-500 px-1">
            <span>−50</span><span id="tuner-mode-badge" className="px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-700 text-amber-300 font-bold font-sans">{t(mode)}</span><span>+50</span>
          </div>
          <canvas id="tuner-graph" ref={graph} aria-hidden="true" className="mt-1 w-full h-[34vh] min-h-[180px] max-h-[360px] rounded-2xl bg-zinc-900 border border-zinc-800"></canvas>
          <div className="mt-2 h-2 rounded-full bg-zinc-900 border border-zinc-800 overflow-hidden p-0.5">
            <div id="tuner-needle-bar" ref={bar} className="w-4 h-full rounded-full bg-amber-400" style={{ marginLeft: 'calc(50% - 8px)' }}></div>
          </div>
          <div id="tuner-status" className={inTune
            ? 'mt-3 text-center text-xs font-extrabold py-2 px-3 rounded-2xl bg-emerald-500/15 border border-emerald-400/50 text-emerald-300'
            : 'mt-3 text-center text-xs font-bold py-2 px-3 rounded-2xl bg-zinc-900/90 border border-zinc-800 text-amber-200'}>
            {inTune ? 'OK!' : tx(gauge.status)}
          </div>
        </div>

        <div id="tuner-strings-box" className="bg-white border border-[#E6DEC8] rounded-2xl p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span id="tuner-strings-title" className="text-xs font-extrabold text-stone-800">{t('refStrings')}</span>
            <span id="tuner-strings-hint" className="text-[11px] text-stone-400">{t('tapListen')}</span>
          </div>
          {mode === 'guitar' && (
            <div id="tuner-tuning-row" className="flex items-center gap-1.5">
              <i className="fa-solid fa-sliders text-amber-700 text-xs" aria-hidden="true"></i>
              <select id="tuner-tuning-select" aria-label={tx('Afinación')} value={tuning} onChange={(e) => setTuning(e.target.value)} className="flex-1 min-w-0 bg-[#F7F4EE] border border-[#E6DEC8] rounded-lg px-2 py-1.5 text-xs font-bold text-stone-800">
                {TUNING_OPTIONS.map(([k, label]) => <option key={k} value={k}>{tx(label)}</option>)}
              </select>
            </div>
          )}
          <div id="tuner-strings" className={strings.length === 4 ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-3 gap-2'}>
            {strings.map((s, i) => (
              <button key={s.l + i} type="button" data-l={s.l} onClick={() => playString(s.l, s.n, s.f)}
                className={`tuner-string-btn ${selected === s.l ? 'active-string' : ''} ${live === s.l ? 'tuner-live-string' : ''} py-2.5 px-2 rounded-xl bg-[#F7F4EE] hover:bg-amber-50 border border-[#E6DEC8] flex items-center justify-between transition`}>
                <span className="font-mono text-xs font-extrabold text-amber-800">
                  {strings.length === 6 && <span className="text-stone-400 font-bold mr-1">{6 - i}ª</span>}{show(s.n)}{s.l.replace(/^[A-G]#?/, '')}
                </span>
                <span className="text-[11px] font-bold text-stone-600">{s.f.toFixed(1)} Hz</span>
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between text-[11px] text-stone-500 pt-1">
            <span>{tx('Referencia La4')}</span>
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => changeRef(-1)} aria-label={tx('Bajar referencia')} className="w-6 h-6 rounded-lg bg-stone-100 hover:bg-stone-200 font-bold text-stone-700">-</button>
              <span id="tuner-ref-label" className="font-mono font-extrabold text-stone-800 w-14 text-center">{refA} Hz</span>
              <button type="button" onClick={() => changeRef(1)} aria-label={tx('Subir referencia')} className="w-6 h-6 rounded-lg bg-stone-100 hover:bg-stone-200 font-bold text-stone-700">+</button>
            </div>
          </div>
        </div>
      </div>
      {askMic && <MicPermissionPopup feature="tuner" onAllow={() => void startMic()} onClose={() => setAskMic(false)} />}
    </div>
  );
}
