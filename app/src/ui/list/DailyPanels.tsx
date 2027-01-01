// «Tu rutina de hoy» y «Reto semanal», con el estado guardado de siempre (trasteo_scores_v1 → routine,
// routineCollapsed, weekly, weeklyCollapsed). En el móvil salen plegados: la rutina enseña solo lo que toca ahora.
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
import { useDesktop } from '../useDesktop';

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
  const desktop = useDesktop();
  const collapsed = scores.routineCollapsed == null ? !desktop : !!scores.routineCollapsed;
  const next = items.find((x) => !x.done);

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
    <section id="daily-routine" className="lt-day">
      <button type="button" onClick={toggle} aria-expanded={!collapsed} className="tl">
        <span className="lt-g lt-cut"><b>{tx('Tu rutina de hoy')}</b><small>{doneN}/3 · 10 min{doneN === 3 ? ' 🎉' : ''}</small></span>
        <span className="lt-bars" aria-hidden="true">{items.map((it, i) => <span key={it.k} className={i < doneN ? 'f' : undefined}></span>)}</span>
        <i className={`fa-solid fa-chevron-${collapsed ? 'down' : 'up'}`} aria-hidden="true"></i>
      </button>
      {collapsed ? next && (
        <button type="button" data-routine={next.k} onClick={() => act(next.k)} className="tk nx">
          <i className="fa-solid fa-play" aria-hidden="true"></i><span className="lt-g">{tx(next.label)}</span><small>{next.mins} min</small>
        </button>
      ) : items.map((it) => (
        <button key={it.k} type="button" data-routine={it.k} onClick={() => act(it.k)} className={`tk${it.done ? ' dn' : ''}`}>
          <i className={`fa-solid ${it.done ? 'fa-circle-check' : it.icon}`} aria-hidden="true"></i><span className="lt-g">{tx(it.label)}</span><small>{it.mins} min</small>
        </button>
      ))}
    </section>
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
  const desktop = useDesktop();
  const collapsed = scores.weeklyCollapsed == null ? !desktop : !!scores.weeklyCollapsed;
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
      if (cur.routineCollapsed !== false) store.writeScores({ ...cur, routineCollapsed: false });
      document.getElementById('daily-routine')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      toast(tx(`Completa la rutina de hoy (${s.routineDays.length}/3 días esta semana)`));
    }
  };

  return (
    <section id="weekly-challenge" className="lt-day">
      <button type="button" onClick={toggle} aria-expanded={!collapsed} className="tl">
        <i className={`tr fa-solid ${ch.icon}`} aria-hidden="true"></i>
        <span className="lt-g lt-cut"><b>{tx(`Reto semanal: ${ch.title}`)}</b><small>{tx(left === 1 ? 'termina hoy' : `quedan ${left} días`)} · {tx(peopleTxt)}</small></span>
        <b>{n}/3{n === 3 ? ' 🏆' : ''}</b>
        <i className={`fa-solid fa-chevron-${collapsed ? 'down' : 'up'}`} aria-hidden="true"></i>
      </button>
      {!collapsed && (<>
        {ch.tasks.map((t) => {
          const done = !!s.done[t.k];
          const extra = t.k === 'routine3' && !done ? ` (${s.routineDays.length}/3)` : '';
          return (
            <button key={t.k} type="button" data-weekly={t.k} onClick={() => start(t.k)} className={`tk${done ? ' dn' : ''}`} title={tx(t.label)}>
              <i className={`fa-solid ${done ? 'fa-circle-check' : 'fa-flag-checkered'}`} aria-hidden="true"></i><span className="lt-g">{tx(t.label) + extra}</span><small>+50</small>
            </button>
          );
        })}
        <p className="lt-small pt-2" style={{ borderTop: '1px solid var(--lt-ln)' }}>{tx(n === 3 ? `¡Completado! ${pts} puntos esta semana` : `Completa las 3 y ganas 100 puntos extra · llevas ${pts}`)}{loggedIn ? null : <> · <SignInLink label={tx('inicia sesión')} />{tx(' para entrar en el ranking')}</>}</p>
        <button type="button" onClick={() => openView('ranking-semana')} className="lt-bt tx">{tx('Ranking de la semana')}<i className="fa-solid fa-arrow-right rtl:rotate-180" aria-hidden="true"></i></button>
      </>)}
    </section>
  );
}
