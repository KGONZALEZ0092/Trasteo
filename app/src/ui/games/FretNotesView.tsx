// Juego «Notas del mástil»: aprende dónde está cada nota. Seis modos (¿Qué nota es?, Encuéntrala, Octavas, De oído,
// A tempo e Intervalos), rondas de 60 segundos con racha y récord. Se responde tocando la pantalla o la guitarra
// (micrófono). Guarda aciertos y fallos por posición para el mapa de calor y las notas débiles.
import { RotateHint } from './RotateHint';
import { useFx3d } from '../../features/games/fx3d';
import { MicSwitch } from '../controls';
import { useEffect, useMemo, useRef, useState } from 'react';
import { usePrefs } from '../../state/prefs';
import { ensureAudio } from '../../audio/synth';
import { playStrumEvents } from '../../audio/guitar';
import { recordGameScore } from '../../features/games/scores';
import { bumpPracticeHistory } from '../../features/learn/learn';
import { track } from '../../features/analytics/usage';
import {
  NOTE_NAMES, OPEN_MIDI, RANGE_FRETS, FRET_MODES, FRET_MODE_IDS, TEMPO_BEATS, TEMPO_START, takeFretNotesPreset, candidates, isNatural, nextQuestion, noteAt, pointsFor,
  midiAt, positionsOf, octaveGoal, pickInterval, intervalName, micMatches, allMidisOf, tempoAfter, addStat, missRate, weakNotes, loadStats, saveStats,
  type FretMode, type FretRange, type FretSettings, type FretStats, type Pos,
} from '../../features/games/fretNotes';
import { micSource } from '../../audio/micInput';
import { detectPitchMPM } from '../../features/tuner/pitch';
import { audio as percAudio, playPerc } from '../../features/games/percussion';
import { MicLevelMeter } from '../common/MicLevelMeter';
import { PercHeader } from './PercKit';
import { newSeed, takeChallenge, type Challenge } from '../../features/games/challenge';
import { rng, seedFrom } from '../../features/games/percussion';
import { ChallengeBanner, ChallengeOutcome, ChallengeShare } from './ChallengeKit';

const cfgOf = (s: FretSettings) => `${s.mode}|${s.range}|${s.strings.join('')}|${s.naturals ? 1 : 0}`;
function settingsFromCfg(cfg: string): FretSettings | null {
  const [mode, range, st, nat] = cfg.split('|');
  const strings = [...(st ?? '')].map(Number).filter((n) => n >= 0 && n <= 5);
  if (!FRET_MODE_IDS.includes(mode as FretMode) || !['low', 'mid', 'all'].includes(range!) || !strings.length) return null;
  return { mode: mode as FretMode, range: range as FretRange, strings: [...new Set(strings)].sort(), naturals: nat === '1' };
}

const LATIN: Record<string, string> = { C: 'Do', 'C#': 'Do#', D: 'Re', 'D#': 'Re#', E: 'Mi', F: 'Fa', 'F#': 'Fa#', G: 'Sol', 'G#': 'Sol#', A: 'La', 'A#': 'La#', B: 'Si' };
const ROUND_SEC = 60;
const KEY = 'trasteo_fretnotes_v1';
type Phase = 'idle' | 'play' | 'done';

const loadSettings = (): FretSettings => {
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && Array.isArray(s.strings) && s.strings.length) return s; } catch { /* nada */ }
  return { mode: 'name', range: 'low', strings: [0, 1, 2, 3, 4, 5], naturals: true };
};

function playPos(p: Pos) {
  if (!ensureAudio()) return;
  void playStrumEvents([{ kind: 'string', freq: 440 * Math.pow(2, (OPEN_MIDI[p.string]! + p.fret - 69) / 12), string: p.string, duration: 1, delay: 0.02, velocity: 0.8 }]);
}

function Board({ range, target, marks, onTap, strings, focus, heat, targetLabel }: { range: FretRange; target: Pos | null; marks: { p: Pos; ok: boolean }[]; onTap?(p: Pos): void; strings: number[]; focus?: number; heat?: (p: Pos) => number | null; targetLabel?: string }) {
  const [lo, hi0] = RANGE_FRETS[range];
  const hi = Math.max(hi0, lo + 3);
  const first = lo === 0 ? 0 : lo;
  const count = hi - first + 1;
  const W = 360, H = 170, left = 26, top = 12, bottom = 22, fw = (W - left - 6) / count, sh = (H - top - bottom) / 5;
  const sy = (s: number) => top + (5 - s) * sh;
  const fx = (f: number) => (f === 0 ? left - 12 : left + (f - first - 0.5) * fw);
  return (
    <div className="fb-3d"><svg viewBox={`0 0 ${W} ${H}`} className="fb w-full h-auto select-none touch-manipulation" role="img" aria-label="Mástil">
      <rect x={left} y={top} width={W - left - 6} height={H - top - bottom} rx="6" fill="#30343C" />
      {Array.from({ length: count + 1 }, (_, i) => <line key={i} x1={left + i * fw} x2={left + i * fw} y1={top} y2={H - bottom} stroke={i === 0 && first === 0 ? '#F3F4F6' : '#6B727E'} strokeWidth={i === 0 && first === 0 ? 4 : 1.3} />)}
      {[3, 5, 7, 9].filter((f) => f >= first + (first ? 0 : 1) && f <= hi).map((f) => <circle key={f} cx={fx(f)} cy={(top + H - bottom) / 2} r="4.5" className="fb-in" />)}
      {hi >= 12 && 12 >= first && [1.5, 3.5].map((k) => <circle key={k} cx={fx(12)} cy={top + k * sh} r="4.5" className="fb-in" />)}
      {Array.from({ length: 6 }, (_, s) => <line key={s} x1={left} x2={W - 6} y1={sy(s)} y2={sy(s)} stroke={focus === s ? 'rgb(var(--ac-400))' : focus == null && strings.includes(s) ? '#D5D9DF' : '#565D68'} strokeWidth={(focus === s ? 1.6 : 0.7) + (5 - s) * 0.3} />)}
      {heat && Array.from({ length: 6 }, (_, s) => Array.from({ length: hi0 - lo + 1 }, (_, i) => lo + i).map((f) => {
        const h = heat({ string: s, fret: f });
        if (h == null) return null;
        const col = h <= 0.15 ? '#10b981' : h <= 0.4 ? '#f59e0b' : '#f43f5e';
        return <rect key={`h${s}-${f}`} data-heat={`${s}-${f}`} x={f === 0 ? 2 : fx(f) - fw / 2 + 2} y={sy(s) - sh / 2 + 2} width={(f === 0 ? left - 4 : fw - 4)} height={sh - 4} rx="3" fill={col} opacity={0.3 + 0.5 * Math.min(1, Math.max(h, 0.2))} pointerEvents="none" />;
      }))}
      {['E', 'A', 'D', 'G', 'B', 'e'].map((n, s) => <text key={n} x={6} y={sy(s) + 4} fontSize="10" fill="#a8a29e" fontWeight="700">{n}</text>)}
      {Array.from({ length: count }, (_, i) => first + i).filter((f) => f > 0).map((f) => <text key={f} x={fx(f)} y={H - 6} fontSize="10" textAnchor="middle" fill="#a8a29e">{f}</text>)}
      {onTap && (focus != null ? [focus] : strings).flatMap((s) => Array.from({ length: hi0 - lo + 1 }, (_, i) => lo + i).map((f) => (
        <rect key={`${s}-${f}`} data-pos={`${s}-${f}`} x={f === 0 ? 0 : fx(f) - fw / 2} y={sy(s) - sh / 2} width={f === 0 ? left : fw} height={sh} fill="transparent" onPointerDown={() => onTap({ string: s, fret: f })} style={{ cursor: 'pointer' }} />
      )))}
      {marks.map((m, i) => <circle key={i} cx={fx(m.p.fret)} cy={sy(m.p.string)} r="10" fill={m.ok ? '#10b981' : '#f43f5e'} opacity="0.9" pointerEvents="none" />)}
      {target && <g pointerEvents="none"><circle cx={fx(target.fret)} cy={sy(target.string)} r="15" className="fb-h1" /><circle cx={fx(target.fret)} cy={sy(target.string)} r="11" className="fb-nt fretnote-pulse" /><text x={fx(target.fret)} y={sy(target.string) + 4} fontSize="11" textAnchor="middle" fontWeight="900" fill="#1c1917">{targetLabel ?? '?'}</text></g>}
    </svg></div>
  );
}

interface Q { pos: Pos; semis?: number }
const IGNORE_AFTER_PLAY = 1.4; // s sin escuchar el micrófono tras sonar una nota de la app

export function FretNotesView({ onBack }: { onBack(): void }) {
  const { tr, store, prefs, toast } = usePrefs();
  const { tx } = tr;
  const latin = prefs.notation === 'latin';
  const nm = (n: number) => (latin ? LATIN[NOTE_NAMES[n]!]! : NOTE_NAMES[n]!);
  const challenge = useRef<Challenge | null>(takeChallenge('notas'));
  const fixed = useRef(takeFretNotesPreset());
  const [set, setSet] = useState<FretSettings>(() => fixed.current || (challenge.current && settingsFromCfg(challenge.current.cfg)) || loadSettings());
  const [phase, setPhase] = useState<Phase>('idle');
  const [q, setQ] = useState<Q | null>(null);
  const [left, setLeft] = useState(ROUND_SEC);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(0);
  const [hits, setHits] = useState(0);
  const [tries, setTries] = useState(0);
  const [marks, setMarks] = useState<{ p: Pos; ok: boolean }[]>([]);
  const [found, setFound] = useState<Pos[]>([]);
  const [fb, setFb] = useState<{ ok: boolean; text: string } | null>(null);
  const [bpm, setBpm] = useState(TEMPO_START);
  const [beat, setBeat] = useState(-1);
  const [heard, setHeard] = useState<number | null>(null);
  const [micOn, setMicOn] = useState(false);
  const [stats, setStats] = useState<FretStats>(loadStats);
  const [showHeat, setShowHeat] = useState(false);
  const [record, setRecord] = useState(() => Number(store.readScores().notasScore) || 0);
  const R = useRef({
    asked: 0, misses: {} as Record<number, number>, timer: 0, wait: false, rand: Math.random as () => number, seed: '',
    q: null as Q | null, found: [] as Pos[], foundMidis: [] as number[], streak: 0, bpm: TEMPO_START, deadline: 0, nextClick: 0, clickN: 0, metro: 0,
    ignoreUntil: 0, stats: loadStats(),
  });
  const mic = useRef<{ stream: MediaStream; an: AnalyserNode; buf: Float32Array; raf: number; hits: number; last: number | null; locked: boolean; minRms: number } | null>(null);
  const mode = set.mode;
  const tapMode = mode !== 'name';

  useEffect(() => { if (fixed.current) return; try { localStorage.setItem(KEY, JSON.stringify(set)); } catch { /* sin espacio */ } }, [set]);
  const stopMic = () => { const m = mic.current; if (m) { cancelAnimationFrame(m.raf); m.stream.getTracks().forEach((t) => t.stop()); } mic.current = null; setMicOn(false); setHeard(null); };
  const stopAll = () => { clearInterval(R.current.timer); clearInterval(R.current.metro); stopMic(); };
  useEffect(() => () => stopAll(), []); // eslint-disable-line react-hooks/exhaustive-deps
  const pool = useMemo(() => candidates(set).length, [set]);

  const sound = (p: Pos) => { playPos(p); const c = ensureAudio(); if (c) R.current.ignoreUntil = c.currentTime + IGNORE_AFTER_PLAY; };
  const ask = (prev: Pos | null) => {
    const X = R.current;
    const pos = nextQuestion(set, prev, challenge.current ? {} : X.misses, X.rand);
    const nq: Q = { pos, semis: mode === 'interval' ? pickInterval(set.naturals, X.rand) : undefined };
    X.q = nq; X.found = []; X.foundMidis = []; setFound([]);
    setQ(nq); setMarks([]); X.asked = performance.now(); X.wait = false;
    if (mode === 'ear') window.setTimeout(() => sound(pos), 250);
    if (mode === 'tempo') X.deadline = (percAudio()?.currentTime ?? 0) + (TEMPO_BEATS * 60) / X.bpm + 0.15;
  };

  // Lo que se espera en cada modo.
  const targetNote = (x: Q) => (x.semis != null ? (noteAt(x.pos) + x.semis) % 12 : noteAt(x.pos));
  const listening = () => !!mic.current;
  const goal = (x: Q) => (mode === 'octaves' ? octaveGoal(noteAt(x.pos), set, listening()) : 1);
  const tapOk = (x: Q, p: Pos): boolean => {
    if (noteAt(p) !== targetNote(x)) return false;
    if (mode === 'find' || mode === 'tempo') return p.string === x.pos.string;
    if (mode === 'interval') return !(p.string === x.pos.string && p.fret === x.pos.fret);
    return true;
  };
  const micWanted = (x: Q): number[] => {
    if (mode === 'name') return [midiAt(x.pos)];
    if (mode === 'find' || mode === 'tempo') return positionsOf(noteAt(x.pos), set, [x.pos.string]).map(midiAt);
    if (mode === 'interval') return x.semis === 12 ? [midiAt(x.pos) + 12, midiAt(x.pos) - 12] : allMidisOf(targetNote(x));
    return allMidisOf(targetNote(x));
  };

  const record1 = (x: Q, ok: boolean) => { const st = addStat(R.current.stats, mode === 'name' || mode === 'find' || mode === 'tempo' ? x.pos : null, targetNote(x), ok); R.current.stats = st; setStats(st); saveStats(st); };
  const answer = (ok: boolean, shown: Pos | null, late = false) => {
    const X = R.current; const x = X.q;
    if (!x || X.wait) return;
    X.wait = true;
    const ms = performance.now() - X.asked;
    setTries((t) => t + 1);
    record1(x, ok);
    if (shown && !listening()) playPos(shown);
    const n = targetNote(x);
    if (ok) {
      const ns = X.streak + 1; X.streak = ns; setStreak(ns); setBest((b) => Math.max(b, ns)); setHits((h) => h + 1);
      setScore((sc) => sc + pointsFor(ns - 1, ms) + (mode === 'octaves' ? 10 : 0) + (mode === 'tempo' ? Math.round(X.bpm / 10) : 0));
      if (mode === 'tempo') { const nb = tempoAfter(X.bpm, ns); if (nb !== X.bpm) { X.bpm = nb; setBpm(nb); toast(`${tx('Tempo')}: ${nb} BPM`); } }
      setFb({ ok: true, text: `${tx('¡Bien!')} ${nm(n)}` });
      window.setTimeout(() => ask(x.pos), mode === 'tempo' ? 120 : 450);
    } else {
      X.streak = 0; setStreak(0);
      X.misses[n] = (X.misses[n] ?? 0) + 1;
      setFb({ ok: false, text: late ? `${tx('¡Tarde!')} ${tx('Era')} ${nm(n)}` : `${tx('Era')} ${nm(n)}` });
      const show = mode === 'find' || mode === 'tempo' ? positionsOf(n, set, [x.pos.string]) : positionsOf(n, set);
      setMarks((m) => [...m.filter((k) => !k.ok), ...show.map((p) => ({ p, ok: true }))]);
      window.setTimeout(() => ask(x.pos), mode === 'tempo' ? 900 : 1300);
    }
  };
  // Octavas: suma sitios hasta llegar a la meta.
  const addFound = (x: Q, p: Pos | null, midi: number | null) => {
    const X = R.current;
    if (p) { if (X.found.some((f) => f.string === p.string && f.fret === p.fret)) return; X.found = [...X.found, p]; setFound(X.found); setMarks((m) => [...m, { p, ok: true }]); playPos(p); }
    if (midi != null) { if (X.foundMidis.includes(midi)) return; X.foundMidis = [...X.foundMidis, midi]; setFound(X.foundMidis.map((m) => positionsOf(noteAt(x.pos), set).find((pp) => midiAt(pp) === m) ?? x.pos)); }
    const n = listening() ? X.foundMidis.length : X.found.length;
    if (n >= goal(x)) answer(true, null);
    else setFb({ ok: true, text: `${n}/${goal(x)}` });
  };

  const onName = (n: number) => { const x = R.current.q; if (x && mode === 'name' && !micOn) answer(n === noteAt(x.pos), x.pos); };
  const onTap = (p: Pos) => {
    const X = R.current; const x = X.q;
    if (!x || !tapMode || X.wait || micOn) return;
    const ok = tapOk(x, p);
    if (mode === 'octaves') { if (ok) addFound(x, p, null); else { setMarks((m) => [...m, { p, ok: false }]); answer(false, p); } return; }
    setMarks([{ p, ok }]);
    answer(ok, p);
  };

  // ---- Micrófono: la nota estable (3 lecturas iguales) cuenta como respuesta; espera a que se apague o se vuelva a atacar.
  const startMic = async (): Promise<boolean> => {
    const c = ensureAudio(); if (!c) return false;
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); }
    catch { toast(tx('No se ha podido usar el micrófono')); return false; }
    const an = c.createAnalyser(); an.fftSize = 4096; micSource(c, stream).connect(an);
    const m = { stream, an, buf: new Float32Array(an.fftSize), raf: 0, hits: 0, last: null as number | null, locked: false, minRms: 1 };
    mic.current = m; setMicOn(true);
    const loop = () => {
      if (mic.current !== m) return;
      an.getFloatTimeDomainData(m.buf);
      const det = detectPitchMPM(m.buf.subarray(m.buf.length - 2048), c.sampleRate, 70, 1100);
      const ok = det && det.clarity > 0.85 && det.rms > 0.006;
      const midi = ok ? Math.round(69 + 12 * Math.log2(det!.freq / 440)) : null;
      setHeard(midi);
      if (m.locked) { if (!ok) m.locked = false; else { m.minRms = Math.min(m.minRms, det!.rms); if (det!.rms > m.minRms * 1.8) m.locked = false; } }
      const X = R.current; const x = X.q;
      if (!m.locked && midi != null && x && !X.wait && c.currentTime > X.ignoreUntil) {
        if (midi === m.last) m.hits++; else { m.hits = 1; m.last = midi; }
        if (m.hits >= 3) {
          m.hits = 0; m.locked = true; m.minRms = det!.rms;
          const want = micWanted(x);
          if (mode === 'octaves') { if (micMatches(midi, want) && !X.foundMidis.includes(midi)) addFound(x, null, midi); }
          else if (micMatches(midi, want)) answer(true, null);
          else answer(false, null);
        }
      } else if (midi == null) m.hits = 0;
      m.raf = requestAnimationFrame(loop);
    };
    m.raf = requestAnimationFrame(loop);
    return true;
  };

  // ---- A tempo: metrónomo y límite de tiempo por nota.
  const startMetro = () => {
    const c = percAudio(); if (!c) return;
    const X = R.current; X.nextClick = c.currentTime + 0.1; X.clickN = 0;
    clearInterval(X.metro);
    X.metro = window.setInterval(() => {
      while (X.nextClick < c.currentTime + 0.12) {
        const k = X.clickN % TEMPO_BEATS; playPerc(c, X.nextClick, k === 0 ? 'accent' : 'click', k === 0 ? 1.2 : 0.8);
        const ms = Math.max(0, (X.nextClick - c.currentTime) * 1000); window.setTimeout(() => setBeat(k), ms);
        X.clickN++; X.nextClick += 60 / X.bpm;
      }
      if (X.q && !X.wait && X.deadline && c.currentTime > X.deadline) answer(false, null, true);
    }, 25);
  };

  const start = async () => {
    if (!pool) { toast(tx('Elige al menos una cuerda')); return; }
    ensureAudio(); track('game', 'notas');
    if (set.mic && !mic.current && !(await startMic())) setSet((s0) => ({ ...s0, mic: false }));
    const X = R.current;
    setScore(0); setStreak(0); setBest(0); setHits(0); setTries(0); setFb(null); X.misses = {}; X.streak = 0; X.bpm = TEMPO_START; setBpm(TEMPO_START);
    X.seed = challenge.current?.seed ?? newSeed(); X.rand = rng(seedFrom('notas-' + X.seed));
    setLeft(ROUND_SEC); setPhase('play'); ask(null);
    if (mode === 'tempo') startMetro();
    clearInterval(X.timer);
    const t0 = Date.now();
    X.timer = window.setInterval(() => {
      const l = Math.max(0, ROUND_SEC - Math.floor((Date.now() - t0) / 1000)); setLeft(l);
      if (l === 0) { clearInterval(X.timer); clearInterval(X.metro); X.q = null; setBeat(-1); setPhase('done'); }
    }, 250);
  };
  useEffect(() => {
    if (phase !== 'done') return;
    setQ(null); setMarks([]); stopMic();
    if (recordGameScore(store, 'notas', score, best, mode)) { setRecord(score); if (score > 0) toast(tx('¡Nuevo récord!')); }
    bumpPracticeHistory(store, 'min', 1);
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const notesToShow = Array.from({ length: 12 }, (_, i) => i).filter((n) => !set.naturals || isNatural(n));
  const pct = tries ? Math.round((hits / tries) * 100) : 0;
  const chip = (on: boolean) => `px-2.5 py-1.5 rounded-lg text-[11px] font-bold border ${on ? 'bg-amber-500 border-amber-500 text-zinc-950' : 'bg-zinc-900 border-zinc-700 text-zinc-300'}`;
  const weak = weakNotes(stats);
  const hasStats = Object.keys(stats.pos).length > 0;
  const modeInfo = FRET_MODES.find(([m]) => m === mode)!;
  const STR = (s0: number) => `${6 - s0}ª`;

  // Enunciado de la pregunta.
  const prompt = (() => {
    if (!q) return null;
    const n = targetNote(q);
    const big = (t: string) => <span id="fn-target" className="text-3xl font-black text-amber-400">{t}</span>;
    const small = (t: string) => <span className="text-[11px] text-zinc-400"> {t} </span>;
    if (mode === 'name') return micOn ? <>{small(tx('Toca en tu guitarra la nota marcada'))}</> : null;
    if (mode === 'find' || mode === 'tempo') return <>{small(tx('Toca un'))}{big(nm(n))}{small(`${tx('en la')} ${STR(q.pos.string)} ${tx('cuerda')}`)}</>;
    if (mode === 'octaves') return <>{small(tx('Encuentra'))}{big(nm(n))}{small(`${tx('en')} ${goal(q)} ${tx('sitios')} · ${(micOn ? R.current.foundMidis.length : found.length)}/${goal(q)}`)}</>;
    if (mode === 'ear') return <>{small(tx('¿Qué nota suena? Búscala en el mástil'))}<button type="button" id="fn-replay" onClick={() => sound(q.pos)} className="ml-1 px-2 py-1 rounded-lg bg-zinc-800 text-xs font-bold"><i className="fa-solid fa-volume-high mr-1" aria-hidden="true"></i>{tx('Repetir')}</button></>;
    return <>{small(`${tx('Desde')} ${nm(noteAt(q.pos))}, ${tx('busca la')}`)}{big(tx(intervalName(q.semis!)))}</>;
  })();

  const { fx: fx3 } = useFx3d();
  return (
    <div id="view-fretnotes" data-fx={fx3} className="game-noselect fixed inset-0 z-40 h-[100dvh] overflow-hidden bg-zinc-950 text-white flex flex-col select-none game-safe">
      <RotateHint tx={tx} />
      <PercHeader title="Notas del mástil" sub="Aprende dónde está cada nota" onBack={() => { stopAll(); onBack(); }} tx={tx}
        right={<><span className="text-[10px] text-zinc-400 whitespace-nowrap">{tx('Récord')}: <b className="text-amber-400">{record}</b></span><MicSwitch id="fn-input-mic" on={!!set.mic} disabled={phase === 'play' || !!challenge.current || !!fixed.current} onChange={() => setSet({ ...set, mic: !set.mic })} label={tx('Con mi guitarra')} /></>} />
      <div className="flex-1 overflow-y-auto px-3 py-3 max-w-2xl w-full mx-auto flex flex-col gap-3">
        {challenge.current && phase !== 'done' && <ChallengeBanner c={challenge.current} tx={tx} />}
        {phase !== 'play' && !challenge.current && !fixed.current && (
          <div className="space-y-2.5">
            <div id="fn-modes" className="grid grid-cols-3 gap-1.5">
              {FRET_MODES.map(([m, label, , icon]) => (
                <button key={m} type="button" id={`fn-mode-${m}`} aria-pressed={mode === m} className={chip(mode === m)} onClick={() => setSet({ ...set, mode: m })}>
                  <i className={`fa-solid ${icon} mr-1`} aria-hidden="true"></i>{tx(label)}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-zinc-400 -mt-1">{tx(modeInfo[2])}</p>
            <div className="flex gap-1.5">
              {([['low', 'Trastes 0–5'], ['mid', 'Trastes 5–12'], ['all', 'Todo (0–12)']] as [FretRange, string][]).map(([r, l]) => <button key={r} type="button" className={`flex-1 ${chip(set.range === r)}`} onClick={() => setSet({ ...set, range: r })}>{tx(l)}</button>)}
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] text-zinc-400 font-bold uppercase mr-1">{tx('Cuerdas')}</span>
              {[0, 1, 2, 3, 4, 5].map((s0) => <button key={s0} type="button" aria-pressed={set.strings.includes(s0)} className={chip(set.strings.includes(s0))} onClick={() => setSet({ ...set, strings: set.strings.includes(s0) ? set.strings.filter((x) => x !== s0) : [...set.strings, s0].sort() })}>{STR(s0)}</button>)}
            </div>
            <label className="flex items-center gap-2 text-[11px] text-zinc-300"><input type="checkbox" checked={set.naturals} onChange={(e) => setSet({ ...set, naturals: e.target.checked })} />{tx('Solo notas naturales (sin sostenidos)')}</label>
            <p id="fn-input" className="text-[11px] text-zinc-400">{set.mic ? tx('La app escucha tu guitarra: toca la nota y avanza sola. Funciona mejor en un sitio sin ruido y con la guitarra cerca del micrófono.') : tx('Juegas tocando la pantalla. Enciende el micrófono arriba para responder con tu guitarra.')}</p>
          </div>
        )}
        {phase === 'play' && (
          <div className="flex items-center justify-between text-xs font-bold">
            <span className={left <= 10 ? 'text-rose-400' : 'text-zinc-300'}><i className="fa-solid fa-stopwatch mr-1" aria-hidden="true"></i>{left}s</span>
            {mode === 'tempo' && <span id="fn-bpm" className="text-sky-300 flex items-center gap-1">{Array.from({ length: TEMPO_BEATS }, (_, i) => <span key={i} className={`w-2 h-2 rounded-full ${beat === i ? 'bg-sky-300' : 'bg-zinc-700'}`}></span>)} {bpm} BPM</span>}
            <span className="text-amber-400" id="fn-score">{score} {tx('pts')}</span>
            <span className={streak >= 5 ? 'text-orange-400' : 'text-zinc-300'}>{streak >= 5 ? '🔥 ' : ''}{tx('Racha')} {streak}</span>
          </div>
        )}
        {phase === 'play' && prompt && <div className="text-center flex items-center justify-center flex-wrap gap-0.5">{prompt}</div>}
        <div className="rounded-xl overflow-hidden border border-zinc-800">
          <Board range={set.range} strings={set.strings}
            target={phase === 'play' && q && (mode === 'name' || mode === 'interval') ? q.pos : null}
            targetLabel={mode === 'interval' && q ? nm(noteAt(q.pos)) : undefined}
            marks={marks}
            focus={phase === 'play' && (mode === 'find' || mode === 'tempo') && q ? q.pos.string : undefined}
            onTap={phase === 'play' && tapMode && !micOn ? onTap : undefined}
            heat={phase !== 'play' && showHeat ? (p) => missRate(stats, p) : undefined} />
        </div>
        {phase === 'play' && micOn && (
          <div className="flex items-center gap-2">
            <MicLevelMeter tx={tx} dark className="flex-1" />
            <span id="fn-heard" className="text-xs font-mono text-zinc-300 w-16 text-right">{heard != null ? `${nm(((heard % 12) + 12) % 12)}${Math.floor(heard / 12) - 1}` : '—'}</span>
          </div>
        )}
        <div className={`h-6 text-center text-sm font-extrabold ${fb ? (fb.ok ? 'text-emerald-400' : 'text-rose-400') : ''}`} id="fn-feedback">{phase === 'play' ? fb?.text : ''}</div>
        {phase === 'play' && mode === 'name' && !micOn && (
          <div id="fn-notes" className={`grid gap-1.5 ${notesToShow.length > 7 ? 'grid-cols-6' : 'grid-cols-7'}`}>
            {notesToShow.map((n) => <button key={n} type="button" data-note={NOTE_NAMES[n]} onClick={() => onName(n)} className="py-3 rounded-xl bg-zinc-900 border border-zinc-700 hover:border-amber-500 active:scale-95 text-sm font-extrabold">{nm(n)}</button>)}
          </div>
        )}
        {phase === 'done' && (
          <div id="fn-result" className="rounded-xl bg-zinc-900 border border-zinc-700 p-3 text-center">
            <div className="text-[11px] text-zinc-400 uppercase font-bold">{tx('Fin de la ronda')} · {tx(modeInfo[1])}</div>
            <div className="text-3xl font-black text-amber-400">{score} <span className="text-sm">{tx('pts')}</span></div>
            <div className="text-xs text-zinc-300 mt-1">{hits}/{tries} · {pct}% · {tx('Mejor racha')} {best}{mode === 'tempo' ? ` · ${bpm} BPM` : ''}</div>
            {Object.keys(R.current.misses).length > 0 && <div className="text-[11px] text-zinc-400 mt-1.5">{tx('Repasa')}: {Object.entries(R.current.misses).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([n]) => nm(Number(n))).join(', ')}</div>}
          </div>
        )}
        {phase === 'done' && challenge.current && <ChallengeOutcome c={challenge.current} score={score} tx={tx} />}
        {phase === 'done' && <ChallengeShare score={score} gameName="Notas del mástil" tx={tx} toast={toast} again={!!challenge.current}
          make={(n) => ({ v: 1, g: 'notas', s: score, n, seed: R.current.seed, cfg: cfgOf(set) })} />}
        {phase === 'done' && challenge.current && <button type="button" onClick={() => { challenge.current = null; setPhase('idle'); }} className="text-[11px] text-zinc-400 underline">{tx('Salir del reto y elegir mis ajustes')}</button>}
        {phase !== 'play' && (
          <button type="button" id="fn-start" onClick={() => void start()} className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-sm"><i className="fa-solid fa-play mr-1.5" aria-hidden="true"></i>{phase === 'done' ? tx('Otra ronda') : tx('Empezar')}</button>
        )}
        {phase === 'play' && <button type="button" id="fn-stop" onClick={() => { clearInterval(R.current.timer); clearInterval(R.current.metro); R.current.q = null; setBeat(-1); setPhase('done'); }} className="w-full py-2 rounded-xl bg-zinc-800 text-zinc-200 font-bold text-xs">{tx('Terminar')}</button>}
        {phase !== 'play' && hasStats && (
          <div id="fn-analysis" className="rounded-xl bg-zinc-900 border border-zinc-800 p-2.5 text-[11px] text-zinc-300">
            <div className="flex items-center justify-between gap-2">
              <span className="font-extrabold text-zinc-200"><i className="fa-solid fa-chart-line mr-1 text-amber-400" aria-hidden="true"></i>{tx('Tu progreso')}</span>
              <button type="button" id="fn-heat-toggle" aria-pressed={showHeat} onClick={() => setShowHeat((v) => !v)} className={chip(showHeat)}>{tx(showHeat ? 'Ocultar mapa' : 'Mapa de calor')}</button>
            </div>
            {showHeat && <p className="mt-1 text-zinc-400"><span className="text-emerald-400">■</span> {tx('dominas')} · <span className="text-amber-400">■</span> {tx('a veces fallas')} · <span className="text-rose-400">■</span> {tx('fallas mucho')}</p>}
            {weak.length > 0 && <p className="mt-1">{tx('Notas débiles')}: <b className="text-rose-300">{weak.map(nm).join(', ')}</b></p>}
          </div>
        )}
        {phase === 'idle' && <p className="text-[11px] text-zinc-500 leading-snug">{tx('Truco: aprende primero las notas de la 6ª y la 5ª cuerda; son las que marcan dónde empiezan los acordes con cejilla. Las notas que falles saldrán más a menudo.')}</p>}
      </div>
    </div>
  );
}
