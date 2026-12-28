// Paneles de la lista: «Tu rutina de hoy» y «Reto semanal». Traslado de renderDailyRoutine() y
// renderWeeklyChallenge() de index.html, con el mismo marcado, las mismas clases y el mismo estado guardado
// (trasteo_scores_v1 → routine, routineCollapsed, weekly, weeklyCollapsed), compartido con la app actual.
// Las tareas de ritmo (antes en el Salto) se practican en Héroe del Mástil; el ranking se abre en la app clásica.
import { SignInLink } from '../account/SignInLink';
import { setPercStart } from '../../features/games/percussion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { localDayKey, SCORES_EVENT } from '../../data/localStore';
import { getSupabase } from '../../data/supabase';
import { PATH_NODES, pathNextNodes, setPathStart } from '../../features/learn/learn';
import { RHYTHM_LIBRARY, routineMark, routinePathKey, routineWarmKind } from '../../features/learn/rhythms';
import { currentWeeklyChallenge, loadWeeklyParticipants, syncWeeklyTasks, weeklyDaysLeft, weeklyRoutineDay, weeklyState } from '../../features/progress/weekly';
import { useLibrary } from '../../state/library';
import { useOptionalAuth } from '../../state/auth';
import { usePrefs } from '../../state/prefs';
import { openView } from '../nav/legacy';

type Scores = Record<string, unknown>;
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? v as Record<string, unknown> : {});

/** Lee trasteo_scores_v1 y se vuelve a pintar cuando otra pantalla lo cambia. */
function useScores(): [Scores, () => void] {
  const { store } = usePrefs();
  const [scores, setScores] = useState(() => store.readScores());
  useEffect(() => {
    const on = () => setScores(store.readScores());
    window.addEventListener(SCORES_EVENT, on);
    window.addEventListener('focus', on);
    return () => { window.removeEventListener(SCORES_EVENT, on); window.removeEventListener('focus', on); };
  }, [store]);
  return [scores, () => setScores(store.readScores())];
}

/** routineWarmup: el ritmo de calentamiento del día (cambia con el día del mes). */
export function routineWarmup(now = new Date()) {
  const r = RHYTHM_LIBRARY[now.getDate() % RHYTHM_LIBRARY.length];
  return r && r.salto ? r : RHYTHM_LIBRARY[0]!;
}

/** Calentamiento del día: rota entre el ritmo en el Mástil, el reto del día de Eco rítmico y el ritmo del día en Dos manos. */
const warmKind = routineWarmKind;
function warmLabel(now: Date, tx: (s: string) => string = (s) => s): string {
  const k = warmKind(now), r = routineWarmup(now);
  return k === 'eco' ? `${tx('Calienta')}: ${tx('Eco rítmico')}, ${tx('reto del día')}` : k === 'dosmanos' ? `${tx('Calienta')}: ${tx('Dos manos')}, ${tx(r.name)}` : `${tx('Calienta')}: ${tx(r.name)}`;
}

/** Las tres tareas de la rutina y cuántas están hechas (renderDailyRoutine). */
export function routineItems(scores: Scores, now = new Date(), tx: (s: string) => string = (s) => s) {
  const day = localDayKey(now);
  const cur = obj(scores.routine);
  const r = cur.day === day ? cur : { day, song: false, warm: false };
  const pk = routinePathKey(scores, now);
  const node = pk ? PATH_NODES.find((n) => `${n.type}:${n.ref}` === pk) ?? null : null;
  const nodeDone = node
    ? !!(r as Record<string, unknown>).path || obj(scores.pathDone)[pk!] === day
      || (node.type === 'lesson' && String(obj(obj(scores.lessons)[node.ref]).at ?? '').slice(0, 10) === now.toISOString().slice(0, 10))
    : true;
  const items = [
    { k: 'warm', done: !!r.warm, icon: 'fa-hands-clapping', label: warmLabel(now, tx), mins: 3 },
    { k: 'path', done: !scores.pathLevelAsked ? false : nodeDone, icon: 'fa-route', label: scores.pathLevelAsked ? (node ? `Tu camino: ${node.label}` : 'Camino completado: repasa lo que quieras') : 'Haz el test de nivel y empieza tu camino', mins: 4 },
    { k: 'song', done: !!r.song, icon: 'fa-music', label: 'Toca una de tus canciones', mins: 3 },
  ] as const;
  return { items, doneN: items.filter((x) => x.done).length };
}

export function DailyRoutine({ onOpenSong }: { onOpenSong(id: string | number): void }) {
  const { store, toast, tr } = usePrefs();
  const { tx } = tr;
  const { songs, favorites } = useLibrary();
  const loggedIn = !!useOptionalAuth()?.user;
  const [scores, refresh] = useScores();
  const { items, doneN } = routineItems(scores, new Date(), tr.tx);
  const collapsed = !!scores.routineCollapsed;

  // Con las tres hechas, el día cuenta para el reto «Completa la rutina 3 días».
  useEffect(() => {
    if (doneN !== 3) return;
    const msg = weeklyRoutineDay(store);
    if (msg) {
      setTimeout(() => toast(tx(msg)), 1800);
      if (loggedIn) void syncWeeklyTasks(getSupabase(), store);
    }
  }, [doneN, store, toast, tx, loggedIn]);

  const mark = (k: 'warm' | 'song') => { const msg = routineMark(store, k); refresh(); if (msg) toast(tx(msg)); };
  const act = (k: string) => {
    if (k === 'warm') {
      // Se marca al terminar la partida (routineWarmDone), no al abrir el juego.
      const w = warmKind();
      if (w === 'eco') { setPercStart({ game: 'eco', ref: 'facil' }); openView('eco'); }
      else if (w === 'dosmanos') { setPercStart({ game: 'dosmanos', ref: routineWarmup().id }); openView('dosmanos'); }
      else openView(`ritmo-salto-${routineWarmup().id}`);
    }
    else if (k === 'path') {
      const pk = scores.pathLevelAsked ? routinePathKey(scores) : null;
      const pi = pk ? PATH_NODES.findIndex((n) => `${n.type}:${n.ref}` === pk) : -1;
      const next = pi >= 0 ? pi : scores.pathLevelAsked ? pathNextNodes(scores, 1)[0] : undefined;
      if (next != null) setPathStart(next);
      openView('aprende-path');
    }
    else {
      const fav = songs.filter((s) => favorites.has(String(s.id)));
      const pool = fav.length ? fav : songs;
      const pick = pool[Math.floor(Math.random() * Math.max(1, pool.length))];
      if (!pick) return;
      mark('song');
      onOpenSong(pick.id);
      toast(tx('Toca la canción entera con la Banda de fondo'));
    }
  };
  const toggle = () => { store.writeScores({ ...store.readScores(), routineCollapsed: !collapsed }); refresh(); };

  return (
    <div id="daily-routine">
      <div className="mx-3 lg:mx-6 mt-2 rounded-2xl border border-amber-300 bg-gradient-to-r from-amber-50 to-white p-2.5">
        <button type="button" onClick={toggle} aria-expanded={!collapsed} className="w-full flex items-center justify-between gap-2 text-left">
          <span className="text-xs font-extrabold text-stone-900"><i className="fa-solid fa-calendar-check text-amber-600 mr-1.5" aria-hidden="true"></i>{tx('Tu rutina de hoy · 10 min')}</span>
          <span className="text-[11px] font-bold text-stone-600">{doneN}/3 {doneN === 3 ? '🎉' : ''} <i className={`fa-solid fa-chevron-${collapsed ? 'down' : 'up'} ml-1 text-[10px]`} aria-hidden="true"></i></span>
        </button>
        {!collapsed && (
          <div className="grid gap-1.5 mt-2 lg:grid-cols-3">
            {items.map((it) => (
              <button key={it.k} type="button" data-routine={it.k} onClick={() => act(it.k)}
                className={`min-w-0 flex items-center gap-2 px-2.5 py-2 rounded-xl border text-left ${it.done ? 'bg-emerald-50 border-emerald-300' : 'bg-white border-[#E6DEC8] hover:border-amber-400'}`}>
                <i className={`fa-solid ${it.done ? 'fa-circle-check text-emerald-600' : it.icon + ' text-amber-700'} w-4 text-center`} aria-hidden="true"></i>
                <span className="min-w-0 flex-1 text-xs font-bold text-stone-800 truncate">{tx(it.label)}</span>
                <span className="text-[10px] text-stone-400 shrink-0">{it.mins} min</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function WeeklyChallenge({ onCreateSong }: { onCreateSong(): void }) {
  const { store, toast, tr } = usePrefs();
  const { tx } = tr;
  const loggedIn = !!useOptionalAuth()?.user;
  const [scores, refresh] = useScores();
  const [people, setPeople] = useState<number | null>(null);
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    void loadWeeklyParticipants(getSupabase()).then((n) => { if (n != null) setPeople(n); });
  }, []);

  const ch = useMemo(() => currentWeeklyChallenge(), []);
  const s = weeklyState(scores, new Date());
  const n = ch.tasks.filter((t) => s.done[t.k]).length;
  const left = weeklyDaysLeft();
  const pts = n * 50 + (n === 3 ? 100 : 0);
  const peopleTxt = people ? `${people} ${people === 1 ? 'músico participa' : 'músicos participan'}` : 'Reto de la comunidad';
  const collapsed = !!scores.weeklyCollapsed;
  const toggle = () => { store.writeScores({ ...store.readScores(), weeklyCollapsed: !collapsed }); refresh(); };

  const start = (k: string) => {
    if (s.done[k]) { toast(tx('Esta prueba ya está superada')); return; }
    if (k.startsWith('salto:')) openView(`reto-salto-${k.slice(6)}`);
    else if (k === 'eco') openView('reto-eco');
    else if (k.startsWith('dosdedos:')) openView(`reto-dosdedos-${k.slice(9)}`);
    else if (k.startsWith('mastil:')) openView(`reto-mastil-${k.slice(7)}`);
    else if (k === 'ear') { openView('aprende-ear'); toast(tx('Consigue 5 aciertos seguidos en cualquier modo')); }
    else if (k === 'upload') { onCreateSong(); toast(tx('Sube una canción nueva o tu versión de una que ya exista')); }
    else if (k === 'routine3') {
      const cur = store.readScores();
      if (cur.routineCollapsed) store.writeScores({ ...cur, routineCollapsed: false });
      document.getElementById('daily-routine')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      toast(tx(`Completa la rutina de hoy (${s.routineDays.length}/3 días esta semana)`));
    }
  };

  return (
    <div id="weekly-challenge">
      <div className="mx-3 lg:mx-6 mt-2 rounded-2xl p-2.5" style={{ background: 'linear-gradient(90deg, #1c1917, #292524)', border: '1px solid rgb(var(--ac-500) / 0.5)', color: '#fff' }}>
        <button type="button" onClick={toggle} aria-expanded={!collapsed} className="w-full flex items-center justify-between gap-2 text-left">
          <span className="min-w-0"><span className="block text-xs font-extrabold truncate"><i className={`fa-solid ${ch.icon} text-amber-400 mr-1.5`} aria-hidden="true"></i>{tx(`Reto semanal: ${ch.title}`)}</span>
            <span className="block text-[10px] text-stone-300">{tx(peopleTxt)} · {tx(left === 1 ? 'termina hoy' : `quedan ${left} días`)}</span></span>
          <span className="text-[11px] font-bold text-stone-200 shrink-0">{n}/3 {n === 3 ? '🏆' : ''} <i className={`fa-solid fa-chevron-${collapsed ? 'down' : 'up'} ml-1 text-[10px]`} aria-hidden="true"></i></span>
        </button>
        {!collapsed && (<>
          <div className="grid gap-1.5 mt-2 lg:grid-cols-3">
            {ch.tasks.map((t) => {
              const done = !!s.done[t.k];
              const extra = t.k === 'routine3' && !done ? ` (${s.routineDays.length}/3)` : '';
              return (
                <button key={t.k} type="button" data-weekly={t.k} onClick={() => start(t.k)}
                  className={`min-w-0 flex items-center gap-2 px-2.5 py-2 rounded-xl border text-left ${done ? 'bg-emerald-900/40 border-emerald-500' : 'bg-white/5 border-white/15 hover:border-amber-400'}`}>
                  <i className={`fa-solid ${done ? 'fa-circle-check text-emerald-400' : 'fa-flag-checkered text-amber-400'} w-4 text-center`} aria-hidden="true"></i>
                  <span className="min-w-0 flex-1 text-xs font-bold truncate">{tx(t.label) + extra}</span>
                  <span className="text-[10px] text-stone-400 shrink-0">+50</span>
                </button>
              );
            })}
          </div>
          <div className="flex items-center justify-between mt-2 text-[10px] text-stone-300">
            <span>{tx(n === 3 ? `¡Completado! ${pts} puntos esta semana` : `Completa las 3 y ganas 100 puntos extra · llevas ${pts}`)}{loggedIn ? null : <> · <SignInLink label={tx('inicia sesión')} />{tx(' para entrar en el ranking')}</>}</span>
            <button type="button" onClick={() => openView('ranking-semana')} className="font-extrabold text-amber-400 underline shrink-0 ml-2">{tx('Ranking de la semana')}</button>
          </div>
        </>)}
      </div>
    </div>
  );
}
