// Pestaña «Arpegios» de Aprende: patrones de mano derecha por estilo, con la misma tarjeta que Ritmos. A un lado, el
// nombre, los dedos y la tablatura; al otro, «Escuchar», la velocidad y el acorde con el que se practica (uno para todos).
import { useEffect, useMemo, useRef, useState } from 'react';
import { playChordAudio } from '../../audio/chordSound';
import { playGuitarNotes, prefetchGuitar, stopGuitar, type GuitarTone } from '../../audio/guitar';
import {
  ARPEGGIO_CATS, ARPEGGIO_QUICK_CHORDS, EXPLORER_QUALITIES, RHYTHM_ARPEGGIOS, arpeggioScheduleStrings, buildArpeggioTabHtml, explorerChordList, type ArpeggioCat,
} from '../../music/arpeggios';
import { formatChordDisplay } from '../../music/notes';
import { getChordVoicings } from '../../music/voicings';
import { usePrefs } from '../../state/prefs';
import { ChordDiagram } from '../chords/ChordDiagram';
import { SpeedSlider } from './SpeedToggle';
import { ToneSelect, saveTone, savedTone } from './guitarTones';

// Lo elegido se conserva mientras la app esté abierta, como en Ritmos.
const saved = { cat: 'basicos' as ArpeggioCat, chord: 'C', voicing: 0, speed: 1 };
// Arpegio que hay que mostrar al abrir la pestaña (las sugerencias de la canción llevan a él).
let pendingFocus: string | null = null;
export function focusArpeggio(id: string, chord: string): void {
  const a = RHYTHM_ARPEGGIOS.find((x) => x.id === id);
  if (!a) return;
  saved.cat = a.cat; pendingFocus = id;
  if (chord) { saved.chord = chord; saved.voicing = 0; }
}

export function ArpeggiosTab() {
  const { prefs, tr, dark } = usePrefs();
  const { tx } = tr;
  const show = (c: string) => formatChordDisplay(c, prefs.notation);
  const [cat, setCat] = useState<ArpeggioCat>(saved.cat);
  const [chord, setChord] = useState(saved.chord);
  const [voicing, setVoicing] = useState(saved.voicing);
  const [speed, setSpeed] = useState(saved.speed);
  const [gtr, setGtr] = useState<GuitarTone>(savedTone);
  const [playing, setPlaying] = useState<string | null>(null);
  Object.assign(saved, { cat, chord, voicing, speed });
  const voicings = useMemo(() => getChordVoicings(chord), [chord]);
  const vIdx = voicing >= voicings.length ? 0 : voicing;
  const shape = voicings[vIdx]?.shape ?? null;
  const accentKey = `${prefs.accentTheme}|${dark}`;

  // Suena en bucle hasta «Parar», otro arpegio o salir: cada vuelta toma el acorde, la forma, la velocidad y el instrumento del momento.
  const live = useRef({ speed, gtr, chord, shape }); live.current = { speed, gtr, chord, shape };
  const timer = useRef<number | undefined>(undefined);
  const restart = useRef<number | undefined>(undefined);
  const stop = () => { clearTimeout(timer.current); clearTimeout(restart.current); stopGuitar(); setPlaying(null); };
  const play = (id: string) => {
    const arp = RHYTHM_ARPEGGIOS.find((a) => a.id === id);
    if (!arp) return;
    stop(); setPlaying(id);
    const round = () => {
      const l = live.current;
      void playGuitarNotes(arpeggioScheduleStrings(arp, l.chord, 1 / l.speed, l.gtr === 'ukulele', l.shape), { tone: l.gtr });
      timer.current = window.setTimeout(round, 2 * arp.steps.length * arp.stepMs / l.speed);
    };
    // Un instante después, para que suene ya con lo que se acaba de elegir.
    timer.current = window.setTimeout(round, 0);
  };
  useEffect(() => { prefetchGuitar(); return () => { clearTimeout(timer.current); clearTimeout(restart.current); stopGuitar(); }; }, []);
  useEffect(() => {
    const id = pendingFocus; pendingFocus = null;
    const el = id ? document.querySelector<HTMLElement>(`[data-arp="${id}"]`) : null;
    if (!el) return;
    el.scrollIntoView({ block: 'start', behavior: 'smooth' });
    el.classList.add('ring-2', 'ring-amber-500');
    const t = window.setTimeout(() => el.classList.remove('ring-2', 'ring-amber-500'), 2500);
    return () => clearTimeout(t);
  }, []);

  /** Cambia el acorde: desde una tarjeta suena su arpegio; desde los desplegables, el acorde (o sigue el arpegio que suena). */
  const pickChord = (c: string, v = 0, card?: string) => {
    setChord(c); setVoicing(v);
    if (card) play(card);
    else if (playing) play(playing);
    else playChordAudio(c, 'guitar', false, getChordVoicings(c)[v]?.shape ?? null);
  };
  const changeSpeed = (v: number) => {
    setSpeed(v); clearTimeout(restart.current);
    if (playing) { const id = playing; restart.current = window.setTimeout(() => play(id), 250); }
  };
  const chooseGtr = (t: GuitarTone) => { setGtr(t); saveTone(t); if (playing) play(playing); };

  const chips = ARPEGGIO_QUICK_CHORDS.includes(chord) ? ARPEGGIO_QUICK_CHORDS : [chord, ...ARPEGGIO_QUICK_CHORDS];
  const list = RHYTHM_ARPEGGIOS.filter((a) => cat === 'todos' || a.cat === cat);
  const groups = EXPLORER_QUALITIES.filter(([q]) => q !== 'Mm').map(([q, n]) => [n, explorerChordList(q)] as const);
  const listed = groups.some(([, cs]) => cs.includes(chord));
  const SEL = 'w-full px-2.5 py-2 rounded-xl border border-[#DED5C1] bg-white text-sm font-bold text-stone-800';
  const LBL = 'block text-[10px] font-bold uppercase tracking-wider text-stone-500 mb-1';
  return (
    <>
      <p className="text-xs text-stone-600 mb-2">{tx('Aprende cada arpegio: escúchalo, mira qué dedo toca cada cuerda y practícalo con el acorde que quieras.')}</p>
      <div className="lt-arpbar">
        <label><span className={LBL}>{tx('Estilo')}</span>
          <select id="arp-cat-select" value={cat} onChange={(e) => { stop(); setCat(e.target.value as ArpeggioCat); }} className={SEL}>
            {ARPEGGIO_CATS.map(([k, n]) => <option key={k} value={k}>{tx(n)} ({k === 'todos' ? RHYTHM_ARPEGGIOS.length : RHYTHM_ARPEGGIOS.filter((a) => a.cat === k).length})</option>)}
          </select>
        </label>
        <label><span className={LBL}>{tx('Acorde')}</span>
          <select id="arp-chord-select" value={chord} onChange={(e) => pickChord(e.target.value)} className={SEL}>
            {!listed && <option value={chord}>{show(chord)}</option>}
            {groups.map(([n, cs]) => <optgroup key={n} label={tx(n)}>{cs.map((c) => <option key={c} value={c}>{show(c)}</option>)}</optgroup>)}
          </select>
        </label>
        {voicings.length >= 2 && (
          <label><span className={LBL}>{tx('Forma')}</span>
            <select id="arp-shape-select" value={vIdx} onChange={(e) => pickChord(chord, Number(e.target.value))} className={SEL}>
              {voicings.map((v, i) => <option key={i} value={i}>{tx(v.name)}</option>)}
            </select>
          </label>
        )}
      </div>
      <ToneSelect value={gtr} onChange={chooseGtr} tx={tx} />
      <div className="text-[10px] text-stone-500 mb-2">{tx(`p pulgar · i índice · m medio · a anular · (i+m) a la vez. ${RHYTHM_ARPEGGIOS.length} arpegios en total.`)}</div>
      {list.map((a) => (
        <div key={a.id} data-arp={a.id} className="lt-ry bg-white border border-[#E6DEC8] rounded-2xl p-3 mb-2">
          <div className="hd">
            <div className="text-sm font-extrabold text-stone-900">{tx(a.name)}</div>
            <div className="text-[10px] font-mono font-bold text-amber-800">{tx(a.rhythm)} · {show(chord)}</div>
            <p className="text-[12px] text-stone-700 mt-1.5 leading-snug">{tx(a.desc)}</p>
          </div>
          <div className="ls">
            <button type="button" data-listen="" data-playing={playing === a.id || undefined} onClick={() => (playing === a.id ? stop() : play(a.id))} className={`w-full px-2.5 py-1.5 rounded-xl text-white text-[11px] font-bold ${playing === a.id ? 'bg-stone-700 hover:bg-stone-800' : 'bg-emerald-600 hover:bg-emerald-700'}`}><i className={`fa-solid ${playing === a.id ? 'fa-stop' : 'fa-play'} mr-1`} aria-hidden="true"></i>{tx(playing === a.id ? 'Parar' : 'Escuchar')}</button>
            <SpeedSlider speed={speed} onChange={changeSpeed} tx={tx} />
          </div>
          <div className="mn">
            <div><span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 mr-1.5">{tx('Mano derecha')}</span><span dir="ltr" className="font-mono text-sm font-extrabold text-amber-800">{a.fingers}</span></div>
            {/* Tablatura: solo números y nombres de cuerda fijos, nunca texto del usuario. */}
            <div dir="ltr" className="arp-tab mt-2" dangerouslySetInnerHTML={{ __html: buildArpeggioTabHtml(a, chord, shape) }} />
          </div>
          <div className="sd">
            <div className="flex items-start gap-3">
              <ChordDiagram key={accentKey} chord={chord} inst="guitar" compact shape={shape} leftHanded={prefs.leftHanded} accentKey={accentKey} />
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-stone-500 mb-1">{tx('Practica con este acorde')}</div>
                <div className="flex flex-wrap gap-1.5" data-chords="">{chips.map((c) => (
                  <button key={c} type="button" aria-pressed={c === chord} onClick={() => pickChord(c, c === chord ? vIdx : 0, a.id)}
                    className={`px-2 py-1 rounded-lg border font-mono text-[11px] font-extrabold transition ${c === chord ? 'bg-amber-600 border-amber-600 text-white' : 'bg-[#F7F4EE] border-[#E6DEC8] text-stone-800 hover:bg-amber-50'}`}>{show(c)}</button>
                ))}</div>
              </div>
            </div>
          </div>
        </div>
      ))}
    </>
  );
}
