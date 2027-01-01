// Pestaña «Ritmos» de Aprende (renderRhythmsTab de la app actual): biblioteca de ritmos por estilo, con su
// rejilla de acentos, la mano animada y la demostración sonora. El estilo se elige en un desplegable; bajo
// «Escuchar» está «Normal / Lento» (lento = 70 % del tempo) y cada ritmo propone progresiones de acordes que
// suenan a ese estilo: al pulsar una, el ritmo suena con esos acordes. Pulsar otro «Escuchar» para el anterior.
// «Entrenar este ritmo» abre el Mástil con el ritmo elegido (variación, acordes y velocidad).
import { useEffect, useRef, useState } from 'react';
import { playStrumEvents, prefetchGuitar, stopGuitar, type GuitarTone } from '../../audio/guitar';
import { RHYTHM_CATS, RHYTHM_LIBRARY, animateHandStep, handAnimSvg, rhythmDemo, rhythmGridHtml, rhythmVariant, usesFlamencoStrum, RHYTHM_VARIATIONS, type RhythmCatId } from '../../features/learn/rhythms';
import { accentHex } from '../../music/diagram';
import { formatChordDisplay } from '../../music/notes';
import { usePrefs } from '../../state/prefs';
import { SpeedSlider } from './SpeedToggle';
import { ToneSelect, saveTone, savedTone } from './guitarTones';
import { setRhythmPractice } from '../../features/games/mastil';
import { openView } from '../nav/legacy';

// Como rhythmCatFilter en la app actual, el estilo elegido se mantiene al cambiar de pestaña o cerrar Aprende.
let lastCat: RhythmCatId = 'pop';
let lastTempo = 1;
const chosenMix: Record<string, boolean> = {};
const chosenVar: Record<string, number> = {};
/** Lento ×0,7 · Normal · Rápido ×1,2 (por ejemplo, de 100 a 120 BPM). */
// Velocidad: deslizador continuo de muy lento (×0,4) a muy rápido (×2), con «Normal» en ×1.
// Pop, rock y balada primero en el desplegable (el resto en su orden de siempre).
const CAT_ORDER = [...RHYTHM_CATS.filter((c) => c.id === 'pop'), ...RHYTHM_CATS.filter((c) => c.id !== 'pop')];
// Progresión elegida en cada ritmo (se mantiene mientras la app está abierta).
const chosenProg: Record<string, number> = {};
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
  // Guitarra con la que suenan los ritmos (se recuerda en este dispositivo).
  const [gtr, setGtr] = useState<GuitarTone>(savedTone);
  // Cambiar de instrumento sonando: sigue el mismo ritmo con el instrumento nuevo.
  const chooseGtr = (t: GuitarTone) => { setGtr(t); saveTone(t); const p = playing; stop(); if (p) window.setTimeout(() => play(p), 30); };
  const [speed, setSpeedState] = useState<number>(lastTempo);
  const restart = useRef(0);
  const [progs, setProgs] = useState<Record<string, number>>({ ...chosenProg });
  const [vars, setVars] = useState<Record<string, number>>({ ...chosenVar });
  // «Mezclar»: suenan todas las variaciones del ritmo, una por compás; la rejilla enseña la que está sonando.
  const [mixed, setMixed] = useState<Record<string, boolean>>({ ...chosenMix });
  const [liveVar, setLiveVar] = useState<Record<string, number>>({});
  const [playing, setPlaying] = useState<string | null>(null);
  const timers = useRef<number[]>([]);

  // stopRhythmDemo: cancela lo pendiente y apaga la casilla iluminada.
  const token = useRef(0);
  useEffect(() => { prefetchGuitar(); }, []);
  const stop = () => {
    token.current++; stopGuitar(); setLiveVar({});
    timers.current.forEach(clearTimeout); timers.current = [];
    document.querySelectorAll('.rhy-step-live').forEach((e) => e.classList.remove('rhy-step-live'));
    setPlaying(null);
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

  const play = (id: string, o: { speed?: number; prog?: number | null; v?: number; mix?: boolean } = {}) => {
    stop();
    const r0 = RHYTHM_LIBRARY.find((x) => x.id === id);
    if (!r0) return;
    const r = rhythmVariant(r0, o.v ?? vars[id]);
    const sp = o.speed ?? speed;
    const pi = o.prog === undefined ? progs[id] : o.prog;
    const bars = pi != null ? r.progs?.[pi]?.[1] : undefined;
    const mix = (o.mix ?? mixed[id]) && !!RHYTHM_VARIATIONS[id]?.length;
    const strums = mix ? [r0.strum, ...RHYTHM_VARIATIONS[id]!.map((v) => v[1])] : undefined;
    const cycleLen = r.beats * r.sub;
    setPlaying(id);
    const my = token.current;
    // Suena en bucle hasta que pulses parar, otro ritmo o salgas: cada vuelta se vuelve a generar (con su
    // pequeña variación humana) y se programa justo al terminar la anterior.
    const round = (first: boolean) => {
      if (my !== token.current) return;
      const demo = rhythmDemo(r, 2, true, { tempo: sp, bars, flamenco: usesFlamencoStrum(r), strums });
      const period = demo.end - 300;
      const schedule = () => {
        if (my !== token.current) return;
        timers.current = []; // las de la vuelta anterior ya han sonado
        demo.steps.forEach((s, k) => timers.current.push(window.setTimeout(() => {
          if (strums && k % cycleLen === 0) setLiveVar((o) => ({ ...o, [id]: Math.floor(k / cycleLen) % strums.length }));
          document.querySelectorAll(`#rhy-grid-${id} .rhy-step`).forEach((el, k) => el.classList.toggle('rhy-step-live', k === s.i));
          if (s.ch && s.ch !== '-') animateHandStep(id, s.ch, demo.stepSec, s.finger, tx);
        }, s.at)));
        timers.current.push(window.setTimeout(() => round(false), period));
      };
      // La primera vez se esperan las muestras de guitarra (un momento); la rejilla arranca con el sonido.
      if (first) void playStrumEvents(demo.events).then(schedule);
      else { void playStrumEvents(demo.events); schedule(); }
    };
    round(true);
  };

  // Al mover el deslizador sonando, se reinicia con la nueva velocidad cuando dejas de moverlo un instante.
  const setSpeed = (v: number, id: string) => {
    lastTempo = v; setSpeedState(v);
    clearTimeout(restart.current);
    if (playing === id) restart.current = window.setTimeout(() => play(id, { speed: v }), 250);
  };
  const pickProg = (id: string, k: number) => {
    const next = progs[id] === k ? null : k;
    if (next == null) delete chosenProg[id]; else chosenProg[id] = next;
    setProgs({ ...chosenProg });
    play(id, { prog: next });
  };
  const toggleMix = (id: string) => { const on = !mixed[id]; if (on) chosenMix[id] = true; else delete chosenMix[id]; setMixed({ ...chosenMix }); play(id, { mix: on }); };
  const pickVar = (id: string, k: number) => { if (mixed[id]) { delete chosenMix[id]; setMixed({ ...chosenMix }); } if (k) chosenVar[id] = k; else delete chosenVar[id]; setVars({ ...chosenVar }); play(id, { v: k, mix: false }); };
  const show = (c: string) => formatChordDisplay(c, prefs.notation);
  // Entrenar el ritmo en el Mástil: el mismo rasgueo (con la variación elegida), sus acordes y la velocidad.
  const practice = (id: string) => {
    stop();
    const r0 = RHYTHM_LIBRARY.find((x) => x.id === id); if (!r0) return;
    const r = rhythmVariant(r0, vars[id]);
    const pi = progs[id];
    // Los mismos acordes que suenan en «Escuchar»: la progresión elegida, o los del ritmo, o Do (rhythmChordAt).
    const chords = (pi != null ? r.progs?.[pi]?.[1] : undefined) || r.bars || (r.harm ? r.harm.map((h) => h[1]) : ['C']);
    setRhythmPractice({ id, name: tx(r.name), beats: r.beats, sub: r.sub, bpm: r.bpm * speed, strum: r.strum, accents: r.accents, chords });
    openView(`ritmo-mastil-${id}`);
  };
  const list = RHYTHM_LIBRARY.filter((r) => r.cat === cat);
  return (
    <>
      <p className="text-xs text-stone-600 mb-2">{tx('Aprende cada ritmo: escúchalo, mira dónde caen los acentos y entrénalo con tu guitarra en Héroe del Mástil.')}</p>
      <label className="flex items-center gap-2 mb-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 shrink-0">{tx('Estilo')}</span>
        <span className="relative flex-1">
          <i className={`fa-solid ${RHYTHM_CATS.find((c) => c.id === cat)?.icon ?? 'fa-guitar'} absolute left-3 top-1/2 -translate-y-1/2 text-amber-600 text-xs pointer-events-none`} aria-hidden="true"></i>
          <select id="rhy-cat-select" value={cat} onChange={(e) => { const v = e.target.value as RhythmCatId; lastCat = v; setCat(v); stop(); }}
            className="w-full appearance-none pl-8 pr-8 py-2 rounded-xl border border-[#DED5C1] bg-white text-sm font-bold text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-500">
            {CAT_ORDER.map((c) => <option key={c.id} value={c.id}>{tx(c.name)} ({RHYTHM_LIBRARY.filter((r) => r.cat === c.id).length})</option>)}
          </select>
          <i className="fa-solid fa-chevron-down absolute right-3 top-1/2 -translate-y-1/2 text-stone-500 text-[10px] pointer-events-none" aria-hidden="true"></i>
        </span>
      </label>
      <ToneSelect value={gtr} onChange={chooseGtr} tx={tx} />
      <div className="text-[10px] text-stone-500 mb-2">{tx('↓ abajo · ↑ arriba · ✕ golpe o apagado · ♩ bajo con el pulgar · ≋ rasgueo · ⟲ abanico · · silencio. Las casillas doradas son los acentos. Dale a Escuchar para ver moverse la mano.')}</div>
      {list.map((r) => (
        <div key={r.id} data-rhythm={r.id} className="bg-white border border-[#E6DEC8] rounded-2xl p-3 mb-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-stone-900">{tx(r.name)}</div>
              <div className="text-[10px] font-mono font-bold text-amber-800">{tx(r.compas)} · {Math.round(r.bpm * speed)} BPM · {((progs[r.id] != null ? r.progs?.[progs[r.id]!]?.[1] : undefined) || r.bars || r.harm!.map((h) => h[1])).filter((v, i, a) => a.indexOf(v) === i).map(show).join(' ')}</div>
            </div>
            <div className="shrink-0 w-[132px]">
              <button type="button" data-listen="" onClick={() => (playing === r.id ? stop() : play(r.id))} className={`w-full px-2.5 py-1.5 rounded-xl text-white text-[11px] font-bold ${playing === r.id ? 'bg-stone-700 hover:bg-stone-800' : 'bg-emerald-600 hover:bg-emerald-700'}`}><i className={`fa-solid ${playing === r.id ? 'fa-stop' : 'fa-play'} mr-1`} aria-hidden="true"></i>{tx(playing === r.id ? 'Parar' : 'Escuchar')}</button>
              <SpeedSlider speed={speed} onChange={(v) => setSpeed(v, r.id)} tx={tx} valueText={`${Math.round(r.bpm * speed)} BPM`} />
            </div>
          </div>
          <p className="text-[12px] text-stone-700 mt-1.5 leading-snug">{tx(r.desc)}</p>
          {/* Rejilla y mano: mismo HTML que la app actual; solo datos de la biblioteca, nunca texto del usuario. */}
          {RHYTHM_VARIATIONS[r.id] && (
            <div className="mt-2 flex flex-wrap items-center gap-1" data-vars="">
              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 mr-0.5">{tx('Variación')}</span>
              {[tx('Básico'), ...RHYTHM_VARIATIONS[r.id]!.map(([n]) => tx(n))].map((n, k) => (
                <button key={k} type="button" data-var={k} aria-pressed={(vars[r.id] ?? 0) === k} onClick={() => pickVar(r.id, k)}
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold border transition ${(mixed[r.id] ? liveVar[r.id] === k : (vars[r.id] ?? 0) === k) ? 'bg-stone-900 border-stone-900 text-white' : 'bg-white border-[#DED5C1] text-stone-700 hover:bg-stone-50'}`}>{tx(n)}</button>
              ))}
              <button type="button" data-var-mix="" aria-pressed={!!mixed[r.id]} onClick={() => toggleMix(r.id)} title={tx('Suenan todas las variaciones, una por compás')}
                className={`px-2 py-0.5 rounded-full text-[11px] font-bold border transition ${mixed[r.id] ? 'bg-amber-600 border-amber-600 text-white' : 'bg-white border-amber-400 text-amber-700 hover:bg-amber-50'}`}><i className="fa-solid fa-shuffle mr-1" aria-hidden="true"></i>{tx('Mezclar')}</button>
            </div>
          )}
          <div className="contents" dangerouslySetInnerHTML={{ __html: rhythmGridHtml(rhythmVariant(r, mixed[r.id] ? (liveVar[r.id] ?? 0) : vars[r.id]), tx) }} />
          <div className="mt-2" dangerouslySetInnerHTML={{ __html: handAnimSvg(r.id, (s) => accentHex(s), tx) }} />
          {r.progs && r.progs.length > 0 && (
            <div className="mt-2" data-progs="">
              <div className="text-[10px] font-bold uppercase tracking-wider text-stone-500 mb-1">{tx('Progresiones que suenan a este ritmo')}</div>
              <div className="flex flex-wrap gap-1.5">{r.progs.map(([name, chords], k) => (
                <button key={k} type="button" aria-pressed={progs[r.id] === k} onClick={() => pickProg(r.id, k)}
                  className={`px-2 py-1 rounded-lg border text-left transition ${progs[r.id] === k ? 'bg-amber-600 border-amber-600 text-white' : 'bg-[#F7F4EE] border-[#E6DEC8] text-stone-800 hover:bg-amber-50'}`}>
                  <span className="block text-[10px] font-bold leading-tight">{tx(name)}</span>
                  <span className={`block font-mono text-[11px] font-extrabold leading-tight ${progs[r.id] === k ? 'text-white' : 'text-amber-800'}`}>{chords.map(show).join(' – ')}</span>
                </button>
              ))}</div>
            </div>
          )}
          {/* El consejo y, en la esquina inferior, el acceso al juego; en el móvil baja de línea si no cabe. */}
          <div className="flex flex-wrap items-center justify-end gap-2 mt-2">
            <p className="text-[11px] text-stone-500" style={{ flex: '1 1 14rem' }}><i className="fa-solid fa-lightbulb text-amber-500 mr-1" aria-hidden="true"></i>{tx(r.tip)}</p>
            <button type="button" data-practice="" onClick={() => practice(r.id)} className="shrink-0 max-w-full px-3.5 rounded-lg bg-amber-600 text-white text-xs font-bold"><i className="fa-solid fa-guitar mr-1.5" aria-hidden="true"></i>{tx('Entrenar en Héroe del Mástil')}</button>
          </div>
        </div>
      ))}
    </>
  );
}
