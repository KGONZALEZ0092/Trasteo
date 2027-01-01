// «Riff jugable»: la tablatura corre hacia la línea de golpeo y el micrófono comprueba cada nota (afinación y tiempo).
// Sin micrófono se puede jugar pulsando al ritmo (toque en pantalla, espacio para pausar y cualquier otra tecla para golpear).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ensureAudio, playGameDrum, playKick } from '../../audio/synth';
import { playStrumEvents, stopGuitar } from '../../audio/guitar';
import { micSource } from '../../audio/micInput';
import { detectPitchMPM } from '../../features/tuner/pitch';
import { midiToFreq, parseRiff, type Riff } from '../../features/learn/riffs';
import { GAME_STARS_KEY, MIC_LATENCY_KEY, gradeFor, mergeStars, readMicLatency, readStars, type RoundResult } from '../../features/games/mastil';
import { usePrefs } from '../../state/prefs';

const OPEN = [40, 45, 50, 55, 59, 64];
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const LATIN = ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'];
/** Colores por cuerda, de la 6ª (E) a la 1ª (e). */
const STR_COLOR = ['#fb923c', '#a78bfa', '#38bdf8', '#34d399', '#fbbf24', '#f472b6'];
const STR_NAME = ['E', 'A', 'D', 'G', 'B', 'e'];
const WIN_GOOD = 0.13, WIN_PERFECT = 0.055;

interface GNote { i: number; t: number; dur: number; midis: number[]; pos: { string: number; fret: number }[]; bar: number; res: null | 'perfect' | 'good' | 'miss' }

export function RiffGame({ riff, onClose }: { riff: Riff; onClose(): void }) {
  const { tr, prefs, store, toast } = usePrefs();
  const { tx } = tr;
  const nn = useCallback((m: number) => (prefs.notation === 'latin' ? LATIN : NAMES)[((m % 12) + 12) % 12]! + Math.floor(m / 12 - 1), [prefs.notation]);
  const base = useMemo(() => parseRiff(riff.score).filter((n) => n.pos.length), [riff]);
  const totalBeats = useMemo(() => { const all = parseRiff(riff.score); const l = all[all.length - 1]; return l ? l.at + l.dur : 0; }, [riff]);
  const bars = Math.max(1, Math.ceil(totalBeats / riff.beats - 1e-6));

  const [speed, setSpeed] = useState(0.75);
  const [loopOn, setLoopOn] = useState(false);
  const [loopFrom, setLoopFrom] = useState(0);
  const [loopBars, setLoopBars] = useState(Math.min(2, bars));
  const lb = Math.max(1, Math.min(loopBars, bars)), lf = Math.min(loopFrom, bars - lb);
  const [guide, setGuide] = useState(true);
  const [backing, setBacking] = useState(true);
  const [running, setRunning] = useState(false);
  const [micOn, setMicOn] = useState(false);
  const [heard, setHeard] = useState<{ midi: number; cents: number } | null>(null);
  const [level, setLevel] = useState(0);
  const [lastOff, setLastOff] = useState<number | null>(null);
  const [next, setNext] = useState<GNote | null>(null);
  const [round, setRound] = useState<{ res: RoundResult; best: RoundResult; improved: boolean; score: number; combo: number } | null>(null);
  const [, setTick] = useState(0);
  const redraw = () => setTick((n) => n + 1);

  const spb = 60 / (riff.bpm * speed);
  // Estado del juego (fuera de React para el bucle de fotogramas).
  const G = useRef({ notes: [] as GNote[], t0: 0, pausedT: null as number | null, score: 0, combo: 0, best: 0, hits: 0, attempts: 0, nextBeat: 0, endT: 0, loopLen: 0, lap: 0 });
  const highway = useRef<HTMLDivElement>(null);
  const fx = useRef<HTMLDivElement>(null);
  const progFill = useRef<HTMLDivElement>(null);
  const progHead = useRef<HTMLDivElement>(null);
  const raf = useRef(0);
  const latency = readMicLatency(store.readText(MIC_LATENCY_KEY));
  const starKey = `riff|${riff.id}`;
  const bestHere = readStars(store.readText(GAME_STARS_KEY))[starKey];

  /** Notas de una vuelta: el riff entero o el tramo elegido (desplazadas para empezar en 0). */
  const lapNotes = useCallback((): { list: Omit<GNote, 'res' | 'i'>[]; lenBeats: number } => {
    if (!loopOn) return { list: base.map((n) => ({ t: n.at, dur: n.dur, midis: n.midis, pos: n.pos, bar: Math.floor(n.at / riff.beats + 1e-6) })), lenBeats: totalBeats };
    const a = lf * riff.beats, b = (lf + lb) * riff.beats;
    return { list: base.filter((n) => n.at >= a - 1e-6 && n.at < b - 1e-6).map((n) => ({ t: n.at - a, dur: n.dur, midis: n.midis, pos: n.pos, bar: Math.floor(n.at / riff.beats + 1e-6) })), lenBeats: b - a };
  }, [base, loopOn, lf, lb, riff.beats, totalBeats]);

  const ctxNow = () => ensureAudio()?.currentTime ?? performance.now() / 1000;
  const now = () => (G.current.pausedT ?? ctxNow() - G.current.t0);

  /** Prepara la partida: en modo tramo se encadenan vueltas sin fin; si no, una sola. */
  const build = () => {
    const g = G.current, { list, lenBeats } = lapNotes();
    const lapLen = lenBeats * spb;
    const laps = loopOn ? 40 : 1;
    g.notes = [];
    for (let l = 0; l < laps; l++) list.forEach((n) => g.notes.push({ ...n, i: g.notes.length, t: n.t * spb + l * lapLen, dur: n.dur * spb, res: null }));
    g.loopLen = lapLen; g.endT = loopOn ? Infinity : lapLen + 0.3;
    g.score = 0; g.combo = 0; g.best = 0; g.hits = 0; g.attempts = 0; g.lap = 0;
  };

  const scheduleGuide = (from: number) => {
    if (!guide) return;
    const evs = G.current.notes.filter((n) => n.t >= from - 0.01 && n.t < from + 60).flatMap((n) => n.pos.map((p) => ({ kind: 'string' as const, freq: midiToFreq(OPEN[p.string]! + p.fret), string: p.string, duration: Math.max(0.25, n.dur * 1.05), delay: Math.max(0, n.t - from) + 0.0, velocity: 0.55 })));
    void playStrumEvents(evs);
  };

  const popFx = (text: string, color: string) => {
    const el = fx.current; if (!el) return;
    const d = document.createElement('div');
    d.className = 'riff-pop absolute left-[30%] top-[18%] -translate-x-1/2 px-3 py-1 rounded-full border-2 font-extrabold text-sm tracking-wide pointer-events-none';
    d.style.cssText += `color:${color};border-color:${color};background:rgba(9,9,11,.85);box-shadow:0 0 16px ${color}66;transition:transform .5s ease-out,opacity .5s ease-out`;
    d.textContent = text; el.appendChild(d);
    requestAnimationFrame(() => { d.style.transform = 'translate(-50%,-22px)'; d.style.opacity = '0'; });
    setTimeout(() => d.remove(), 560);
  };

  const mult = () => (G.current.combo >= 30 ? 4 : G.current.combo >= 20 ? 3 : G.current.combo >= 10 ? 2 : 1);
  /** Golpe en el instante t (ya corregido el retraso); con midi, solo vale si es la nota (o su octava). */
  const judge = (t: number, midi: number | null) => {
    const g = G.current;
    const cand = g.notes.find((n) => !n.res && Math.abs(n.t - t) <= WIN_GOOD && (midi == null || n.midis.some((m) => m === midi || (m - midi) % 12 === 0)));
    if (!cand) return false;
    const off = t - cand.t, perfect = Math.abs(off) <= WIN_PERFECT;
    cand.res = perfect ? 'perfect' : 'good';
    g.hits++; g.attempts++; g.combo++; g.best = Math.max(g.best, g.combo);
    g.score += (perfect ? 100 : 50) * mult();
    setLastOff(off);
    popFx(perfect ? tx('¡PERFECTO!') : off < 0 ? tx('PRONTO') : tx('TARDE'), perfect ? '#34d399' : '#fbbf24');
    return true;
  };

  const render = () => {
    const el = highway.current; if (!el) return;
    const W = el.clientWidth || 360, H = el.clientHeight || 300;
    const hitX = Math.round(W * 0.3), pps = Math.max(110, 70 / spb * 1.2), top = 26, bottom = 30;
    const sy = (s: number) => top + (5 - s) * ((H - top - bottom) / 5);
    const t = now(), g = G.current;
    let h = '';
    for (let s = 0; s < 6; s++) h += `<div class="absolute left-0 right-0" style="top:${sy(s).toFixed(1)}px;height:${s < 3 ? 2 : 1.5}px;background:${STR_COLOR[s]}55"></div><div class="absolute left-1 text-[11px] font-extrabold" style="top:${(sy(s) - 8).toFixed(1)}px;color:${STR_COLOR[s]}">${STR_NAME[s]}</div>`;
    // Líneas de compás.
    const barDur = riff.beats * spb;
    for (let b = Math.floor((t - hitX / pps) / barDur); b * barDur <= t + (W - hitX) / pps; b++) {
      if (b < 0) continue;
      const x = hitX + (b * barDur - t) * pps;
      const realBar = loopOn ? lf + (b % lb) : b;
      h += `<div class="absolute" style="left:${x.toFixed(1)}px;top:${top - 6}px;bottom:${bottom - 8}px;width:1px;background:rgba(255,255,255,.14)"></div><div class="absolute text-[10px] font-bold text-zinc-500" style="left:${(x + 4).toFixed(1)}px;bottom:6px">${tx('compás')} ${realBar + 1}</div>`;
    }
    for (const n of g.notes) {
      const x = hitX + (n.t - t) * pps;
      if (x < -40 || x > W + 40) continue;
      for (const p of n.pos) {
        const c = STR_COLOR[p.string]!, y = sy(p.string);
        const tailW = Math.max(0, n.dur * pps - 26);
        if (!n.res && tailW > 4) h += `<div class="absolute rounded-full" style="left:${x.toFixed(1)}px;top:${(y - 3).toFixed(1)}px;width:${tailW.toFixed(1)}px;height:6px;background:${c}55"></div>`;
        const inZone = !n.res && Math.abs(n.t - t) <= WIN_GOOD;
        const st = n.res === 'miss' ? `border-color:#f43f5e;color:#f43f5e;opacity:.45` : n.res ? `border-color:#10b981;color:#10b981;opacity:.5` : `border-color:${c};color:${inZone ? '#09090b' : c};background:${inZone ? c : '#09090bdd'};box-shadow:0 0 ${inZone ? 22 : 12}px ${c}${inZone ? 'cc' : '66'}`;
        const label = n.res === 'miss' ? '✕' : n.res ? '✓' : String(p.fret);
        h += `<div class="absolute rounded-full border-[3px] flex items-center justify-center font-extrabold ${inZone ? 'text-lg' : 'text-base'}" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;width:${inZone ? 40 : 34}px;height:${inZone ? 40 : 34}px;transform:translate(-50%,-50%);${st}">${label}</div>`;
      }
    }
    if (t < 0) h += `<div class="absolute inset-0 flex items-center justify-center text-6xl font-extrabold text-amber-300" style="text-shadow:0 0 18px rgba(251,191,36,.8)">${Math.max(1, Math.ceil(-t / spb))}</div>`;
    el.innerHTML = `<div class="absolute" style="left:${hitX - 24}px;width:48px;top:${top - 14}px;bottom:${bottom - 12}px;background:linear-gradient(90deg,transparent,rgba(251,191,36,.08),transparent)"></div><div class="absolute rounded-full" style="left:${hitX - 2}px;width:4px;top:${top - 12}px;bottom:${bottom - 14}px;background:#fcd34d;box-shadow:0 0 14px #fbbf24"></div>` + h;
    // Progreso.
    const lapPos = g.loopLen ? (((t % g.loopLen) + g.loopLen) % g.loopLen) / g.loopLen : 0;
    const pos = loopOn ? (lf + lapPos * lb) / bars : Math.min(1, Math.max(0, t / (g.loopLen || 1)));
    const pct = `${(pos * 100).toFixed(1)}%`;
    if (progFill.current) progFill.current.style.width = pct;
    if (progHead.current) progHead.current.style.left = pct;
  };

  const stopAll = () => { cancelAnimationFrame(raf.current); stopGuitar(); };

  const finish = () => {
    stopAll(); setRunning(false);
    const g = G.current;
    const res = gradeFor(g.attempts ? Math.round((g.hits / g.attempts) * 100) : 0, false);
    const m = mergeStars(store.readText(GAME_STARS_KEY), starKey, res);
    if (m.improved && res.stars > 0) store.writeText(GAME_STARS_KEY, m.json);
    setRound({ res, best: m.best, improved: m.improved && res.stars > 0, score: g.score, combo: g.best });
  };

  const frame = () => {
    const g = G.current, t = now();
    // Fallos: la nota pasó la ventana sin tocarse.
    let changed = false;
    for (const n of g.notes) if (!n.res && n.t + WIN_GOOD < t) { n.res = 'miss'; g.attempts++; g.combo = 0; changed = true; }
    if (changed) popFx(tx('FALLO'), '#f43f5e');
    // Acompañamiento: bombo en el 1 y charles en cada pulso, programados un poco antes.
    if (backing) {
      const c = ensureAudio();
      while (c && g.nextBeat * spb < t + 0.2) {
        const bt = g.nextBeat * spb, delay = Math.max(0, bt - t);
        if (bt >= -spb * riff.beats && bt < g.endT) { if (((g.nextBeat % riff.beats) + riff.beats) % riff.beats === 0) playKick(delay, 0.5); playGameDrum('hihat', delay, bt < 0 ? 0.16 : 0.08); }
        g.nextBeat++;
      }
    }
    const nx = g.notes.find((n) => !n.res && n.t >= t - WIN_GOOD) ?? null;
    if ((nx?.i ?? -1) !== nextIdx.current) { nextIdx.current = nx?.i ?? -1; setNext(nx); }
    render();
    if (t > g.endT) { finish(); return; }
    if (changed || g.hits !== scoreSeen.current) { scoreSeen.current = g.hits; redraw(); }
    raf.current = requestAnimationFrame(frame);
  };
  const scoreSeen = useRef(0);
  const nextIdx = useRef(-1);

  const start = () => {
    const c = ensureAudio(); if (!c) return;
    setRound(null); setLastOff(null);
    const g = G.current;
    if (g.pausedT == null) { build(); g.pausedT = -riff.beats * spb; }
    const resumeAt = g.pausedT;
    g.t0 = c.currentTime - resumeAt; g.pausedT = null;
    g.nextBeat = Math.ceil(resumeAt / spb);
    scheduleGuide(Math.max(0, resumeAt));
    if (resumeAt < 0 && guide) { stopGuitar(); window.setTimeout(() => { if (G.current.pausedT == null) scheduleGuide(0); }, -resumeAt * 1000); }
    setRunning(true); redraw();
    cancelAnimationFrame(raf.current); raf.current = requestAnimationFrame(frame);
  };
  const pause = () => {
    const g = G.current; const t = now();
    // Al reanudar se vuelve un compás atrás, con cuenta, para entrar a tiempo.
    g.pausedT = Math.max(-riff.beats * spb, t - riff.beats * spb);
    stopAll(); setRunning(false); redraw();
  };
  const reset = () => { stopAll(); setRunning(false); G.current.pausedT = null; G.current.notes = []; setRound(null); setNext(null); nextIdx.current = -1; redraw(); requestAnimationFrame(render); };
  const toggle = () => (running ? pause() : start());
  // Cambiar velocidad, tramo, guía o acompañamiento reinicia la partida.
  useEffect(() => { reset(); }, [speed, loopOn, lf, lb, guide, backing]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { void playStrumEvents([]); render(); return () => { stopAll(); stopMic(); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- Micrófono: detecta la nota, su afinación y el ataque (para notas repetidas) ----
  const mic = useRef<{ stream: MediaStream; an: AnalyserNode; buf: Float32Array; raf: number } | null>(null);
  const stopMic = () => { const m = mic.current; if (m) { cancelAnimationFrame(m.raf); m.stream.getTracks().forEach((tk) => tk.stop()); } mic.current = null; setMicOn(false); setHeard(null); setLevel(0); };
  const startMic = async () => {
    const c = ensureAudio(); if (!c) return;
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); }
    catch { toast(tx('No se ha podido usar el micrófono')); return; }
    const an = c.createAnalyser(); an.fftSize = 4096; micSource(c, stream).connect(an);
    const m = { stream, an, buf: new Float32Array(an.fftSize), raf: 0 };
    mic.current = m; setMicOn(true);
    let armed = true, lastMidi: number | null = null, minRms = 1, hits = 0, cand: number | null = null, lvlT = 0;
    const loop = () => {
      if (mic.current !== m) return;
      an.getFloatTimeDomainData(m.buf);
      const det = detectPitchMPM(m.buf.subarray(m.buf.length - 2048), c.sampleRate, 70, 1100);
      const rms = det?.rms ?? 0;
      const ok = !!det && det.clarity > 0.85 && det.rms > 0.006;
      const f = ok ? 69 + 12 * Math.log2(det!.freq / 440) : null;
      const midi = f == null ? null : Math.round(f);
      const nowT = performance.now();
      if (nowT - lvlT > 80) { lvlT = nowT; setLevel(Math.min(100, Math.round(Math.sqrt(rms) * 260))); setHeard(midi == null ? null : { midi, cents: Math.round((f! - midi) * 100) }); }
      // Un ataque nuevo: tras silencio, al cambiar de nota o si el volumen vuelve a subir claramente.
      if (!ok) { armed = true; minRms = 1; hits = 0; cand = null; }
      else {
        minRms = Math.min(minRms, rms);
        if (midi !== lastMidi || rms > minRms * 1.8) armed = true;
        if (armed) {
          hits = midi === cand ? hits + 1 : 1; cand = midi;
          if (hits >= 2 && G.current.pausedT == null && running_.current) {
            const t = now() - latency - 0.02;
            if (judge(t, midi)) { armed = false; lastMidi = midi; minRms = rms; hits = 0; }
            else if (hits >= 6) { armed = false; lastMidi = midi; minRms = rms; }
          }
        }
      }
      m.raf = requestAnimationFrame(loop);
    };
    m.raf = requestAnimationFrame(loop);
  };
  const running_ = useRef(false); running_.current = running;

  // Sin micrófono: golpe manual (toque o tecla) que solo comprueba el tiempo.
  const tapHit = () => { if (!running || G.current.pausedT != null) return; if (!judge(now(), null)) { G.current.combo = 0; redraw(); } };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement)?.tagName || '')) return;
      if (e.code === 'Space') { e.preventDefault(); toggle(); } else if (e.code === 'Escape') onClose(); else if (/^(Key|Digit)/.test(e.code)) tapHit();
    };
    document.addEventListener('keydown', onKey); return () => document.removeEventListener('keydown', onKey);
  });

  const g = G.current;
  const pct = g.attempts ? Math.round((g.hits / g.attempts) * 100) : null;
  const liveStars = g.attempts >= 4 ? gradeFor(pct!, false).stars : (bestHere?.stars ?? 0);
  const inTune = heard ? Math.abs(heard.cents) <= 20 : false;
  const timing = lastOff == null ? '' : Math.abs(lastOff) <= WIN_PERFECT ? tx('a tiempo') : lastOff < 0 ? tx('pronto') : tx('tarde');
  const chip = (on: boolean, extra = '') => `px-3 py-1.5 rounded-xl border text-[12px] font-extrabold transition ${on ? 'bg-amber-400 text-zinc-950 border-amber-400' : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:bg-zinc-800'} ${extra}`;
  const card = 'bg-zinc-900/90 border border-zinc-800 rounded-2xl p-3';
  const cardTitle = 'text-[9px] tracking-[0.14em] font-extrabold text-zinc-500 uppercase mb-1.5';

  // Mini mástil con la posición de la próxima nota.
  const nextSvg = (() => {
    const p = next?.pos[0]; if (!p) return '';
    const first = p.fret <= 4 ? 0 : p.fret - 2, W = 200, H = 104, l = 22, tp = 14, fw = (W - l - 6) / 5, sh = (H - tp - 20) / 5;
    const y = (s: number) => tp + (5 - s) * sh;
    let s = '';
    for (let i = 0; i <= 5; i++) s += `<line x1="${l + i * fw}" x2="${l + i * fw}" y1="${tp}" y2="${H - 20}" stroke="${i === 0 && first === 0 ? '#e4e4e7' : '#52525b'}" stroke-width="${i === 0 && first === 0 ? 4 : 1}"/>`;
    for (let k = 0; k < 6; k++) s += `<line x1="${l}" x2="${W - 6}" y1="${y(k)}" y2="${y(k)}" stroke="#71717a" stroke-width="${0.7 + (5 - k) * 0.2}"/><text x="6" y="${y(k) + 3.5}" font-size="9" fill="#a1a1aa" font-weight="700">${STR_NAME[k]}</text>`;
    for (let i = 1; i <= 5; i++) if ((first + i) % 2 === 1) s += `<text x="${l + (i - 0.5) * fw}" y="${H - 6}" font-size="9" fill="#71717a" text-anchor="middle">${first + i}</text>`;
    for (const q of next!.pos) { const x = q.fret === 0 ? l - 10 : l + (q.fret - first - 0.5) * fw, c = STR_COLOR[q.string]; s += `<circle cx="${x}" cy="${y(q.string)}" r="9" fill="${c}" stroke="#fff" stroke-width="1.5"/><text x="${x}" y="${y(q.string) + 3.5}" font-size="10" text-anchor="middle" font-weight="800" fill="#09090b">${q.fret}</text>`; }
    return `<svg viewBox="0 0 ${W} ${H}" class="w-full h-auto">${s}</svg>`;
  })();

  return createPortal(
    <div id="riff-game" role="dialog" aria-label={tx('Riff jugable')} className="game-noselect fixed inset-0 z-[70] h-[100dvh] overflow-hidden flex flex-col text-white game-safe bg-zinc-950 bg-[radial-gradient(ellipse_at_50%_0%,#2a1d05_0%,#09090b_55%)]">
      <div className="flex-1 min-h-0 overflow-y-auto p-3 lg:px-6 space-y-2.5 max-w-5xl w-full mx-auto flex flex-col">
        <header className="flex items-start gap-2">
          <button type="button" onClick={onClose} aria-label={tx('Volver')} className="w-9 h-9 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center shrink-0"><i className="fa-solid fa-arrow-left" aria-hidden="true"></i></button>
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-extrabold truncate">{tx(riff.name)}</h2>
            <p className="text-[11px] text-zinc-400 truncate">{tx('Riff jugable')} · {tx('Nivel')} {riff.level} · {Math.round(riff.bpm * speed)} BPM · {tx(riff.origin.split(' · ').pop() || '')}</p>
          </div>
          <button type="button" id="riff-game-mic" onClick={() => (micOn ? stopMic() : void startMic())} aria-pressed={micOn} className={'px-3 py-2 rounded-xl font-extrabold text-[12px] shrink-0 ' + (micOn ? 'bg-amber-400 text-zinc-950' : 'bg-zinc-900 border border-zinc-700 text-amber-300')}>
            <i className="fa-solid fa-microphone mr-1" aria-hidden="true"></i>{micOn ? tx('Te escucho') : tx('Micro')}
          </button>
        </header>

        <div className="grid grid-cols-4 gap-1.5 text-center">
          <div className={card + ' !p-1.5'}><p className="text-[9px] tracking-widest uppercase text-zinc-500 font-extrabold">{tx('Puntos')}</p><span id="riff-score" className="text-lg font-extrabold font-mono">{g.score.toLocaleString()}</span></div>
          <div className={card + ' !p-1.5'}><p className="text-[9px] tracking-widest uppercase text-zinc-500 font-extrabold">{tx('Racha')}</p><span className="text-lg font-extrabold font-mono text-orange-400">{g.combo >= 5 ? '🔥 ' : ''}{g.combo}</span></div>
          <div className={card + ' !p-1.5'}><p className="text-[9px] tracking-widest uppercase text-zinc-500 font-extrabold">{tx('Precisión')}</p><span id="riff-acc" className="text-lg font-extrabold font-mono">{pct == null ? '—' : `${pct}%`}</span></div>
          <div className={card + ' !p-1.5'}><p className="text-[9px] tracking-widest uppercase text-zinc-500 font-extrabold">{tx('Estrellas')}</p><span className="text-lg font-extrabold text-amber-300">{'★'.repeat(liveStars)}<span className="text-zinc-600">{'★'.repeat(3 - liveStars)}</span></span></div>
        </div>

        <div className="relative h-7 mx-0.5" aria-hidden="true">
          <div className="absolute inset-x-0 top-[12px] h-1.5 rounded-full bg-zinc-800"></div>
          <div ref={progFill} className="absolute left-0 top-[12px] h-1.5 rounded-full bg-gradient-to-r from-amber-500 to-amber-300" style={{ width: '0%' }}></div>
          {loopOn && (
            <div id="riff-loop-range" className="absolute top-[5px] h-5 border-2 border-violet-400 rounded-lg bg-violet-400/10" style={{ left: `${(lf / bars) * 100}%`, width: `${(lb / bars) * 100}%` }}>
              <span className="absolute -top-2.5 left-2 px-1 bg-zinc-950 text-violet-300 text-[9px] font-extrabold tracking-widest whitespace-nowrap">{tx('REPETIR')} {lf + 1}–{lf + lb}</span>
            </div>
          )}
          <div ref={progHead} className="absolute top-[8px] w-[3px] h-[14px] -ml-px bg-white rounded shadow-[0_0_8px_#fff]" style={{ left: '0%' }}></div>
        </div>

        <div className="relative flex-1 min-h-[220px] lg:min-h-[280px] rounded-2xl bg-zinc-900/60 border border-zinc-800 overflow-hidden" onPointerDown={tapHit}>
          <div ref={highway} id="riff-highway" className="absolute inset-0"></div>
          <div ref={fx} className="absolute inset-0 pointer-events-none"></div>
          {!running && !round && (
            <div className="absolute inset-x-0 bottom-9 text-center text-[11px] text-zinc-400 px-4 pointer-events-none">{micOn ? tx('Toca cada nota cuando llegue a la línea amarilla') : tx('Sin micrófono: pulsa la pantalla al llegar cada nota a la línea')}</div>
          )}
          {round && (
            <div id="riff-result" className="absolute inset-0 z-10 bg-zinc-950/85 backdrop-blur-sm flex items-center justify-center p-3" onPointerDown={(e) => e.stopPropagation()}>
              <div className="text-center max-w-xs w-full">
                <p className="text-sm font-extrabold text-zinc-200">{tx('¡Riff terminado!')}</p>
                <div className={`text-6xl font-extrabold my-1 ${round.res.grade === 'S' ? 'text-fuchsia-400' : round.res.grade === 'A' ? 'text-emerald-400' : round.res.grade === 'B' ? 'text-sky-400' : 'text-amber-400'}`} style={{ textShadow: '0 0 18px currentColor' }}>{round.res.grade}</div>
                <div className="text-3xl tracking-widest text-amber-300">{'★'.repeat(round.res.stars)}<span className="text-zinc-600">{'★'.repeat(3 - round.res.stars)}</span></div>
                <p className="text-xs text-zinc-300 mt-1">{round.res.pct}% · {round.score} {tx('puntos')} · {tx('racha')} {round.combo}</p>
                {round.improved ? <p className="text-xs font-extrabold text-emerald-300 mt-1">{tx('¡Nueva mejor marca!')}</p>
                  : round.best.stars > 0 && <p className="text-[11px] text-zinc-400 mt-1">{tx('Tu mejor marca')}: {'★'.repeat(round.best.stars)} {round.best.grade} · {round.best.pct}%</p>}
                <div className="flex gap-2 mt-3">
                  <button type="button" id="riff-again" onClick={() => { G.current.pausedT = null; start(); }} className="flex-1 py-2 rounded-xl bg-emerald-500 text-zinc-950 font-extrabold text-xs"><i className="fa-solid fa-rotate-right mr-1" aria-hidden="true"></i>{tx('Otra vez')}</button>
                  <button type="button" onClick={() => setRound(null)} className="px-3 py-2 rounded-xl bg-zinc-800 text-zinc-200 font-bold text-xs">{tx('Cerrar')}</button>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div id="riff-heard" className={card}>
            <p className={cardTitle}>{tx('Lo que oigo')}</p>
            {micOn ? (
              <div className="flex items-center gap-2.5">
                <span className="text-3xl font-mono font-extrabold text-emerald-400 [text-shadow:0_0_12px_rgba(52,211,153,.6)] w-16 shrink-0">{heard ? nn(heard.midi) : '--'}</span>
                <div className="flex-1 min-w-0">
                  <div className="relative h-2 rounded-full bg-gradient-to-r from-rose-500/60 via-emerald-500/70 to-rose-500/60">
                    {heard && <div className="absolute -top-1 w-[3px] h-4 bg-white rounded" style={{ left: `${50 + Math.max(-50, Math.min(50, heard.cents))}%` }}></div>}
                  </div>
                  <p className="text-[11px] text-zinc-300 mt-1 truncate">{heard ? (inTune ? tx('Afinada') : heard.cents > 0 ? tx('Un poco alta') : tx('Un poco baja')) : tx('Toca tu guitarra')}{timing && ` · ${timing}`}</p>
                </div>
              </div>
            ) : (
              <button type="button" onClick={() => void startMic()} className="text-left text-[11px] text-zinc-300 leading-snug"><i className="fa-solid fa-microphone text-amber-400 mr-1" aria-hidden="true"></i>{tx('Activa el micrófono para que compruebe cada nota')}</button>
            )}
            {micOn && <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden mt-2"><div className="h-full bg-gradient-to-r from-emerald-500 to-lime-400 transition-[width] duration-75" style={{ width: `${level}%` }}></div></div>}
          </div>
          <div id="riff-next" className={card}>
            <p className={cardTitle}>{tx('Siguiente')}{next ? `: ${next.midis.map(nn).join(' + ')} (${tx('cuerda')} ${6 - next.pos[0]!.string})` : ''}</p>
            {next ? <div className="max-w-[220px]" dangerouslySetInnerHTML={{ __html: nextSvg }} /> : <p className="text-[11px] text-zinc-500">{tx('Pulsa Empezar')}</p>}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {[0.5, 0.75, 1].map((f) => <button key={f} type="button" id={`riff-speed-${f * 100}`} onClick={() => setSpeed(f)} aria-pressed={speed === f} className={chip(speed === f)}>{f * 100}%</button>)}
          <button type="button" id="riff-loop" onClick={() => setLoopOn((v) => !v)} aria-pressed={loopOn} className={chip(false, loopOn ? '!bg-violet-500/15 !text-violet-200 !border-violet-400' : '')}><i className="fa-solid fa-repeat mr-1" aria-hidden="true"></i>{tx('Tramo')}</button>
          <button type="button" id="riff-backing" onClick={() => setBacking((v) => !v)} aria-pressed={backing} className={chip(backing)}><i className="fa-solid fa-drum mr-1" aria-hidden="true"></i>{tx('Acomp.')}</button>
          <button type="button" id="riff-guide" onClick={() => setGuide((v) => !v)} aria-pressed={guide} title={tx('La guitarra toca el riff contigo')} className={chip(guide)}><i className="fa-solid fa-guitar mr-1" aria-hidden="true"></i>{tx('Guía')}</button>
        </div>
        {loopOn && (
          <div className="flex items-center gap-1.5 text-[12px] text-zinc-400">
            <span>{tx('Tramo')}:</span>
            <select id="riff-loop-from" value={lf} onChange={(e) => setLoopFrom(Number(e.target.value))} aria-label={tx('Desde el compás')} className="bg-zinc-900 border border-zinc-800 text-white rounded-lg px-1.5 py-1 font-bold">
              {Array.from({ length: bars - lb + 1 }, (_, i) => <option key={i} value={i}>{tx('desde')} {i + 1}</option>)}
            </select>
            <select id="riff-loop-bars" value={lb} onChange={(e) => setLoopBars(Number(e.target.value))} aria-label={tx('Compases del tramo')} className="bg-zinc-900 border border-zinc-800 text-white rounded-lg px-1.5 py-1 font-bold">
              {[1, 2, 4].filter((n) => n <= bars).map((n) => <option key={n} value={n}>{n} {tx(n === 1 ? 'compás' : 'compases')}</option>)}
            </select>
          </div>
        )}

        <div className="flex items-center gap-1.5 pb-1">
          <button type="button" id="riff-game-toggle" onClick={toggle} className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-emerald-400 hover:brightness-110 active:scale-95 text-zinc-950 font-extrabold text-sm shadow-[0_0_22px_rgba(16,185,129,.35)] transition">
            <i className={`fa-solid ${running ? 'fa-pause' : 'fa-play'} mr-1.5`} aria-hidden="true"></i>{running ? tx('Pausa') : G.current.pausedT != null ? tx('Seguir') : tx('Empezar')}
          </button>
          <button type="button" onClick={reset} aria-label={tx('Reiniciar')} title={tx('Reiniciar')} className="w-12 py-3 rounded-2xl bg-zinc-900 border border-zinc-800 text-zinc-300 text-sm"><i className="fa-solid fa-rotate-left" aria-hidden="true"></i></button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
