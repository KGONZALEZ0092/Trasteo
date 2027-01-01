// Eco rítmico (llamada y respuesta): cuenta 1-2-3-4, la app toca un patrón de 1 o 2 compases (Escucha) y tú lo
// repites en los compases siguientes (Respuesta). Al final de cada ronda se comparan tus golpes con los del patrón.
import { RotateHint } from './RotateHint';
import { useFx3d } from '../../features/games/fx3d';
import { ShareCardButton } from './ShareCard';
import { routineWarmDone } from '../../features/learn/rhythms';
import { getSupabase } from '../../data/supabase';
import { syncWeeklyTasks } from '../../features/progress/weekly';
import { useOptionalAuth } from '../../state/auth';
import { useEffect, useRef, useState } from 'react';
import { usePrefs } from '../../state/prefs';
import {
  AudioScheduler, ECO_PRESETS, GRADE_COLOR, GRADE_LABEL, accuracy, addResult, audio, ecoPattern, matchTaps, meanDev, newStats, playPerc,
  percProgress, rng, saveRecord, seedFrom, takePercStart, tapTime, todaySeed, type EcoLevel, type EcoPattern, type Grade, type ScheduledEvent, type Stats,
} from '../../features/games/percussion';
import { BpmControl, Calibrate, Pad, PercHeader, usePercKeys } from './PercKit';
import { takeChallenge, type Challenge } from '../../features/games/challenge';
import { ChallengeBanner, ChallengeOutcome, ChallengeShare } from './ChallengeKit';

type Phase = 'idle' | 'count' | 'listen' | 'prep' | 'answer' | 'result' | 'done';
const ROUNDS = 6;
const LEVELS: [EcoLevel, string][] = [['facil', 'Fácil'], ['medio', 'Medio'], ['dificil', 'Difícil']];
type Row = ReturnType<typeof matchTaps>[number];

export function EcoView({ onBack }: { onBack(): void }) {
  const { tr, store, toast } = usePrefs();
  const { tx } = tr;
  const start0 = useRef(takePercStart('eco'));
  const challenge = useRef<Challenge | null>(takeChallenge('eco'));
  const [level, setLevel] = useState<EcoLevel>(() => { const r = challenge.current?.cfg ?? start0.current?.ref ?? ''; return (['facil', 'medio', 'dificil'].includes(r) ? r : 'facil') as EcoLevel; });
  const goal = start0.current?.goal;
  const auth = useOptionalAuth();
  const [bpm, setBpm] = useState(challenge.current?.bpm ?? start0.current?.bpm ?? 80);
  const [phase, setPhase] = useState<Phase>('idle');
  const [beat, setBeat] = useState(-1);
  const [round, setRound] = useState(0);
  const [pattern, setPattern] = useState<EcoPattern | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [extra, setExtra] = useState(0);
  const [flash, setFlash] = useState<string | null>(null);
  const [left, setLeft] = useState(3);
  const [, setTick] = useState(0);
  const stats = useRef<Stats>(newStats());
  const R = useRef({ sch: null as AudioScheduler | null, raf: 0, rand: Math.random as () => number, t0: 0, listen: 0, prep: 0, answer: 0, end: 0, beatSec: 0.75, taps: [] as number[], pattern: null as EcoPattern | null });

  const stopRun = () => { R.current.sch?.stop(); R.current.sch = null; cancelAnimationFrame(R.current.raf); };
  useEffect(() => () => stopRun(), []);

  const runRound = (p: EcoPattern) => {
    const c = audio(); if (!c) return;
    stopRun();
    const b = 60 / bpm, bars = p.bars, len = bars * 4 * b;
    // Entre «Escucha» y «Tu turno», unos 3 segundos de preparación (en tiempos enteros, para no perder el pulso);
    // los cuatro últimos tiempos suenan como cuenta de entrada.
    const prepBeats = Math.max(4, Math.ceil(3 / b));
    const t0 = c.currentTime + 0.35, listen = t0 + 4 * b, prep = listen + len, answer = prep + prepBeats * b, end = answer + len + 0.25;
    const ev: ScheduledEvent[] = [];
    for (let i = 0; i < 4; i++) ev.push({ t: t0 + i * b, sound: i === 0 ? 'accent' : 'click', vel: 1.5 });
    for (let i = 0; i < bars * 4; i++) { ev.push({ t: listen + i * b, sound: 'click', vel: 0.7 }); ev.push({ t: answer + i * b, sound: 'click', vel: 0.9 }); }
    for (let i = prepBeats - 4; i < prepBeats; i++) ev.push({ t: prep + i * b, sound: i === prepBeats - 4 ? 'accent' : 'click', vel: 1.4 });
    for (const h of p.hits) ev.push({ t: listen + h * b, sound: 'high' });
    Object.assign(R.current, { t0, listen, prep, answer, end, beatSec: b, taps: [], pattern: p });
    R.current.sch = new AudioScheduler(c, ev); R.current.sch.start();
    setPattern(p); setRows([]); setExtra(0); setPhase('count');
    const frame = () => {
      const now = c.currentTime, X = R.current;
      const ph: Phase = now < X.listen ? 'count' : now < X.prep ? 'listen' : now < X.answer ? 'prep' : 'answer';
      const from = ph === 'count' ? X.t0 : ph === 'listen' ? X.listen : ph === 'prep' ? X.prep : X.answer;
      setPhase(ph); setBeat(Math.max(0, Math.floor((now - from) / X.beatSec))); setLeft(Math.max(1, Math.ceil(X.answer - now)));
      if (now >= X.end) { finish(); return; }
      X.raf = requestAnimationFrame(frame);
    };
    R.current.raf = requestAnimationFrame(frame);
  };

  const finish = () => {
    stopRun();
    const X = R.current, p = X.pattern!;
    const exp = p.hits.map((h) => X.answer + h * X.beatSec);
    const res = matchTaps(exp, X.taps);
    const used = res.filter((r) => r.tap != null).length;
    const ex = Math.max(0, X.taps.length - used);
    res.forEach((r) => addResult(stats.current, r.grade, r.deltaMs ?? undefined));
    stats.current.extra += ex; if (ex) stats.current.streak = 0;
    setRows(res); setExtra(ex); setPhase('result');
  };

  const newPattern = () => ecoPattern(level, R.current.rand);
  const startSession = () => {
    stats.current = newStats();
    R.current.rand = rng(seedFrom(`eco-${level}-${challenge.current?.seed ?? todaySeed()}`)); // siempre el reto del día: los mismos patrones para todos hoy
    setRound(1); runRound(newPattern());
  };
  const next = () => {
    if (round >= ROUNDS) {
      const rec = saveRecord(store, 'eco', stats.current, level);
      { const rt = routineWarmDone(store, 'eco'); if (rt) setTimeout(() => toast(tx(rt)), 1600); }
      if (rec) toast(tx('¡Nuevo récord en Eco rítmico!'));
      const msgs = percProgress(store, stats.current, ['eco:' + level], ['eco']);
      msgs.forEach((m, i) => setTimeout(() => toast(tx(m)), 1200 + i * 700));
      if (msgs.length && auth?.user) void syncWeeklyTasks(getSupabase(), store);
      setPhase('done'); return;
    }
    setRound(round + 1); runRound(newPattern());
  };
  const retry = () => { if (pattern) runRound(pattern); };
  const pause = () => { stopRun(); setPhase('idle'); setTick((n) => n + 1); };

  const hit = (ev: { timeStamp: number }) => {
    const c = audio(); if (!c) return;
    playPerc(c, c.currentTime, 'high', 0.8);
    const X = R.current;
    if (phase !== 'answer' && !(phase === 'prep' && c.currentTime > X.answer - 0.2)) return;
    X.taps.push(tapTime(c, ev));
    setFlash('#f59e0b'); window.setTimeout(() => setFlash(null), 90);
  };
  usePercKeys((_l, ev) => hit(ev), true);

  const s = stats.current;
  const running = phase === 'count' || phase === 'listen' || phase === 'prep' || phase === 'answer';
  const totalBeats = (pattern?.bars ?? 1) * 4;
  const PH: Record<Phase, string> = { idle: 'Listo', count: 'Cuenta…', listen: 'Escucha', prep: 'Prepárate…', answer: '¡Tu turno!', result: 'Resultado', done: 'Fin' };
  const pill = (on: boolean) => `px-2 py-1 rounded-md text-[11px] font-bold ${on ? 'bg-amber-500 text-zinc-950' : 'text-zinc-300 hover:bg-zinc-800'}`;
  const dots = phase === 'count' ? 4 : totalBeats;

  const { fx: fx3 } = useFx3d();
  return (
    <div id="view-eco" data-fx={fx3} className="game-noselect fixed inset-0 z-30 h-[100dvh] overflow-hidden flex flex-col bg-zinc-950 text-white game-safe">
      <RotateHint tx={tx} />
      <PercHeader title="Eco rítmico" sub="Escucha el patrón y repítelo" onBack={() => { stopRun(); onBack(); }} tx={tx}
        right={<span className="text-[10px] font-mono text-zinc-400">{tx('Ronda')} {Math.max(1, round)}/{ROUNDS}</span>} />
      <div className="p-2 lg:p-4 space-y-2 lg:max-w-xl lg:mx-auto lg:w-full flex-1 flex flex-col min-h-0 overflow-y-auto">
        {challenge.current && phase !== 'done' && <ChallengeBanner c={challenge.current} tx={tx} />}
        {goal && <div className="bg-emerald-950 border border-emerald-700 text-emerald-200 rounded-xl px-2 py-1.5 text-[11px] font-bold"><i className="fa-solid fa-flag-checkered mr-1" aria-hidden="true"></i>{tx(goal)}</div>}
        <div className="bg-zinc-900/95 border border-zinc-800 rounded-xl p-2 space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex gap-0.5 bg-zinc-950 border border-zinc-800 rounded-lg p-0.5" role="group" aria-label={tx('Dificultad')}>
              {LEVELS.map(([k, n]) => <button key={k} type="button" disabled={running || !!challenge.current} onClick={() => setLevel(k)} aria-pressed={level === k} className={pill(level === k)}>{tx(n)}</button>)}
            </div>
            <BpmControl bpm={bpm} setBpm={setBpm} disabled={running || !!challenge.current} tx={tx} />
          </div>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[11px] text-zinc-300 font-bold"><i className="fa-solid fa-calendar-day text-amber-400 mr-1" aria-hidden="true"></i>{tx('Reto del día')} <span className="font-mono text-zinc-500">({todaySeed()})</span></span>
            <Calibrate tx={tx} />
          </div>
          <div className="flex items-center justify-around bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-1 text-center text-[11px]">
            <span><span className="text-zinc-400 font-bold">{tx('Puntos')} </span><b className="font-mono">{s.score}</b></span>
            <span><span className="text-zinc-400 font-bold">{tx('Racha')} </span><b className="font-mono text-amber-400">{s.streak}</b></span>
            <span><span className="text-zinc-400 font-bold">{tx('Desv.')} </span><b className="font-mono text-sky-300">{Math.round(meanDev(s))} ms</b></span>
          </div>
        </div>

        <div className="gh-stage-shell border border-zinc-800/90 rounded-2xl p-3 text-center space-y-2" aria-live="polite">
          <div className={`text-lg font-extrabold ${phase === 'answer' ? 'text-amber-400' : phase === 'listen' ? 'text-sky-300' : 'text-zinc-200'}`}>{tx(PH[phase])}{phase === 'count' && beat >= 0 ? ` ${Math.min(4, beat + 1)}` : ''}</div>
          {pattern && <div className="text-[11px] text-zinc-400">{tx(pattern.name)} · {pattern.bars} {tx(pattern.bars === 1 ? 'compás' : 'compases')}</div>}
          {phase === 'prep' && <div id="eco-prep" className="text-5xl font-extrabold text-amber-400 font-mono leading-none">{left}</div>}
          {running && phase !== 'prep' && (
            <div className="flex justify-center gap-1.5 flex-wrap">
              {Array.from({ length: dots }, (_, i) => { const on = i === beat; const col = phase === 'answer' ? '#f59e0b' : phase === 'listen' ? '#38bdf8' : '#e4e4e7';
                return <span key={i} className={`w-5 h-5 rounded-lg border transition-transform ${on ? 'scale-125 border-white/70' : i % 4 === 0 ? 'bg-zinc-600 border-zinc-500' : 'bg-zinc-800 border-zinc-700'}`}
                  style={on ? { background: `linear-gradient(180deg, ${col}, ${col}aa)`, boxShadow: `0 0 16px ${col}, inset 0 1px 0 rgba(255,255,255,0.55)` } : undefined}></span>; })}
            </div>
          )}
          {phase === 'listen' && pattern && (
            <div className="relative h-5 mx-2">
              {pattern.hits.map((h, i) => <span key={i} className="gh-note-gem absolute top-0.5 w-4 h-4 -ml-2 rounded-md border border-white/60" style={{ left: `${(h / totalBeats) * 100}%`, background: 'linear-gradient(180deg, #38bdf8, #0284c7)', boxShadow: '0 0 12px #38bdf8, inset 0 1px 0 rgba(255,255,255,0.55)' }}></span>)}
            </div>
          )}
          {phase === 'result' && pattern && <EcoCompare rows={rows} extra={extra} totalBeats={totalBeats} answer={R.current.answer} beatSec={R.current.beatSec} taps={R.current.taps} tx={tx} />}
          {phase === 'done' && (
            <div className="space-y-1 text-[12px]">
              <div className="text-2xl font-extrabold text-emerald-400">{s.score} {tx('puntos')}</div>
              <div className="text-zinc-300">{tx('Precisión')} {Math.round(accuracy(s) * 100)}% · {tx('Mejor racha')} {s.best} · {tx('Desviación media')} {Math.round(meanDev(s))} ms</div>
              {challenge.current && <ChallengeOutcome c={challenge.current} score={s.score} tx={tx} />}
              <ChallengeShare score={s.score} gameName="Eco rítmico" tx={tx} toast={toast} again={!!challenge.current}
                make={(n) => ({ v: 1, g: 'eco', s: s.score, n, seed: challenge.current?.seed ?? todaySeed(), cfg: level, bpm })} />
              {s.score > 0 && <div className="flex"><ShareCardButton tx={tx} toast={toast} text={`${s.score.toLocaleString()} ${tx('puntos en Eco rítmico de Trasteo')} 👏 trasteo.app`}
                data={{ game: tx('Eco rítmico'), subtitle: `${tx(LEVELS.find(([k]) => k === level)?.[1] ?? '')} · ${bpm} BPM`, big: s.score.toLocaleString(), bigLabel: tx('puntos'), stats: `${tx('Precisión')} ${Math.round(accuracy(s) * 100)}% · ${tx('racha')} ${s.best}`, cta: tx('¿Me superas?'), footer: tx('Juega gratis en trasteo.app') }} /></div>}
            </div>
          )}
        </div>

        <Pad id="eco-pad" label={tx('Toca aquí')} keys="Espacio · F · J" color="#f59e0b" flash={flash} onHit={hit} />

        <div className="flex gap-1.5">
          {(phase === 'idle' || phase === 'done') && <button type="button" id="eco-start" onClick={startSession} className="flex-1 py-2 rounded-xl bg-emerald-500 text-zinc-950 font-extrabold text-sm">{tx(phase === 'done' ? 'Jugar otra vez' : 'Empezar')}</button>}
          {running && <button type="button" onClick={pause} className="flex-1 py-2 rounded-xl bg-zinc-800 text-white font-bold text-sm"><i className="fa-solid fa-pause mr-1" aria-hidden="true"></i>{tx('Pausa')}</button>}
          {(running || phase === 'result') && <button type="button" onClick={retry} className="flex-1 py-2 rounded-xl bg-zinc-800 text-white font-bold text-sm"><i className="fa-solid fa-rotate-right mr-1" aria-hidden="true"></i>{tx('Repetir')}</button>}
          {phase === 'result' && <button type="button" id="eco-next" onClick={next} className="flex-1 py-2 rounded-xl bg-emerald-500 text-zinc-950 font-extrabold text-sm">{tx(round >= ROUNDS ? 'Ver resultado' : 'Siguiente')}</button>}
          {phase === 'idle' && round > 0 && pattern && <button type="button" onClick={retry} className="flex-1 py-2 rounded-xl bg-zinc-800 text-white font-bold text-sm">{tx('Continuar')}</button>}
        </div>
        <p className="text-[10px] text-zinc-500 text-center">{tx(`${ECO_PRESETS[level].length} patrones base por nivel más patrones sorpresa. Ventanas: perfecto ±45 ms, bien ±110 ms, fallo a más de 180 ms.`)}</p>
      </div>
    </div>
  );
}

/** Comparativa: arriba los golpes del patrón, abajo los tuyos, coloreados por resultado. */
function EcoCompare({ rows, extra, totalBeats, answer, beatSec, taps, tx }: { rows: Row[]; extra: number; totalBeats: number; answer: number; beatSec: number; taps: number[]; tx: (s: string) => string }) {
  const x = (t: number) => `${Math.max(0, Math.min(100, ((t - answer) / beatSec / totalBeats) * 100))}%`;
  const matched = new Set(rows.map((r) => r.tap).filter((t): t is number => t != null));
  const c: Record<Grade, number> = { perfect: 0, good: 0, early: 0, late: 0, miss: 0 };
  rows.forEach((r) => c[r.grade]++);
  return (
    <div className="space-y-2" id="eco-compare">
      <div className="relative h-14 mx-2 border-l border-r border-zinc-700">
        {Array.from({ length: totalBeats + 1 }, (_, i) => <span key={i} className={`absolute top-0 bottom-0 w-px ${i % 4 === 0 ? 'bg-zinc-600' : 'bg-zinc-800'}`} style={{ left: `${(i / totalBeats) * 100}%` }}></span>)}
        {rows.map((r, i) => <span key={'e' + i} className="absolute top-1 w-3 h-3 -ml-1.5 rounded-full border-2 border-zinc-300" style={{ left: x(r.exp) }}></span>)}
        {rows.map((r, i) => r.tap != null
          ? <span key={'t' + i} title={`${Math.round(r.deltaMs!)} ms`} className="absolute bottom-1 w-3 h-3 -ml-1.5 rounded-full" style={{ left: x(r.tap), background: GRADE_COLOR[r.grade] }}></span>
          : <span key={'m' + i} className="absolute bottom-0 -ml-1.5 text-[11px] font-extrabold" style={{ left: x(r.exp), color: GRADE_COLOR.miss }}>✕</span>)}
        {taps.filter((t) => !matched.has(t)).map((t, i) => <span key={'x' + i} className="absolute bottom-1 w-2 h-2 -ml-1 rounded-sm bg-zinc-500" style={{ left: x(t) }}></span>)}
      </div>
      <div className="flex justify-center gap-2 flex-wrap text-[10px] font-bold">
        {(Object.keys(c) as Grade[]).map((g) => <span key={g} style={{ color: GRADE_COLOR[g] }}>{tx(GRADE_LABEL[g])}: {c[g]}</span>)}
        {extra > 0 && <span className="text-zinc-400">{tx('De más')}: {extra}</span>}
      </div>
    </div>
  );
}
