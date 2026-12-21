// Pestaña «Ritmos» de Aprende (renderRhythmsTab de la app actual): biblioteca de ritmos por estilo, con su
// rejilla de acentos, la mano animada y la demostración sonora. «Practicar (Salto)» y «Tocar (Mástil)» abren
// esos juegos en la app actual, que llegan a la v3 en el bloque 9.
import { useEffect, useRef, useState } from 'react';
import { playStrumEvents, prefetchGuitar, stopGuitar } from '../../audio/guitar';
import { RHYTHM_CATS, RHYTHM_LIBRARY, animateHandStep, handAnimSvg, rhythmDemo, rhythmGridHtml, type RhythmCatId } from '../../features/learn/rhythms';
import { accentHex } from '../../music/diagram';
import { formatChordDisplay } from '../../music/notes';
import { usePrefs } from '../../state/prefs';
import { openInLegacy, openView } from '../nav/legacy';

// Como rhythmCatFilter en la app actual, el estilo elegido se mantiene al cambiar de pestaña o cerrar Aprende.
let lastCat: RhythmCatId = 'flamenco';
// Ritmo que hay que mostrar al abrir la pestaña (las sugerencias de la canción llevan a él).
let pendingFocus: string | null = null;
export function focusRhythm(id: string): void {
  const r = RHYTHM_LIBRARY.find((x) => x.id === id);
  if (!r) return;
  lastCat = r.cat; pendingFocus = id;
}

export function RhythmsTab() {
  const { prefs, tr } = usePrefs();
  const { tx } = tr;
  const [cat, setCat] = useState<RhythmCatId>(lastCat);
  const timers = useRef<number[]>([]);

  // stopRhythmDemo: cancela lo pendiente y apaga la casilla iluminada.
  const token = useRef(0);
  useEffect(() => { prefetchGuitar(); }, []);
  const stop = () => {
    token.current++; stopGuitar();
    timers.current.forEach(clearTimeout); timers.current = [];
    document.querySelectorAll('.rhy-step-live').forEach((e) => e.classList.remove('rhy-step-live'));
  };
  // Al cambiar de pestaña o cerrar Aprende se para la demostración (setLearnTab / closeLessons).
  useEffect(() => stop, []);
  useEffect(() => {
    const id = pendingFocus; pendingFocus = null;
    if (!id) return;
    const el = document.querySelector<HTMLElement>(`[data-rhythm="${id}"]`);
    if (!el) return;
    el.scrollIntoView({ block: 'start', behavior: 'smooth' });
    el.classList.add('ring-2', 'ring-amber-500');
    const t = window.setTimeout(() => el.classList.remove('ring-2', 'ring-amber-500'), 2500);
    return () => clearTimeout(t);
  }, []);

  const play = (id: string) => {
    stop();
    const r = RHYTHM_LIBRARY.find((x) => x.id === id);
    if (!r) return;
    const demo = rhythmDemo(r, 2, true);
    const my = token.current;
    // La primera vez se esperan las muestras de guitarra (un momento); la rejilla arranca con el sonido.
    void playStrumEvents(demo.events).then(() => { if (my === token.current) schedule(); });
    const schedule = () => { for (const s of demo.steps) timers.current.push(window.setTimeout(() => {
      document.querySelectorAll(`#rhy-grid-${id} .rhy-step`).forEach((el, k) => el.classList.toggle('rhy-step-live', k === s.i));
      if (s.ch && s.ch !== '-') animateHandStep(id, s.ch, demo.stepSec, s.finger);
    }, s.at));
    timers.current.push(window.setTimeout(stop, demo.end)); };
  };

  const practice = (id: string, game: 'salto' | 'mastil') => { stop(); if (game === 'mastil') openView(`ritmo-mastil-${id}`); else openInLegacy(`ritmo-salto-${id}`); };
  const list = RHYTHM_LIBRARY.filter((r) => r.cat === cat);
  return (
    <>
      <p className="text-xs text-stone-600 mb-2">{tx('Aprende cada ritmo: escúchalo, mira dónde caen los acentos y practícalo en el Salto (con palmas si quieres) o con tu guitarra en el Mástil.')}</p>
      <div className="flex gap-1 overflow-x-auto no-scrollbar pb-1 mb-2">{RHYTHM_CATS.map((c) => (
        <button key={c.id} type="button" onClick={() => { lastCat = c.id; setCat(c.id); stop(); }} className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${c.id === cat ? 'bg-amber-600 border-amber-600 text-white' : 'bg-white border-[#DED5C1] text-stone-700'}`}><i className={`fa-solid ${c.icon} mr-1`} aria-hidden="true"></i>{tx(c.name)}</button>
      ))}</div>
      <div className="text-[10px] text-stone-500 mb-2">{tx('↓ abajo · ↑ arriba · ✕ golpe o apagado · ♩ bajo con el pulgar · ≋ rasgueo · · silencio. Las casillas doradas son los acentos. Dale a Escuchar para ver moverse la mano.')}</div>
      {list.map((r) => (
        <div key={r.id} data-rhythm={r.id} className="bg-white border border-[#E6DEC8] rounded-2xl p-3 mb-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-stone-900">{tx(r.name)}</div>
              <div className="text-[10px] font-mono font-bold text-amber-800">{r.compas} · {r.bpm} BPM · {(r.bars || r.harm!.map((h) => h[1])).filter((v, i, a) => a.indexOf(v) === i).map((c) => formatChordDisplay(c, prefs.notation)).join(' ')}</div>
            </div>
            <button type="button" onClick={() => play(r.id)} className="shrink-0 px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"><i className="fa-solid fa-play mr-1" aria-hidden="true"></i>{tx('Escuchar')}</button>
          </div>
          <p className="text-[12px] text-stone-700 mt-1.5 leading-snug">{tx(r.desc)}</p>
          {/* Rejilla y mano: mismo HTML que la app actual; solo datos de la biblioteca, nunca texto del usuario. */}
          <div className="contents" dangerouslySetInnerHTML={{ __html: rhythmGridHtml(r) }} />
          <div className="mt-2" dangerouslySetInnerHTML={{ __html: handAnimSvg(r.id, (s) => accentHex(s)) }} />
          <p className="text-[11px] text-stone-500 mt-1.5"><i className="fa-solid fa-lightbulb text-amber-500 mr-1" aria-hidden="true"></i>{tx(r.tip)}</p>
          <div className="flex gap-1.5 mt-2">
            {r.salto && <button type="button" onClick={() => practice(r.id, 'salto')} className="flex-1 py-1.5 rounded-lg bg-stone-900 text-white text-[11px] font-bold"><i className="fa-solid fa-hands-clapping mr-1" aria-hidden="true"></i>{tx('Practicar (Salto)')}</button>}
            {r.mastil && <button type="button" onClick={() => practice(r.id, 'mastil')} className="flex-1 py-1.5 rounded-lg bg-amber-600 text-white text-[11px] font-bold"><i className="fa-solid fa-guitar mr-1" aria-hidden="true"></i>{tx('Tocar (Mástil)')}</button>}
          </div>
        </div>
      ))}
    </>
  );
}
