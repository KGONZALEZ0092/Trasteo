// Juego «Notas del mástil»: aprende dónde está cada nota. Dos modos: «¿Qué nota es?» (se ilumina una posición y
// eliges la nota) y «Encuéntrala» (te decimos la nota y la tocas en el mástil). Rondas de 60 segundos con racha y récord.
import { useEffect, useMemo, useRef, useState } from 'react';
import { usePrefs } from '../../state/prefs';
import { ensureAudio } from '../../audio/synth';
import { playStrumEvents } from '../../audio/guitar';
import { recordGameScore } from '../../features/games/scores';
import { bumpPracticeHistory } from '../../features/learn/learn';
import { track } from '../../features/analytics/usage';
import { NOTE_NAMES, OPEN_MIDI, RANGE_FRETS, takeFretNotesPreset, candidates, isNatural, nextQuestion, noteAt, pointsFor, type FretMode, type FretRange, type FretSettings, type Pos } from '../../features/games/fretNotes';
import { PercHeader } from './PercKit';
import { newSeed, takeChallenge, type Challenge } from '../../features/games/challenge';
import { rng, seedFrom } from '../../features/games/percussion';
import { ChallengeBanner, ChallengeOutcome, ChallengeShare } from './ChallengeKit';

const cfgOf = (s: FretSettings) => `${s.mode}|${s.range}|${s.strings.join('')}|${s.naturals ? 1 : 0}`;
function settingsFromCfg(cfg: string): FretSettings | null {
  const [mode, range, st, nat] = cfg.split('|');
  const strings = [...(st ?? '')].map(Number).filter((n) => n >= 0 && n <= 5);
  if (!['name', 'find'].includes(mode!) || !['low', 'mid', 'all'].includes(range!) || !strings.length) return null;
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

function Board({ range, target, marks, onTap, strings, focus }: { range: FretRange; target: Pos | null; marks: { p: Pos; ok: boolean }[]; onTap?(p: Pos): void; strings: number[]; focus?: number }) {
  const [lo, hi0] = RANGE_FRETS[range];
  const hi = Math.max(hi0, lo + 3);
  const first = lo === 0 ? 0 : lo;
  const count = hi - first + 1;
  const W = 360, H = 170, left = 26, top = 12, bottom = 22, fw = (W - left - 6) / count, sh = (H - top - bottom) / 5;
  const sy = (s: number) => top + (5 - s) * sh;
  const fx = (f: number) => (f === 0 ? left - 12 : left + (f - first - 0.5) * fw);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto select-none touch-manipulation" role="img" aria-label="Mástil">
      <rect x={left} y={top} width={W - left - 6} height={H - top - bottom} rx="4" fill="#2b1d14" />
      {Array.from({ length: count + 1 }, (_, i) => <line key={i} x1={left + i * fw} x2={left + i * fw} y1={top} y2={H - bottom} stroke={i === 0 && first === 0 ? '#f5f5f4' : '#78716c'} strokeWidth={i === 0 && first === 0 ? 4 : 1.3} />)}
      {[3, 5, 7, 9].filter((f) => f >= first + (first ? 0 : 1) && f <= hi).map((f) => <circle key={f} cx={fx(f)} cy={(top + H - bottom) / 2} r="4" fill="#57534e" />)}
      {hi >= 12 && 12 >= first && [1.5, 3.5].map((k) => <circle key={k} cx={fx(12)} cy={top + k * sh} r="4" fill="#57534e" />)}
      {Array.from({ length: 6 }, (_, s) => <line key={s} x1={left} x2={W - 6} y1={sy(s)} y2={sy(s)} stroke={focus === s ? '#fbbf24' : focus == null && strings.includes(s) ? '#e7e5e4' : '#57534e'} strokeWidth={(focus === s ? 1.6 : 0.7) + (5 - s) * 0.3} />)}
      {['E', 'A', 'D', 'G', 'B', 'e'].map((n, s) => <text key={n} x={6} y={sy(s) + 4} fontSize="10" fill="#a8a29e" fontWeight="700">{n}</text>)}
      {Array.from({ length: count }, (_, i) => first + i).filter((f) => f > 0).map((f) => <text key={f} x={fx(f)} y={H - 6} fontSize="10" textAnchor="middle" fill="#a8a29e">{f}</text>)}
      {onTap && (focus != null ? [focus] : strings).flatMap((s) => Array.from({ length: hi0 - lo + 1 }, (_, i) => lo + i).map((f) => (
        <rect key={`${s}-${f}`} data-pos={`${s}-${f}`} x={f === 0 ? 0 : fx(f) - fw / 2} y={sy(s) - sh / 2} width={f === 0 ? left : fw} height={sh} fill="transparent" onPointerDown={() => onTap({ string: s, fret: f })} style={{ cursor: 'pointer' }} />
      )))}
      {marks.map((m, i) => <circle key={i} cx={fx(m.p.fret)} cy={sy(m.p.string)} r="10" fill={m.ok ? '#10b981' : '#f43f5e'} opacity="0.9" pointerEvents="none" />)}
      {target && <g pointerEvents="none"><circle cx={fx(target.fret)} cy={sy(target.string)} r="11" fill="#f59e0b" stroke="#fff" strokeWidth="2" className="fretnote-pulse" /><text x={fx(target.fret)} y={sy(target.string) + 4} fontSize="11" textAnchor="middle" fontWeight="900" fill="#1c1917">?</text></g>}
    </svg>
  );
}

export function FretNotesView({ onBack }: { onBack(): void }) {
  const { tr, store, prefs, toast } = usePrefs();
  const { tx } = tr;
  const latin = prefs.notation === 'latin';
  const nm = (n: number) => (latin ? LATIN[NOTE_NAMES[n]!]! : NOTE_NAMES[n]!);
  const challenge = useRef<Challenge | null>(takeChallenge('notas'));
  const fixed = useRef(takeFretNotesPreset());
  const [set, setSet] = useState<FretSettings>(() => fixed.current || (challenge.current && settingsFromCfg(challenge.current.cfg)) || loadSettings());
  const [phase, setPhase] = useState<Phase>('idle');
  const [q, setQ] = useState<Pos | null>(null);
  const [left, setLeft] = useState(ROUND_SEC);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(0);
  const [hits, setHits] = useState(0);
  const [tries, setTries] = useState(0);
  const [marks, setMarks] = useState<{ p: Pos; ok: boolean }[]>([]);
  const [fb, setFb] = useState<{ ok: boolean; text: string } | null>(null);
  const [record, setRecord] = useState(() => Number(store.readScores().notasScore) || 0);
  const R = useRef({ asked: 0, misses: {} as Record<number, number>, timer: 0, wait: false, rand: Math.random as () => number, seed: '' });

  useEffect(() => { if (fixed.current) return; try { localStorage.setItem(KEY, JSON.stringify(set)); } catch { /* sin espacio */ } }, [set]);
  useEffect(() => () => clearInterval(R.current.timer), []);
  const pool = useMemo(() => candidates(set).length, [set]);

  const ask = (prev: Pos | null) => { const p = nextQuestion(set, prev, challenge.current ? {} : R.current.misses, R.current.rand); setQ(p); setMarks([]); R.current.asked = performance.now(); R.current.wait = false; };
  const start = () => {
    if (!pool) { toast(tx('Elige al menos una cuerda')); return; }
    ensureAudio(); track('game', 'notas');
    setScore(0); setStreak(0); setBest(0); setHits(0); setTries(0); setFb(null); R.current.misses = {};
    R.current.seed = challenge.current?.seed ?? newSeed(); R.current.rand = rng(seedFrom('notas-' + R.current.seed));
    setLeft(ROUND_SEC); setPhase('play'); ask(null);
    clearInterval(R.current.timer);
    const t0 = Date.now();
    R.current.timer = window.setInterval(() => {
      const l = Math.max(0, ROUND_SEC - Math.floor((Date.now() - t0) / 1000)); setLeft(l);
      if (l === 0) { clearInterval(R.current.timer); setPhase('done'); }
    }, 250);
  };
  useEffect(() => {
    if (phase !== 'done') return;
    setQ(null);
    if (recordGameScore(store, 'notas', score, best, set.mode)) { setRecord(score); if (score > 0) toast(tx('¡Nuevo récord!')); }
    bumpPracticeHistory(store, 'min', 1);
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const answer = (ok: boolean, shown: Pos) => {
    if (!q || R.current.wait) return;
    R.current.wait = true;
    const ms = performance.now() - R.current.asked;
    setTries((t) => t + 1);
    playPos(shown);
    if (ok) {
      const ns = streak + 1; setStreak(ns); setBest((b) => Math.max(b, ns)); setHits((h) => h + 1);
      setScore((s) => s + pointsFor(streak, ms));
      setFb({ ok: true, text: `${tx('¡Bien!')} ${nm(noteAt(q))}` });
      setTimeout(() => ask(q), 450);
    } else {
      setStreak(0);
      const n = noteAt(q); R.current.misses[n] = (R.current.misses[n] ?? 0) + 1;
      setFb({ ok: false, text: `${tx('Era')} ${nm(n)}` });
      setTimeout(() => ask(q), 1300);
    }
  };
  const onName = (n: number) => { if (q && set.mode === 'name') answer(n === noteAt(q), q); };
  const onTap = (p: Pos) => {
    if (!q || set.mode !== 'find' || R.current.wait) return;
    const ok = noteAt(p) === noteAt(q);
    setMarks(ok ? [{ p, ok: true }] : [{ p, ok: false }, ...candidates({ ...set, naturals: false, strings: [q.string] }).filter((c) => noteAt(c) === noteAt(q)).map((c) => ({ p: c, ok: true }))]);
    answer(ok, p);
  };

  const notesToShow = Array.from({ length: 12 }, (_, i) => i).filter((n) => !set.naturals || isNatural(n));
  const pct = tries ? Math.round((hits / tries) * 100) : 0;
  const chip = (on: boolean) => `px-2.5 py-1.5 rounded-lg text-[11px] font-bold border ${on ? 'bg-amber-500 border-amber-500 text-zinc-950' : 'bg-zinc-900 border-zinc-700 text-zinc-300'}`;

  return (
    <div id="view-fretnotes" className="game-noselect fixed inset-0 z-40 h-[100dvh] overflow-hidden bg-black text-white flex flex-col select-none game-safe">
      <PercHeader title="Notas del mástil" sub="Aprende dónde está cada nota" onBack={() => { clearInterval(R.current.timer); onBack(); }} tx={tx}
        right={<span className="text-[10px] text-zinc-400 whitespace-nowrap">{tx('Récord')}: <b className="text-amber-400">{record}</b></span>} />
      <div className="flex-1 overflow-y-auto px-3 py-3 max-w-2xl w-full mx-auto flex flex-col gap-3">
        {challenge.current && phase !== 'done' && <ChallengeBanner c={challenge.current} tx={tx} />}
        {phase !== 'play' && !challenge.current && !fixed.current && (
          <div className="space-y-2.5">
            <div className="flex gap-1.5">
              <button type="button" id="fn-mode-name" className={`flex-1 ${chip(set.mode === 'name')}`} onClick={() => setSet({ ...set, mode: 'name' as FretMode })}><i className="fa-solid fa-circle-question mr-1" aria-hidden="true"></i>{tx('¿Qué nota es?')}</button>
              <button type="button" id="fn-mode-find" className={`flex-1 ${chip(set.mode === 'find')}`} onClick={() => setSet({ ...set, mode: 'find' as FretMode })}><i className="fa-solid fa-location-crosshairs mr-1" aria-hidden="true"></i>{tx('Encuéntrala')}</button>
            </div>
            <div className="flex gap-1.5">
              {([['low', 'Trastes 0–5'], ['mid', 'Trastes 5–12'], ['all', 'Todo (0–12)']] as [FretRange, string][]).map(([r, l]) => <button key={r} type="button" className={`flex-1 ${chip(set.range === r)}`} onClick={() => setSet({ ...set, range: r })}>{tx(l)}</button>)}
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] text-zinc-400 font-bold uppercase mr-1">{tx('Cuerdas')}</span>
              {[0, 1, 2, 3, 4, 5].map((s) => <button key={s} type="button" aria-pressed={set.strings.includes(s)} className={chip(set.strings.includes(s))} onClick={() => setSet({ ...set, strings: set.strings.includes(s) ? set.strings.filter((x) => x !== s) : [...set.strings, s].sort() })}>{6 - s}ª {['E', 'A', 'D', 'G', 'B', 'e'][s]}</button>)}
            </div>
            <label className="flex items-center gap-2 text-[11px] text-zinc-300"><input type="checkbox" checked={set.naturals} onChange={(e) => setSet({ ...set, naturals: e.target.checked })} />{tx('Solo notas naturales (sin sostenidos)')}</label>
          </div>
        )}
        {phase === 'play' && (
          <div className="flex items-center justify-between text-xs font-bold">
            <span className={left <= 10 ? 'text-rose-400' : 'text-zinc-300'}><i className="fa-solid fa-stopwatch mr-1" aria-hidden="true"></i>{left}s</span>
            <span className="text-amber-400" id="fn-score">{score} {tx('pts')}</span>
            <span className={streak >= 5 ? 'text-orange-400' : 'text-zinc-300'}>{streak >= 5 ? '🔥 ' : ''}{tx('Racha')} {streak}</span>
          </div>
        )}
        {phase === 'play' && set.mode === 'find' && q && (
          <div className="text-center"><span className="text-[11px] text-zinc-400">{tx('Toca un')} </span><span id="fn-target" className="text-3xl font-black text-amber-400">{nm(noteAt(q))}</span><span className="text-[11px] text-zinc-400"> {tx('en la')} {6 - q.string}ª {tx('cuerda')}</span></div>
        )}
        <div className="rounded-xl overflow-hidden border border-zinc-800">
          <Board range={set.range} strings={set.strings} target={phase === 'play' && set.mode === 'name' ? q : null} marks={marks} focus={phase === 'play' && set.mode === 'find' && q ? q.string : undefined} onTap={phase === 'play' && set.mode === 'find' ? onTap : undefined} />
        </div>
        <div className={`h-6 text-center text-sm font-extrabold ${fb ? (fb.ok ? 'text-emerald-400' : 'text-rose-400') : ''}`} id="fn-feedback">{phase === 'play' ? fb?.text : ''}</div>
        {phase === 'play' && set.mode === 'name' && (
          <div id="fn-notes" className={`grid gap-1.5 ${notesToShow.length > 7 ? 'grid-cols-6' : 'grid-cols-7'}`}>
            {notesToShow.map((n) => <button key={n} type="button" data-note={NOTE_NAMES[n]} onClick={() => onName(n)} className="py-3 rounded-xl bg-zinc-900 border border-zinc-700 hover:border-amber-500 active:scale-95 text-sm font-extrabold">{nm(n)}</button>)}
          </div>
        )}
        {phase === 'done' && (
          <div id="fn-result" className="rounded-xl bg-zinc-900 border border-zinc-700 p-3 text-center">
            <div className="text-[11px] text-zinc-400 uppercase font-bold">{tx('Fin de la ronda')}</div>
            <div className="text-3xl font-black text-amber-400">{score} <span className="text-sm">{tx('pts')}</span></div>
            <div className="text-xs text-zinc-300 mt-1">{hits}/{tries} · {pct}% · {tx('Mejor racha')} {best}</div>
            {Object.keys(R.current.misses).length > 0 && <div className="text-[11px] text-zinc-400 mt-1.5">{tx('Repasa')}: {Object.entries(R.current.misses).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([n]) => nm(Number(n))).join(', ')}</div>}
          </div>
        )}
        {phase === 'done' && challenge.current && <ChallengeOutcome c={challenge.current} score={score} tx={tx} />}
        {phase === 'done' && <ChallengeShare score={score} gameName="Notas del mástil" tx={tx} toast={toast} again={!!challenge.current}
          make={(n) => ({ v: 1, g: 'notas', s: score, n, seed: R.current.seed, cfg: cfgOf(set) })} />}
        {phase === 'done' && challenge.current && <button type="button" onClick={() => { challenge.current = null; setPhase('idle'); }} className="text-[11px] text-zinc-400 underline">{tx('Salir del reto y elegir mis ajustes')}</button>}
        {phase !== 'play' && (
          <button type="button" id="fn-start" onClick={start} className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-sm"><i className="fa-solid fa-play mr-1.5" aria-hidden="true"></i>{phase === 'done' ? tx('Otra ronda') : tx('Empezar (60 s)')}</button>
        )}
        {phase === 'idle' && <p className="text-[11px] text-zinc-500 leading-snug">{tx('Truco: aprende primero las notas de la 6ª y la 5ª cuerda; son las que marcan dónde empiezan los acordes con cejilla. Las notas que falles saldrán más a menudo.')}</p>}
      </div>
    </div>
  );
}
