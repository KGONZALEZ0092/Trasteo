// Dos manos / dos carriles: carril A (grave, dedo izquierdo) con el pulso u ostinato y carril B (agudo, mano
// derecha) con contratiempos, acentos o síncopas, sobre el mismo reloj de audio. Modo guiado (notas visibles) o
// fantasma (el carril B se oculta tras el primer ciclo para tocarlo de oído).
import { RotateHint } from './RotateHint';
import { useFx3d } from '../../features/games/fx3d';
import { ShareCardButton } from './ShareCard';
import { routineWarmDone } from '../../features/learn/rhythms';
import { applyStreakFire, fireLevel } from './streakFire';
import { getSupabase } from '../../data/supabase';
import { RHYTHM_LIBRARY } from '../../features/learn/rhythmData';
import { syncWeeklyTasks } from '../../features/progress/weekly';
import { useOptionalAuth } from '../../state/auth';
import { useEffect, useRef, useState } from 'react';
import { usePrefs } from '../../state/prefs';
import {
  AudioScheduler, GRADE_COLOR, GRADE_LABEL, TWO_LANE_ALL, TWO_LANE_PRESETS, WINDOWS, accuracy, addResult, audio, grade, meanDev, newStats, percProgress, PERC_KITS, playKit, saveKit, savedKit, saveRecord, takePercStart, twoLaneFor,
  tapTime, type Grade, type PercKit, type ScheduledEvent, type Stats,
} from '../../features/games/percussion';
import { BpmControl, Calibrate, Pad, PercHeader, usePercKeys } from './PercKit';
import { takeChallenge, type Challenge } from '../../features/games/challenge';
import { ChallengeBanner, ChallengeOutcome, ChallengeShare } from './ChallengeKit';

interface Note { lane: 0 | 1; t: number; cycle: number; done: Grade | null; el?: HTMLDivElement | null }
const BEATS_PER_RUN = 32; // unos 8 compases de 4/4
const LEAD = 2.2;         // segundos de antelación con que se ven llegar las notas
const COLORS = ['#38bdf8', '#f59e0b'] as const;

export function DosManosView({ onBack }: { onBack(): void }) {
  const { tr, store, toast } = usePrefs();
  const { tx } = tr;
  const start0 = useRef(takePercStart('dosmanos'));
  const challenge = useRef<Challenge | null>(takeChallenge('dosmanos'));
  const chPid = challenge.current?.cfg.split('|')[0];
  const startPat = chPid && TWO_LANE_ALL.some((x) => x.id === chPid) ? TWO_LANE_ALL.find((x) => x.id === chPid) : start0.current ? twoLaneFor(start0.current.ref) : undefined;
  if (challenge.current && !startPat) challenge.current = null;
  const goal = start0.current?.goal;
  const auth = useOptionalAuth();
  const [pid, setPid] = useState(startPat?.id ?? TWO_LANE_PRESETS[0]!.id);
  const [bpm, setBpm] = useState(() => { if (challenge.current?.bpm) return challenge.current.bpm; if (start0.current?.bpm) return start0.current.bpm; const b0 = (startPat ?? TWO_LANE_PRESETS[0])?.bpm; return b0 ? Math.max(50, Math.min(200, Math.round(b0 / 5) * 5)) : 80; });
  const [ghost, setGhost] = useState(challenge.current?.cfg.split('|')[1] === '1');
  const [guide, setGuide] = useState(true);
  const [kit, setKit] = useState<PercKit>(savedKit);
  const [state, setState] = useState<'idle' | 'run' | 'paused' | 'done'>('idle');
  const [last, setLast] = useState<{ g: Grade; lane: number; d: number | null } | null>(null);
  const [flash, setFlash] = useState<[string | null, string | null]>([null, null]);
  const [, setTick] = useState(0);
  const stats = useRef<Stats>(newStats());
  const fxLayer = useRef<HTMLDivElement>(null);
  // Aviso de cada golpe, como en el Héroe del Mástil: aro, chispas y PERFECTO / PRONTO / TARDE sobre el carril.
  const spawnFx = (lane: number, g: Grade | 'extra', d: number | null) => {
    const fx = fxLayer.current; if (!fx) return;
    const ok = g !== 'miss' && g !== 'extra';
    const left = `${lane * 50 + 25}%`;
    const ring = document.createElement('div');
    ring.className = `gh-hit-ring ${ok ? '' : 'miss'}`; ring.style.left = left; ring.style.bottom = '6px'; ring.style.marginLeft = '-28px';
    fx.appendChild(ring); setTimeout(() => ring.remove(), 500);
    if (ok) {
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8 + (Math.random() - 0.5) * 0.35, dist = 26 + Math.random() * 22;
        const sp = document.createElement('span');
        sp.className = 'gh-spark'; sp.style.left = left; sp.style.bottom = '32px';
        sp.style.background = i % 2 ? COLORS[lane]! : '#34D399'; sp.style.boxShadow = `0 0 10px ${COLORS[lane]}`;
        sp.style.setProperty('--dx', `${(Math.cos(a) * dist).toFixed(1)}px`); sp.style.setProperty('--dy', `${(Math.sin(a) * dist - 14).toFixed(1)}px`);
        fx.appendChild(sp); setTimeout(() => sp.remove(), 560);
      }
    }
    const label = g === 'perfect' ? 'PERFECTO' : g === 'miss' ? 'FALLO' : g === 'extra' ? 'FUERA DE RITMO' : (d ?? 0) < 0 ? 'PRONTO' : 'TARDE';
    const pop = document.createElement('div');
    pop.className = `gh-score-pop ${ok ? '' : 'miss'}`; pop.style.left = left; pop.style.bottom = '58px'; pop.style.transform = 'translateX(-50%)';
    pop.style.fontSize = '17px'; pop.style.fontWeight = '900';
    if (ok) { pop.style.color = GRADE_COLOR[g === 'perfect' ? 'perfect' : (d ?? 0) < 0 ? 'early' : 'late']; }
    pop.textContent = tx(label) + (d != null && g !== 'perfect' ? ` ${d > 0 ? '+' : ''}${Math.round(d)} ms` : '');
    fx.appendChild(pop); setTimeout(() => pop.remove(), 700);
  };
  const R = useRef({ sch: null as AudioScheduler | null, raf: 0, notes: [] as Note[], start: 0, end: 0, beatSec: 0.75, fromCycle: 0, cycleSec: 3 });
  const plane = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLDivElement>(null);
  const p = TWO_LANE_ALL.find((x) => x.id === pid) ?? TWO_LANE_PRESETS[0]!;
  const cycles = Math.max(2, Math.round(BEATS_PER_RUN / p.beats));

  const stopRun = () => { R.current.sch?.stop(); R.current.sch = null; cancelAnimationFrame(R.current.raf); };
  useEffect(() => () => stopRun(), []);

  const run = (fromCycle: number) => {
    const c = audio(); if (!c) return;
    stopRun();
    const b = 60 / bpm, cyc = p.beats * b;
    const t0 = c.currentTime + 0.35, start = t0 + 4 * b;
    const ev: ScheduledEvent[] = [];
    for (let i = 0; i < 4; i++) ev.push({ t: t0 + i * b, sound: i === 0 ? 'accent' : 'click', vel: 1.5 });
    const notes: Note[] = [];
    for (let k = fromCycle; k < cycles; k++) {
      const base = start + (k - fromCycle) * cyc;
      for (let i = 0; i < p.beats; i++) ev.push({ t: base + i * b, sound: 'click', vel: 0.6 });
      for (const a of p.a) { notes.push({ lane: 0, t: base + a * b, cycle: k, done: null }); if (guide) ev.push({ t: base + a * b, lane: 0, kit, vel: 0.45 }); }
      for (const x of p.b) { notes.push({ lane: 1, t: base + x * b, cycle: k, done: null }); if (guide && !(ghost && k > 0)) ev.push({ t: base + x * b, lane: 1, kit, vel: 0.4 }); }
    }
    notes.sort((a, z) => a.t - z.t);
    Object.assign(R.current, { notes, start, end: start + (cycles - fromCycle) * cyc + 0.4, beatSec: b, fromCycle, cycleSec: cyc });
    R.current.sch = new AudioScheduler(c, ev); R.current.sch.start();
    setState('run'); setTick((n) => n + 1);
    const frame = () => {
      const now = c.currentTime, X = R.current, h = plane.current?.clientHeight ?? field.current?.clientHeight ?? 300, hitY = h - 34, sy = fx3Ref.current === 'flat' ? 1 : 1.35;
      for (const n of X.notes) {
        if (!n.done && now - n.t > WINDOWS.hit / 1000) { n.done = 'miss'; addResult(stats.current, 'miss'); setLast({ g: 'miss', lane: n.lane, d: null }); spawnFx(n.lane, 'miss', null); }
        if (!n.el) continue;
        const dt = n.t - now;
        const vis = dt < LEAD && dt > -0.25 && !(n.done && n.done !== 'miss' && dt < -0.05);
        const hidden = ghost && n.lane === 1 && n.cycle > 0 && !n.done;
        n.el.style.display = vis ? 'block' : 'none';
        if (vis) {
          const col = n.done ? GRADE_COLOR[n.done] : COLORS[n.lane];
          const zone = !n.done && Math.abs(dt) * 1000 <= WINDOWS.good;
          n.el.style.transform = `translateY(${hitY - (dt / LEAD) * hitY - 12}px) scale(${zone ? 1.1 : 1}, ${(zone ? 1.1 : 1) * sy})`;
          n.el.style.opacity = hidden ? '0' : n.done === 'miss' ? '0.35' : '1';
          n.el.style.background = `linear-gradient(180deg, ${col}, ${col}aa)`;
          n.el.style.boxShadow = `0 0 ${zone ? 22 : 12}px ${col}, 0 4px 16px ${col}88, inset 0 1px 0 rgba(255,255,255,0.55)`;
        }
      }
      if (now >= X.end) { finish(); return; }
      X.raf = requestAnimationFrame(frame);
    };
    R.current.raf = requestAnimationFrame(frame);
  };

  const finish = () => {
    stopRun(); setState('done');
    if (saveRecord(store, 'manos', stats.current, pid)) toast(tx('¡Nuevo récord en Dos manos!'));
    { const rt = routineWarmDone(store, 'dosmanos'); if (rt) setTimeout(() => toast(tx(rt)), 1600); }
    // Camino («dosmanos:<patrón>») y reto semanal («dosdedos:<ritmo>», por su id o por su antiguo patrón del Salto).
    const r = pid.startsWith('r-') ? RHYTHM_LIBRARY.find((x) => x.id === pid.slice(2)) : undefined;
    const wk = r ? ['dosdedos:' + r.id, ...(r.salto ? ['dosdedos:' + r.salto] : [])] : ['dosdedos:' + pid];
    const msgs = percProgress(store, stats.current, ['dosmanos:' + pid], wk);
    msgs.forEach((m, i) => setTimeout(() => toast(tx(m)), 1200 + i * 700));
    if (msgs.length && auth?.user) void syncWeeklyTasks(getSupabase(), store);
  };
  const begin = () => { stats.current = newStats(); setLast(null); run(0); };
  const pause = () => {
    const c = audio(); stopRun();
    const X = R.current, now = c?.currentTime ?? 0;
    const passed = Math.max(0, Math.floor((now - X.start) / X.cycleSec));
    X.fromCycle = Math.min(cycles - 1, X.fromCycle + passed);
    X.notes.forEach((n) => { if (n.el) n.el.style.display = 'none'; });
    setState('paused');
  };

  const hit = (lane: 0 | 1, ev: { timeStamp: number }) => {
    const c = audio(); if (!c) return;
    playKit(c, c.currentTime, kit, lane as 0 | 1, 0.9);
    setFlash((f) => (lane === 0 ? [COLORS[0], f[1]] : [f[0], COLORS[1]])); window.setTimeout(() => setFlash([null, null]), 90);
    if (state !== 'run') return;
    const t = tapTime(c, ev);
    let best: Note | null = null, bd = Infinity;
    for (const n of R.current.notes) { if (n.lane !== lane || n.done) continue; const d = Math.abs(t - n.t); if (d < bd) { bd = d; best = n; } }
    if (!best || bd * 1000 > WINDOWS.hit) { stats.current.extra++; stats.current.streak = 0; setLast({ g: 'miss', lane, d: null }); spawnFx(lane, 'extra', null); return; }
    const d = (t - best.t) * 1000, g = grade(d);
    best.done = g; addResult(stats.current, g, d); setLast({ g, lane, d }); spawnFx(lane, g, d);
  };
  usePercKeys((lane, ev) => hit(lane, ev), true);

  const s = stats.current;
  // Aviso «🔥 ×10» en cada múltiplo de 10 de la racha (el fuego lo pone data-fire en la pista).
  const prevStreak = useRef(0);
  useEffect(() => { applyStreakFire(field.current, s.streak, prevStreak.current, (n) => `🔥 ×${n}`); prevStreak.current = s.streak; }, [s.streak]);
  const running = state === 'run';
  const { fx: fx3 } = useFx3d();
  const fx3Ref = useRef(fx3); fx3Ref.current = fx3;
  return (
    <div id="view-dosmanos" data-fx={fx3} className="game-noselect fixed inset-0 z-30 h-[100dvh] overflow-hidden flex flex-col bg-zinc-950 text-white game-safe">
      <RotateHint tx={tx} />
      <PercHeader title="Dos manos" sub="Dos carriles, un mismo pulso" onBack={() => { stopRun(); onBack(); }} tx={tx} />
      <div className="p-2 lg:p-4 space-y-1.5 lg:max-w-xl lg:mx-auto lg:w-full flex-1 flex flex-col min-h-0 overflow-y-auto">
        {challenge.current && state !== 'done' && <ChallengeBanner c={challenge.current} tx={tx} />}
        {goal && <div className="bg-emerald-950 border border-emerald-700 text-emerald-200 rounded-xl px-2 py-1.5 text-[11px] font-bold"><i className="fa-solid fa-flag-checkered mr-1" aria-hidden="true"></i>{tx(goal)}</div>}
        <div className="bg-zinc-900/95 border border-zinc-800 rounded-xl p-1.5 space-y-1.5">
          <div className="flex items-center gap-2">
            <select id="dm-pattern" value={pid} disabled={running || !!challenge.current} onChange={(e) => { const np = TWO_LANE_ALL.find((x) => x.id === e.target.value); setPid(e.target.value); if (np?.bpm) setBpm(Math.max(50, Math.min(200, Math.round(np.bpm / 5) * 5))); setState('idle'); }} aria-label={tx('Patrón')}
              className="flex-1 min-w-0 bg-zinc-950 border border-zinc-800 text-white rounded-lg px-2 py-1.5 text-[11px] font-bold">
              {[...new Set(TWO_LANE_ALL.map((x) => x.group!))].map((g) => <optgroup key={g} label={tx(g)}>{TWO_LANE_ALL.filter((x) => x.group === g).map((x) => <option key={x.id} value={x.id}>{tx(x.name)}</option>)}</optgroup>)}
            </select>
            <BpmControl bpm={bpm} setBpm={setBpm} disabled={running || !!challenge.current} tx={tx} />
          </div>
          <p className="text-[10px] leading-tight text-zinc-400 truncate" title={tx(p.desc)}>{tx(p.desc)}</p>
          <div className="flex items-center gap-1.5 flex-wrap text-[11px] font-bold">
            <div className="flex gap-0.5 bg-zinc-950 border border-zinc-800 rounded-lg p-0.5" role="group" aria-label={tx('Modo')}>
              {([[false, 'Guiado'], [true, 'Fantasma']] as const).map(([g, n]) => <button key={n} type="button" disabled={running || !!challenge.current} aria-pressed={ghost === g} onClick={() => setGhost(g)} className={`px-2 py-1 rounded-md ${ghost === g ? 'bg-amber-500 text-zinc-950' : 'text-zinc-300'}`}>{tx(n)}</button>)}
            </div>
            <select id="dm-kit" value={kit} aria-label={tx('Instrumento')} onChange={(e) => { const v = e.target.value as PercKit; setKit(v); saveKit(v); const c = audio(); if (c) { playKit(c, c.currentTime + 0.02, v, 0); playKit(c, c.currentTime + 0.32, v, 1); } }}
              className="px-2 py-1 rounded-md border bg-zinc-950 border-zinc-800 text-zinc-100 font-bold">
              {PERC_KITS.map((k) => <option key={k.id} value={k.id}>{tx(k.name)}</option>)}
            </select>
            <label className="flex items-center gap-1 text-zinc-300"><input type="checkbox" checked={guide} disabled={running} onChange={(e) => setGuide(e.target.checked)} />{tx('Guía')}</label>
          </div>
          <Calibrate tx={tx} />
          <div className="flex items-center justify-around bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-1 text-center text-[11px]">
            <span><span className="text-zinc-400 font-bold">{tx('Puntos')} </span><b className="font-mono">{s.score}</b></span>
            <span><span className="text-zinc-400 font-bold">{tx('Racha')} </span><b className="font-mono text-amber-400">{s.streak}</b></span>
            <span><span className="text-zinc-400 font-bold">{tx('Desv.')} </span><b className="font-mono text-sky-300">{Math.round(meanDev(s))} ms</b></span>
            <span aria-live="polite" className="font-extrabold min-w-[70px]" style={{ color: last ? GRADE_COLOR[last.g] : '#a1a1aa' }}>{last ? tx(GRADE_LABEL[last.g]) + (last.d != null ? ` ${last.d > 0 ? '+' : ''}${Math.round(last.d)}` : '') : '—'}</span>
          </div>
        </div>

        <div ref={field} id="dm-field" data-fire={fireLevel(s.streak)} className="gh-stage-shell relative flex-1 min-h-[90px] border border-zinc-800/90 rounded-2xl overflow-hidden grid grid-cols-2">
          <div className="streak-fire" aria-hidden="true"></div>
          <div ref={plane} className="gh-plane grid grid-cols-2">
          {[0, 1].map((l) => (
            <div key={l} className={`gh-lane-col relative ${l === 0 ? 'border-r border-zinc-800/70' : ''}`}>
              <div className="absolute top-1 inset-x-0 text-center text-[10px] font-extrabold tracking-wide" style={{ color: COLORS[l], textShadow: `0 0 8px ${COLORS[l]}` }}>{tx(l === 0 ? 'A · Grave (izq.)' : 'B · Agudo (der.)')}</div>
              {R.current.notes.filter((n) => n.lane === l).map((n, i) => (
                <div key={`${n.t}-${i}`} ref={(el) => { n.el = el; }} className="gh-note-gem absolute left-[14%] w-[72%] h-6 rounded-xl border border-white/50 text-center text-[11px] leading-[22px] font-black text-white" style={{ display: 'none', top: 0, textShadow: '0 1px 2px rgba(0,0,0,.45)' }}>{n.lane === 0 ? 'A' : 'B'}</div>
              ))}
            </div>
          ))}
          <div id="dm-hit-line" className="absolute inset-x-0 h-8 border-y-2 border-amber-400/95 bg-gradient-to-r from-sky-500/15 via-amber-400/25 to-amber-500/15 shadow-[0_0_20px_rgb(var(--ac-400)/0.35)] pointer-events-none z-10" style={{ bottom: 18 }}></div>
          </div>
          <div ref={fxLayer} id="dm-fx" className="absolute inset-0 pointer-events-none z-30 overflow-visible" style={{ bottom: 0 }}></div>
          {state === 'done' && (
            <div className="absolute inset-0 bg-zinc-950/90 flex flex-col items-center justify-center gap-1 text-center p-3">
              <div className="text-2xl font-extrabold text-emerald-400">{s.score} {tx('puntos')}</div>
              <div className="text-[12px] text-zinc-300">{tx('Precisión')} {Math.round(accuracy(s) * 100)}% · {tx('Mejor racha')} {s.best} · {tx('Desviación media')} {Math.round(meanDev(s))} ms</div>
              <div className="flex gap-2 flex-wrap justify-center text-[10px] font-bold">{(Object.keys(s.counts) as Grade[]).map((g) => <span key={g} style={{ color: GRADE_COLOR[g] }}>{tx(GRADE_LABEL[g])}: {s.counts[g]}</span>)}</div>
              {challenge.current && <ChallengeOutcome c={challenge.current} score={s.score} tx={tx} />}
              <div className="w-full max-w-xs mt-1"><ChallengeShare score={s.score} gameName="Dos manos" tx={tx} toast={toast} again={!!challenge.current}
                make={(n) => ({ v: 1, g: 'dosmanos', s: s.score, n, seed: 'x', cfg: `${pid}|${ghost ? 1 : 0}`, bpm })} /></div>
              {s.score > 0 && <div className="w-full max-w-xs flex"><ShareCardButton tx={tx} toast={toast} text={`${s.score.toLocaleString()} ${tx('puntos en Dos manos de Trasteo')} 🥁 trasteo.app`}
                data={{ game: tx('Dos manos'), subtitle: `${tx(p.name)} · ${bpm} BPM`, big: s.score.toLocaleString(), bigLabel: tx('puntos'), stats: `${tx('Precisión')} ${Math.round(accuracy(s) * 100)}% · ${tx('racha')} ${s.best}`, cta: tx('¿Me superas?'), footer: tx('Juega gratis en trasteo.app') }} /></div>}
            </div>
          )}
        </div>

        <div className="flex gap-2">
          <Pad id="dm-pad-a" label={tx('A · Grave')} keys="F · A · Espacio" color={COLORS[0]} flash={flash[0]} onHit={(e) => hit(0, e)} />
          <Pad id="dm-pad-b" label={tx('B · Agudo')} keys="J · L" color={COLORS[1]} flash={flash[1]} onHit={(e) => hit(1, e)} />
        </div>
        <div className="flex gap-1.5">
          {!running && <button type="button" id="dm-start" onClick={begin} className="flex-1 py-2 rounded-xl bg-emerald-500 text-zinc-950 font-extrabold text-sm">{tx(state === 'done' ? 'Otra vez' : 'Empezar')}</button>}
          {state === 'paused' && <button type="button" onClick={() => run(R.current.fromCycle)} className="flex-1 py-2 rounded-xl bg-zinc-800 text-white font-bold text-sm">{tx('Continuar')}</button>}
          {running && <button type="button" onClick={pause} className="flex-1 py-2 rounded-xl bg-zinc-800 text-white font-bold text-sm"><i className="fa-solid fa-pause mr-1" aria-hidden="true"></i>{tx('Pausa')}</button>}
          {running && <button type="button" onClick={begin} className="flex-1 py-2 rounded-xl bg-zinc-800 text-white font-bold text-sm"><i className="fa-solid fa-rotate-right mr-1" aria-hidden="true"></i>{tx('Reintentar')}</button>}
        </div>
      </div>
    </div>
  );
}
