// Ventana «Aprende» (lessons-modal de la app actual): Camino, Teoría, Ritmos, Cambios y Oído en la v3.
// «Arpegios» abre el diccionario en esa pestaña, como la app actual. Los pasos del camino que son juegos
// (Salto y Mástil) y los botones de práctica de Ritmos aún abren esos juegos en la app actual (bloque 9).
import { micSource } from '../../audio/micInput';
import { Fragment, useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import { ensureAudio } from '../../audio/synth';
import { playTechnique } from '../../audio/techniques';
import { playGuitarNotes } from '../../audio/guitar';
import { playChordAudio } from '../../audio/chordSound';
import { getSupabase } from '../../data/supabase';
import {
  EAR_LEVELS, LEARN_PATH, LEVEL_OPTIONS, PATH_NODES, SUCCESS_NOTES, boardRoles, checkAchievements, earAnswer, earBest, earLabel, earNew, earNotes,
  lessonChordNotes, lessonFretboardSvg, lessonIntervalNotes, lessonPosNotes, lessonScaleNotes, lessonsFor, lessonsProgress, loadLessonTexts, markLessonDone,
  newEarState, noteNameFromPc, pathIsDone, pathNodeUnlocked, setPathLevel, takePathStart, type EarMode, type EarState, type Pluck,
} from '../../features/learn/learn';
import { lessonMicStep } from '../../features/learn/micDetect';
import { syncWeeklyTasks, weeklyEvent } from '../../features/progress/weekly';
import { formatChordDisplay, SHARP_NOTES } from '../../music/notes';
import { accentHex } from '../../music/diagram';
import { useOptionalAuth } from '../../state/auth';
import { useLibrary } from '../../state/library';
import { routinePathTouched } from '../../features/learn/rhythms';
import { usePrefs } from '../../state/prefs';
import { showBadgeUnlock } from '../badgeUnlock';
import { openView } from '../nav/legacy';
import { ChangesTab } from './ChangesTab';
import { RhythmsTab } from './RhythmsTab';
import { RiffsTab } from './RiffsTab';
import { MicLevelMeter } from '../common/MicLevelMeter';
import { FifthsWheel } from '../tools/FifthsWheel';

export type LearnTab = 'path' | 'theory' | 'rhythms' | 'riffs' | 'changes' | 'ear' | 'arpeggios';
const TABS: [LearnTab, string, string, string][] = [
  ['path', 'fa-route', 'Camino', ''], ['theory', 'fa-book-open', 'Teoría', ''], ['rhythms', 'fa-drum', 'Ritmos', ''], ['riffs', 'fa-music', 'Riffs', ''],
  ['changes', 'fa-stopwatch', 'Cambios', ''], ['ear', 'fa-ear-listen', 'Oído', ''], ['arpeggios', 'fa-hand', 'Arpegios', ''],
];
const LISTEN_BTN = 'px-2.5 py-1.5 rounded-lg bg-stone-900 text-white text-[11px] font-bold';
const OPT_BASE = 'lesson-opt w-full text-left px-2.5 py-1.5 rounded-lg bg-white border border-[#E6DEC8] text-xs font-semibold';
const OPT_OK = 'lesson-opt w-full text-left px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white border border-emerald-600 text-xs font-semibold';
const OPT_BAD = 'lesson-opt w-full text-left px-2.5 py-1.5 rounded-lg bg-rose-50 border border-rose-300 text-rose-800 text-xs font-semibold';
const NODE_ICON = { lesson: 'fa-book-open', salto: 'fa-drum', mastil: 'fa-guitar', ear: 'fa-ear-listen', eco: 'fa-repeat', dosmanos: 'fa-hands' } as const;
const NODE_KIND = { lesson: 'Lección', salto: 'Ritmo · Mástil', mastil: 'Acordes · Mástil', ear: 'Oído', eco: 'Ritmo · Eco rítmico', dosmanos: 'Ritmo · Dos manos' } as const;
const EAR_MODES: [EarMode, string][] = [['intervals', 'Intervalos'], ['chords', 'Tipos de acorde'], ['degrees', 'Notas en la tonalidad']];

// Mismas notas y tiempos que la app actual, con la guitarra acústica de Ritmos y arpegios.
const play = (list: Pluck[]) => { ensureAudio(); void playGuitarNotes(list.map((n) => ({ ...n }))); };

type MicState = { stream: MediaStream; src: AudioNode; raf: number; hits: number; last: number };
type MicStatus = { kind: 'none' } | { kind: 'text'; text: string } | { kind: 'success' };

export function LessonsModal({ tab, onTab, onClose, onOpenArpeggios }: {
  tab: LearnTab | null; onTab(t: LearnTab): void; onClose(): void; onOpenArpeggios(): void;
}) {
  const { store, prefs, tr, toast } = usePrefs();
  const { tx } = tr;
  const user = useOptionalAuth()?.user ?? null;
  const { setlists } = useLibrary();
  const [, setRev] = useState(0);
  const refresh = () => setRev((r) => r + 1);
  const scores = store.readScores();
  const [lessonTexts, setLessonTexts] = useState<{ lang: string; texts: Awaited<ReturnType<typeof loadLessonTexts>> } | null>(null);
  useEffect(() => {
    let alive = true;
    const lang = prefs.uiLanguage;
    void loadLessonTexts(lang).then((texts) => { if (alive) setLessonTexts({ lang, texts }); }).catch(() => {});
    return () => { alive = false; };
  }, [prefs.uiLanguage]);
  const lessons = lessonsFor(prefs.uiLanguage, lessonTexts && lessonTexts.lang === prefs.uiLanguage ? lessonTexts.texts : null);
  const [lessonIdx, setLessonIdx] = useState(-1);
  const [quiz, setQuiz] = useState<{ wrong: number[]; okShown: boolean; last: boolean | null }>({ wrong: [], okShown: false, last: null });
  const [askLevel, setAskLevel] = useState(false);
  // Como en la app actual, el recuadro «Ejercicio · completado» refleja cómo estaba la lección al abrirla.
  const [doneAtOpen, setDoneAtOpen] = useState(false);
  const [ear, setEar] = useState<EarState>(newEarState);
  const [lastAns, setLastAns] = useState<{ ok: boolean; val: string } | null>(null);
  const [micStatus, setMicStatus] = useState<MicStatus>({ kind: 'none' });
  const [micOn, setMicOn] = useState(false);
  const [remount, setRemount] = useState(0);
  const mic = useRef<MicState | null>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const earTimer = useRef<number | undefined>(undefined);

  const stopMic = useCallback(() => {
    const m = mic.current;
    if (m) { cancelAnimationFrame(m.raf); try { m.src.disconnect(); } catch { /* ya desconectado */ } m.stream.getTracks().forEach((t) => t.stop()); }
    mic.current = null;
    setMicOn(false);
  }, []);
  useEffect(() => () => { stopMic(); clearTimeout(earTimer.current); }, [stopMic]);

  const pendingLesson = useRef(-1); // lección que abrir al llegar a Teoría desde el Camino
  // Cambio de pestaña (setLearnTab): para el micrófono; Teoría vuelve a la lista; Arpegios abre el diccionario.
  useEffect(() => {
    stopMic();
    if (tab === 'theory') { const i = pendingLesson.current; pendingLesson.current = -1; if (i >= 0) openLesson(i); else setLessonIdx(-1); }
    if (tab === 'arpeggios') onOpenArpeggios();
    scroll.current?.scrollTo(0, 0);
  }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps

  // Escape cierra Aprende (como closeLessons en la app actual).
  const closeRef = useRef<() => void>(() => {});
  useEffect(() => {
    if (!tab || tab === 'arpeggios') return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) closeRef.current(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [tab]);

  const goTab = (t: LearnTab) => {
    // Pulsar otra vez Ritmos o Cambios los vuelve a pintar: para la demostración o cancela el minuto, como setLearnTab.
    if (t === tab && (t === 'rhythms' || t === 'changes')) { setRemount((x) => x + 1); return; }
    if (t === tab && t === 'theory') { setLessonIdx(-1); return; }
    onTab(t);
  };

  const lessonDone = (id: string, how: 'quiz' | 'mic') => {
    const msg = markLessonDone(store, id, how);
    if (msg) {
      toast(tx(msg));
      const fresh = checkAchievements(store, setlists.some((s) => !!s.shared));
      if (fresh.length) setTimeout(() => showBadgeUnlock(fresh, tx), 1400);
    }
    refresh();
  };

  const openLesson = (i: number) => {
    stopMic(); setMicStatus({ kind: 'none' }); setQuiz({ wrong: [], okShown: false, last: null });
    setDoneAtOpen(i >= 0 && !!lessonsProgress(store.readScores())[lessons[i]?.id ?? '']);
    setLessonIdx(i);
    scroll.current?.scrollTo(0, 0);
    // Abrir la lección del camino que propone la rutina de hoy cuenta como hecho ese paso de la rutina.
    const lid = lessons[i]?.id;
    if (lid) { const m = routinePathTouched(store, 'lesson:' + lid); if (m) toast(tx(m)); }
  };

  // ---- Micrófono del ejercicio (lessonToggleMic) ----
  const toggleMic = async (idx: number) => {
    if (mic.current) { stopMic(); return; }
    const l = lessons[idx]; if (!l) return;
    if (!navigator.mediaDevices?.getUserMedia) { setMicStatus({ kind: 'text', text: 'Tu navegador no permite usar el micrófono.' }); return; }
    try {
      const ctx = ensureAudio(); if (!ctx) throw new Error('sin audio');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      const src = micSource(ctx, stream);
      const an = ctx.createAnalyser();
      an.fftSize = 8192;
      an.smoothingTimeConstant = 0;
      src.connect(an);
      const timeBuf = new Float32Array(4096);
      const freqBuf = new Float32Array(an.frequencyBinCount);
      const m: MicState = { stream, src, raf: 0, hits: 0, last: 0 };
      mic.current = m;
      setMicOn(true);
      setMicStatus({ kind: 'text', text: 'Te escucho… toca cuando quieras.' });
      const loop = (ts: number) => {
        if (mic.current !== m) return;
        m.raf = requestAnimationFrame(loop);
        if (ts - m.last < (l.mic.type === 'chord' ? 140 : 60)) return;
        m.last = ts;
        an.getFloatTimeDomainData(timeBuf);
        if (l.mic.type === 'chord') an.getFloatFrequencyData(freqBuf);
        const r = lessonMicStep(l.mic.type, l.mic.target, m.hits, timeBuf, l.mic.type === 'chord' ? freqBuf : null, ctx.sampleRate, an.fftSize);
        m.hits = r.hits;
        if (r.heard) {
          const name = l.mic.type === 'note' ? noteNameFromPc((SHARP_NOTES as readonly string[]).indexOf(r.heard), prefs.notation) : formatChordDisplay(r.heard, prefs.notation);
          setMicStatus({ kind: 'text', text: `Oigo: ${name}` });
        }
        if (r.success) {
          stopMic();
          setMicStatus({ kind: 'success' });
          try { play(SUCCESS_NOTES); } catch { /* sin audio */ }
          lessonDone(l.id, 'mic');
        }
      };
      m.raf = requestAnimationFrame(loop);
    } catch {
      setMicStatus({ kind: 'text', text: 'No pude acceder al micrófono: revisa el permiso.' });
    }
  };

  const playChordName = (ch: string) => { ensureAudio(); const n = lessonChordNotes(ch); if (n) play(n); else playChordAudio(ch, prefs.instrument); };
  const onBoardClick = (e: MouseEvent<HTMLDivElement>) => {
    const el = (e.target as Element).closest('[data-s]');
    if (el) play(lessonPosNotes(Number(el.getAttribute('data-s')), Number(el.getAttribute('data-f'))));
  };

  // ---- Oído ----
  const earPlayNow = (e: EarState, slow = false) => play(earNotes(e, slow));
  const earNext = (e0: EarState = ear) => {
    const e = earNew(e0);
    setEar(e); setLastAns(null);
    clearTimeout(earTimer.current);
    earTimer.current = window.setTimeout(() => earPlayNow(e), 250);
  };
  const earPick = (val: number | string) => {
    const r = earAnswer(store, ear, val);
    if (!r) return;
    if (r.pathMsg) { const m = r.pathMsg; setTimeout(() => toast(tx(m)), 1200); }
    if (r.weekly) {
      const w = weeklyEvent(store, 'ear:' + r.ear.mode);
      if (w) setTimeout(() => toast(tx(w)), 1800);
      if (user) void syncWeeklyTasks(getSupabase(), store);
    }
    if (r.levelUp) toast(tx('¡Subes de nivel en el entrenador de oído!'));
    setEar(r.ear); setLastAns({ ok: r.ok, val: String(val) });
  };
  const earSetMode = (k: EarMode) => { clearTimeout(earTimer.current); setEar((e) => ({ ...e, mode: k, level: 0, streak: 0, q: null })); setLastAns(null); };

  // ---- Camino ----
  const startNode = (i: number) => {
    const n = PATH_NODES[i];
    if (!n || !pathNodeUnlocked(scores, i)) { toast(tx('Completa antes los pasos anteriores')); return; }
    if (n.type === 'lesson') { const li = lessons.findIndex((l) => l.id === n.ref); if (tab === 'theory') openLesson(li); else { pendingLesson.current = li; onTab('theory'); } return; }
    if (n.type === 'ear') { onTab('ear'); earSetMode(n.ref as EarMode); toast(tx('Consigue 5 aciertos seguidos')); return; }
    stopMic();
    openView(`camino-${i}`); // el Mástil ya está en la v3; el Salto se abre en la clásica
  };
  // Desde «Tu rutina de hoy»: abre directamente el paso que toca.
  useEffect(() => {
    if (tab !== 'path') return;
    const i = takePathStart();
    if (i != null) setTimeout(() => startNode(i), 0);
  }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!tab || tab === 'arpeggios') return null;
  const levelAsked = !!scores.pathLevelAsked && !askLevel;
  const prog = lessonsProgress(scores);
  const done = lessons.filter((l) => prog[l.id]).length;
  const l = tab === 'theory' && lessonIdx >= 0 ? lessons[lessonIdx] : undefined;
  const title = tab === 'path' ? 'Tu camino' : tab === 'ear' ? 'Entrenador de oído' : tab === 'rhythms' ? 'Ritmos' : tab === 'riffs' ? 'Riffs para puntear' : tab === 'changes' ? 'Cambios en un minuto' : l ? `Lección ${lessonIdx + 1} de ${lessons.length}` : 'Aprende teoría';

  const close = () => { stopMic(); clearTimeout(earTimer.current); onClose(); };
  closeRef.current = close;

  return (
    <div id="lessons-modal" className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="lessons-title" className="bg-[#FFFDF9] rounded-2xl w-full max-w-lg lg:max-w-5xl max-h-[90vh] flex flex-col shadow-2xl border border-[#E6DEC8]">
        <div className="flex items-center justify-between gap-2 px-4 pt-3 pb-2 border-b border-[#EFE9DC]">
          <h3 className="text-sm font-extrabold text-stone-900"><i className="fa-solid fa-graduation-cap text-sky-600 mr-1.5" aria-hidden="true"></i><span id="lessons-title">{tx(title)}</span></h3>
          <button type="button" onClick={close} aria-label={tx('Cerrar')} className="w-7 h-7 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs"><i className="fa-solid fa-xmark" aria-hidden="true"></i></button>
        </div>
        <div id="learn-tabs" className="shrink-0 flex gap-0.5 bg-[#F7F4EE] border border-[#E6DEC8] rounded-xl p-0.5 mx-4 mt-2 overflow-x-auto no-scrollbar">
          {TABS.map(([k, icon, label, extra]) => (
            <button key={k} type="button" id={`learn-tab-${k}`} onClick={() => goTab(k)}
              className={'flex-1 py-1 rounded-lg text-[11px] font-bold transition ' + (k === tab ? 'bg-amber-500 text-zinc-950' : 'text-stone-600') + extra}>
              <i className={`fa-solid ${icon} mr-1`} aria-hidden="true"></i>{tx(label)}
            </button>
          ))}
        </div>
        <div id="lessons-scroll" ref={scroll} className="overflow-y-auto px-4 py-3"><div id="lessons-body">
          {tab === 'path' && (!levelAsked ? (
            <>
              <div className="text-center py-2">
                <div className="w-14 h-14 rounded-full mx-auto mb-2 flex items-center justify-center text-white text-xl" style={{ background: 'linear-gradient(135deg, rgb(var(--ac-400)), rgb(var(--ac-700)))' }}><i className="fa-solid fa-route" aria-hidden="true"></i></div>
                <div className="text-base font-extrabold text-stone-900">{tx('¿Cuál es tu nivel?')}</div>
                <p className="text-xs text-stone-600 mt-1 mb-3">{tx('Así empiezas en el punto justo del camino. Podrás cambiarlo cuando quieras.')}</p>
              </div>
              <div className="grid gap-1.5">{LEVEL_OPTIONS.map(([lbl, u]) => (
                <button key={u} type="button" onClick={() => { const msg = setPathLevel(store, u); setAskLevel(false); refresh(); toast(tx(msg)); }} className="w-full text-left px-3 py-2.5 rounded-xl bg-white border border-[#E6DEC8] hover:border-amber-400 text-sm font-bold text-stone-800">
                  {tx(lbl)}<span className="block text-[11px] font-normal text-stone-500">{tx(`Empiezas en: ${LEARN_PATH[u]!.title}`)}</span>
                </button>))}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between mb-2"><span className="text-xs text-stone-600">{tx(`${PATH_NODES.filter((n) => pathIsDone(scores, n)).length} de ${PATH_NODES.length} pasos superados`)}</span><button type="button" onClick={() => setAskLevel(true)} className="text-[11px] text-stone-500 underline">{tx('Cambiar nivel')}</button></div>
              {LEARN_PATH.map((u, ui) => {
                const skipped = ui < (Number(scores.pathStart) || 0);
                const base = PATH_NODES.findIndex((n) => n.unit === ui);
                return (
                  <div key={ui}>
                    <div className="mt-3 mb-1.5 flex items-center gap-2"><span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs ${skipped ? 'bg-stone-200 text-stone-500' : 'bg-amber-100 text-amber-800'}`}><i className={`fa-solid ${u.icon}`} aria-hidden="true"></i></span><span className="text-xs font-extrabold uppercase text-stone-700">{tx(`Nivel ${ui + 1} · ${u.title}`)}</span>{skipped && <span className="text-[10px] text-stone-400">{tx('(opcional)')}</span>}</div>
                    <div className="relative pl-6">
                      {u.nodes.map((n, k) => {
                        const i = base + k;
                        const isDone = pathIsDone(scores, n), open = pathNodeUnlocked(scores, i);
                        return [
                          <div key={`l${k}`} className="absolute left-2.5 w-0.5 bg-[#E6DEC8]" style={{ top: `${k * 52}px`, height: '52px' }}></div>,
                          <button key={`b${k}`} type="button" data-path-node={i} onClick={() => startNode(i)} className={`relative w-full flex items-center gap-2 mb-1.5 text-left rounded-xl px-2.5 py-2 border ${isDone ? 'bg-emerald-50 border-emerald-300' : open ? 'bg-white border-amber-300 shadow-sm' : 'bg-stone-50 border-[#E6DEC8] opacity-60'}`}>
                            <span className={`absolute -left-5 w-4 h-4 rounded-full border-2 ${isDone ? 'bg-emerald-500 border-emerald-500' : open ? 'bg-amber-400 border-amber-500' : 'bg-white border-stone-300'}`}></span>
                            <i className={`fa-solid ${isDone ? 'fa-check text-emerald-600' : open ? NODE_ICON[n.type] + ' text-amber-700' : 'fa-lock text-stone-400'} w-4 text-center text-xs`} aria-hidden="true"></i>
                            <span className="min-w-0 flex-1"><span className="block text-[10px] font-bold text-stone-500">{tx(NODE_KIND[n.type])}</span><span className="block text-xs font-extrabold text-stone-900 truncate">{tx(n.label)}</span></span>
                            {open && !isDone && <span className="text-[10px] font-extrabold text-amber-700">{tx('Empezar')}</span>}
                          </button>,
                        ];
                      })}
                    </div>
                  </div>
                );
              })}
            </>
          ))}

          {tab === 'theory' && !l && (
            <>
              <p className="text-xs text-stone-600 mb-2">{tx('Lecciones de 2 minutos para entender lo que tocas, siempre sobre el mástil. Cada una acaba con un ejercicio con tu guitarra.')}</p>
              <div className="h-2 rounded-full bg-stone-200 overflow-hidden mb-1"><div className="h-full" style={{ width: `${Math.round(done / lessons.length * 100)}%`, background: 'rgb(var(--ac-500))' }}></div></div>
              <div className="text-[10px] font-bold text-stone-500 mb-3">{tx(`${done} de ${lessons.length} completadas`)}</div>
              {lessons.map((x, i) => (
                <button key={x.id} type="button" onClick={() => openLesson(i)} className={`w-full flex items-center gap-2.5 bg-white border ${prog[x.id] ? 'border-emerald-300' : 'border-[#E6DEC8]'} rounded-xl px-2.5 py-2 mb-1.5 text-left hover:border-amber-400 transition`}>
                  <span className={`w-8 h-8 rounded-full shrink-0 flex items-center justify-center ${prog[x.id] ? 'bg-emerald-600 text-white' : 'bg-amber-100 text-amber-800'}`}><i className={`fa-solid ${prog[x.id] ? 'fa-check' : x.icon} text-xs`} aria-hidden="true"></i></span>
                  <span className="flex-1 min-w-0"><span className="block text-[10px] font-bold text-stone-500">{tx(`Lección ${i + 1}`)}</span><span className="block text-xs font-extrabold text-stone-900 truncate">{x.title}</span></span>
                  <i className="fa-solid fa-chevron-right text-stone-400 text-[10px]" aria-hidden="true"></i>
                </button>
              ))}
            </>
          )}

          {l && (() => {
            const isDone = doneAtOpen;
            const roles = l.board ? boardRoles(l.board) : null;
            return (
              <Fragment key={lessonIdx}>
                <button type="button" onClick={() => openLesson(-1)} className="text-[11px] text-stone-500 mb-2"><i className="fa-solid fa-arrow-left mr-1" aria-hidden="true"></i>{tx('Todas las lecciones')}</button>
                <h4 className="text-base font-extrabold text-stone-900 mb-2"><i className={`fa-solid ${l.icon} text-amber-600 mr-1.5`} aria-hidden="true"></i>{l.title}</h4>
                <div className="space-y-2 text-[13px] leading-relaxed text-stone-700">{l.body.map((p, k) => <p key={k} dangerouslySetInnerHTML={{ __html: p }} />)}</div>
                {l.board && roles && (
                  <>
                    <div className="mt-3 rounded-xl overflow-hidden border border-[#E6DEC8] bg-[#1C1410] p-1.5" onClick={onBoardClick}
                      dangerouslySetInnerHTML={{ __html: lessonFretboardSvg(l.board, { leftHanded: prefs.leftHanded, notation: prefs.notation, accent: (s) => accentHex(s) }) }} />
                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-stone-500 mt-1">
                      <span><span className="inline-block w-2.5 h-2.5 rounded-full align-middle mr-1" style={{ background: accentHex(600) }}></span>{tx('Raíz')}</span>
                      {roles.third && <span><span className="inline-block w-2.5 h-2.5 rounded-full align-middle mr-1 bg-sky-600"></span>{tx('Tercera')}</span>}
                      {roles.fifth && <span><span className="inline-block w-2.5 h-2.5 rounded-full align-middle mr-1 bg-emerald-600"></span>{tx('Quinta')}</span>}
                      {roles.seventh && <span><span className="inline-block w-2.5 h-2.5 rounded-full align-middle mr-1 bg-purple-600"></span>{tx('Séptima')}</span>}
                      <span>{tx('Toca el mástil para oír cada nota')}</span>
                    </div>
                  </>
                )}
                {l.id === 'quintas' && <FifthsWheel />}
                {(l.listen?.length || l.listenChords?.length || l.listenScale || l.progressions?.length || l.techniques?.length) ? (
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {(l.listen || []).map((x, k) => <button key={`i${k}`} type="button" onClick={() => play(lessonIntervalNotes(x.interval))} className={LISTEN_BTN}><i className="fa-solid fa-volume-high mr-1" aria-hidden="true"></i>{x.label}</button>)}
                    {(l.techniques || []).map((x, k) => <button key={`t${k}`} type="button" data-tech={x.kind} onClick={() => void playTechnique(x.kind)} className={LISTEN_BTN}><i className="fa-solid fa-volume-high mr-1" aria-hidden="true"></i>{x.label}</button>)}
                    {(l.listenChords || []).map((x, k) => <button key={`c${k}`} type="button" onClick={() => playChordName(x.chord)} className={LISTEN_BTN}><i className="fa-solid fa-volume-high mr-1" aria-hidden="true"></i>{x.label}</button>)}
                    {l.listenScale && <button type="button" onClick={() => play(lessonScaleNotes(l))} className={LISTEN_BTN}><i className="fa-solid fa-volume-high mr-1" aria-hidden="true"></i>{tx('Escuchar la escala')}</button>}
                    {(l.progressions || []).map((p, k) => (
                      <button key={`p${k}`} type="button" onClick={() => { ensureAudio(); p.chords.forEach((ch, j) => setTimeout(() => playChordName(ch), j * 950)); }} className={LISTEN_BTN}>
                        <i className="fa-solid fa-play mr-1" aria-hidden="true"></i>{p.label} <span className="font-normal text-stone-300">({p.chords.map((c) => formatChordDisplay(c, prefs.notation)).join(' ')})</span>
                      </button>
                    ))}
                  </div>
                ) : null}
                <div className={`mt-4 rounded-2xl border-2 ${isDone ? 'border-emerald-400 bg-emerald-50' : 'border-amber-300 bg-amber-50'} p-3`}>
                  <div className={`text-[11px] font-extrabold uppercase ${isDone ? 'text-emerald-800' : 'text-amber-900'} mb-1`}><i className="fa-solid fa-guitar mr-1" aria-hidden="true"></i>{tx(isDone ? 'Ejercicio · completado' : 'Ejercicio')}</div>
                  <div className="text-sm font-bold text-stone-900 mb-2">{l.mic.label}</div>
                  <button type="button" id="lesson-mic-btn" onClick={() => void toggleMic(lessonIdx)} className="w-full py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold">
                    {micOn ? <><i className="fa-solid fa-stop mr-1" aria-hidden="true"></i>{tx('Dejar de escuchar')}</> : <><i className="fa-solid fa-microphone mr-1" aria-hidden="true"></i>{tx('Escuchar mi guitarra')}</>}
                  </button>
                  <div id="lesson-mic-status" className="text-[11px] text-stone-600 mt-1.5 min-h-[1rem]" aria-live="polite">
                    {micStatus.kind === 'text' ? tx(micStatus.text) : micStatus.kind === 'success' ? <span className="text-emerald-700 font-extrabold">{tx('¡Perfecto, lo has clavado! 🎸')}</span> : null}
                  </div>
                  <MicLevelMeter tx={tx} className="mt-1.5" />
                  <details className="mt-2">
                    <summary className="text-[11px] font-bold text-stone-600 cursor-pointer">{tx('No tengo la guitarra a mano: responder una pregunta')}</summary>
                    <div className="mt-2">
                      <div className="text-xs font-bold text-stone-800 mb-1.5">{l.quiz.q}</div>
                      <div className="grid gap-1.5">{l.quiz.options.map((o, k) => (
                        <button key={k} type="button" onClick={() => {
                          const ok = k === l.quiz.answer;
                          setQuiz((q) => ({ wrong: ok || q.wrong.includes(k) ? q.wrong : [...q.wrong, k], okShown: q.okShown || ok, last: ok }));
                          if (ok) lessonDone(l.id, 'quiz');
                        }} className={quiz.okShown && k === l.quiz.answer ? OPT_OK : quiz.wrong.includes(k) ? OPT_BAD : OPT_BASE}>{o}</button>
                      ))}</div>
                      <div id="lesson-quiz-feedback" className="text-[11px] mt-1.5">
                        {quiz.last === true ? <><span className="text-emerald-700 font-bold">{tx('¡Correcto!')}</span> {l.quiz.explain}</> : quiz.last === false ? <><span className="text-rose-700 font-bold">{tx('Casi.')}</span> {tx('Vuelve a leer la lección e inténtalo otra vez.')}</> : null}
                      </div>
                    </div>
                  </details>
                </div>
                <div className="flex gap-2 mt-3">
                  {lessonIdx > 0 && <button type="button" onClick={() => openLesson(lessonIdx - 1)} className="flex-1 py-2 rounded-xl bg-stone-100 text-stone-800 text-xs font-bold"><i className="fa-solid fa-arrow-left mr-1" aria-hidden="true"></i>{tx('Anterior')}</button>}
                  {lessonIdx < lessons.length - 1
                    ? <button type="button" onClick={() => openLesson(lessonIdx + 1)} className="flex-1 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold">{tx('Siguiente')}<i className="fa-solid fa-arrow-right ml-1" aria-hidden="true"></i></button>
                    : <button type="button" onClick={() => openLesson(-1)} className="flex-1 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold">{tx('Terminar')}</button>}
                </div>
              </Fragment>
            );
          })()}

          {tab === 'rhythms' && <RhythmsTab key={remount} />}
          {tab === 'riffs' && <RiffsTab />}
          {tab === 'changes' && <ChangesTab key={remount} />}

          {tab === 'ear' && (
            <>
              <p className="text-xs text-stone-600 mb-2">{tx('Escucha y responde. Cada 10 aciertos seguidos subes de nivel.')}</p>
              <div className="flex gap-1 mb-2">{EAR_MODES.map(([k, n]) => (
                <button key={k} type="button" onClick={() => earSetMode(k)} className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold border ${ear.mode === k ? 'bg-stone-900 border-stone-900 text-white' : 'bg-white border-[#DED5C1] text-stone-700'}`}>{tx(n)}</button>
              ))}</div>
              <div className="flex items-center justify-between text-[11px] text-stone-500 mb-2">
                <span>{tx(`Nivel ${ear.level + 1} de 3 · ${EAR_LEVELS[ear.mode][ear.level]!.length} opciones`)}</span>
                <span>{tx('Racha')} <b className="text-stone-900">{ear.streak}</b> {tx(`· mejor ${earBest(store, ear.mode)} · ${ear.total ? Math.round(ear.right / ear.total * 100) : 0}% aciertos`)}</span>
              </div>
              {!ear.q ? (
                <button type="button" onClick={() => earNext()} className="w-full py-3 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-extrabold"><i className="fa-solid fa-ear-listen mr-1.5" aria-hidden="true"></i>{tx('Empezar')}</button>
              ) : (
                <>
                  <div className="flex gap-1.5 mb-2">
                    <button type="button" onClick={() => earPlayNow(ear)} className="flex-1 py-2 rounded-xl bg-stone-900 text-white text-xs font-bold"><i className="fa-solid fa-volume-high mr-1" aria-hidden="true"></i>{tx('Repetir')}</button>
                    {ear.mode !== 'degrees' && <button type="button" onClick={() => earPlayNow(ear, true)} className="flex-1 py-2 rounded-xl bg-stone-100 text-stone-800 text-xs font-bold"><i className="fa-solid fa-person-walking mr-1" aria-hidden="true"></i>{tx('Más despacio')}</button>}
                  </div>
                  <div className="text-[11px] text-stone-600 mb-1.5">{tx(ear.mode === 'intervals' ? '¿Qué distancia hay entre las dos notas?' : ear.mode === 'chords' ? '¿Qué tipo de acorde suena?' : 'Tras la cadencia en Do, ¿qué grado de la escala suena al final?')}</div>
                  <div className="grid grid-cols-2 gap-1.5">{ear.q.opts.map((v) => {
                    let cls = 'bg-white border-[#E6DEC8] text-stone-800';
                    if (ear.answered && String(v) === String(ear.q!.pick)) cls = 'bg-emerald-600 border-emerald-600 text-white';
                    else if (ear.answered && lastAns && String(v) === lastAns.val) cls = 'bg-rose-50 border-rose-300 text-rose-800';
                    return <button key={String(v)} type="button" onClick={() => earPick(String(v))} className={`py-2 rounded-xl border text-xs font-bold ${cls}`}>{tx(earLabel(ear.mode, v))}</button>;
                  })}</div>
                  {ear.answered && lastAns && (
                    <>
                      <div className={`mt-2 text-xs font-bold ${lastAns.ok ? 'text-emerald-700' : 'text-rose-700'}`}>{lastAns.ok ? tx('¡Correcto!') : tx('Era: ') + tx(earLabel(ear.mode, ear.q.pick))}</div>
                      <button type="button" onClick={() => earNext()} className="mt-2 w-full py-2 rounded-xl bg-amber-600 text-white text-xs font-bold">{tx('Siguiente')}</button>
                    </>
                  )}
                </>
              )}
            </>
          )}
        </div></div>
      </div>
    </div>
  );
}
