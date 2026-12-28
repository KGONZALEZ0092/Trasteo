// «Diccionario Panorámico de Acordes»: traslado de #chord-explorer-modal (openChordExplorerModal, setExplorerTab,
// setExplorerInstrument, setExplorerGridDensity, selectExplorerChord, playExplorerChord, renderChordExplorerHeader,
// renderExplorerVoicings, selectExplorerVoicing, renderChordExplorer, renderRhythmArpeggios y playRhythmArpeggio).
// Como en la app actual, lo elegido (pestaña, instrumento, tamaño, acorde, filtro…) se conserva mientras la app esté abierta.
import { openView } from '../nav/legacy';
import { presetChordMap } from './ChordMapModal';
import { useEffect, useMemo, useRef, useState } from 'react';
import { playChordAudio } from '../../audio/chordSound';
import { SpeedSlider } from '../learn/SpeedToggle';
import { ToneSelect, saveTone, savedTone } from '../learn/guitarTones';
import { playGuitarNotes, stopGuitar, type GuitarTone } from '../../audio/guitar';
import {
  ARPEGGIO_CATS, ARPEGGIO_QUICK_CHORDS, RHYTHM_ARPEGGIOS, arpeggioScheduleStrings, buildArpeggioTabHtml, EXPLORER_QUALITIES, explorerChordList, type ArpeggioCat,
} from '../../music/arpeggios';
import { getChordNotes } from '../../music/chords';
import type { DiagramInstrument } from '../../music/diagram';
import { formatChordDisplay } from '../../music/notes';
import { getChordVoicings } from '../../music/voicings';
import { usePrefs } from '../../state/prefs';
import { ChordDiagram } from '../chords/ChordDiagram';
import { Modal } from '../Modal';

export type Tab = 'chords' | 'arpeggios';
type Density = 'mini' | 'compact' | 'detailed';
const saved = {
  tab: 'chords' as Tab, instrument: 'guitar' as DiagramInstrument, chord: 'C', voicing: 0, density: 'compact' as Density,
  cat: 'basicos' as ArpeggioCat, speed: 1, activeArp: null as string | null,
};

// Arpegio que hay que mostrar al abrir el diccionario (las sugerencias de la canción llevan a él).
let pendingArp: { id: string; chord: string } | null = null;
/** Abre el diccionario en ese acorde (al entrar por una página acordes/<acorde>/). */
export function presetDictionaryChord(chord: string | null, instrument: DiagramInstrument = 'guitar'): void { Object.assign(saved, { tab: 'chords', voicing: 0, instrument }, chord ? { chord } : {}); }
export function focusArpeggio(id: string, chord: string): void { pendingArp = { id, chord }; }

const TAB_ON = 'px-2.5 py-1.5 rounded-lg leading-tight text-center text-xs font-extrabold bg-amber-600 text-white transition flex items-center justify-center gap-1.5';
const TAB_OFF = 'px-2.5 py-1.5 rounded-lg leading-tight text-center text-xs font-bold text-stone-700 hover:text-stone-950 transition flex items-center justify-center gap-1.5';
const INST_ON = 'py-1.5 px-2.5 rounded-xl text-[11px] font-bold bg-amber-600 text-white';
const INST_OFF = 'py-1.5 px-2.5 rounded-xl text-[11px] font-bold bg-white border border-[#DED5C1] text-stone-700';
const DEN_ON = 'px-2 py-1 rounded-lg text-[10px] font-bold bg-amber-600 text-white';
const DEN_OFF = 'px-2 py-1 rounded-lg text-[10px] font-bold bg-white border border-[#DED5C1] text-stone-700';
const INSTRUMENTS: [DiagramInstrument, string][] = [['guitar', 'Guitarra'], ['bass', 'Bajo'], ['piano', 'Piano'], ['ukulele', 'Ukelele']];
const DENSITIES: [Density, string][] = [['mini', 'S'], ['compact', 'M'], ['detailed', 'L']];
const GRID: Record<Density, string> = { mini: 'grid-cols-4 lg:grid-cols-8 gap-1.5', compact: 'grid-cols-3 lg:grid-cols-6 gap-2', detailed: 'grid-cols-2 lg:grid-cols-4 gap-2.5' };

export function ChordExplorerModal({ open, onClose, openTab }: { open: boolean; onClose(): void; /** Pestaña con la que se abre (setExplorerTab de la app actual). */ openTab?: Tab }) {
  const { prefs, tr, dark } = usePrefs();
  const { t, tx } = tr;
  const show = (c: string) => formatChordDisplay(c, prefs.notation);
  const [tab, setTab] = useState<Tab>(saved.tab);
  const [instrument, setInstrument] = useState<DiagramInstrument>(saved.instrument);
  const [chord, setChord] = useState(saved.chord);
  const [voicing, setVoicing] = useState(saved.voicing);
  const [density, setDensity] = useState<Density>(saved.density);
  const [cat, setCat] = useState<ArpeggioCat>(saved.cat);
  const [speed, setSpeed] = useState<number>(typeof saved.speed === 'number' ? saved.speed : 1);
  const [gtr, setGtr] = useState<GuitarTone>(savedTone);
  const [quality, setQuality] = useState('Mm');
  // El arpegio se programa por duración: más velocidad, notas más juntas.
  const restartArp = useRef(0);
  const arpNotes = (a: (typeof RHYTHM_ARPEGGIOS)[number], sp: number, t: GuitarTone) => arpeggioScheduleStrings(a, chord, 1 / sp, t === 'ukulele', headInst === 'guitar' ? headShape : null);
  const [activeArp, setActiveArp] = useState<string | null>(saved.activeArp);
  Object.assign(saved, { tab, instrument, chord, voicing, density, cat, speed, activeArp });
  useEffect(() => { if (open && openTab) setTab(openTab); }, [open, openTab]);
  useEffect(() => {
    if (!open || !pendingArp) return;
    const { id, chord: c } = pendingArp; pendingArp = null;
    const arp = RHYTHM_ARPEGGIOS.find((a) => a.id === id);
    if (!arp) return;
    setTab('arpeggios'); setCat(arp.cat); setActiveArp(id);
    if (c) { setChord(c); setVoicing(0); }
    window.setTimeout(() => document.querySelector(`[data-arp="${id}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 120);
  }, [open]);
  const accentKey = `${prefs.accentTheme}|${dark}`;
  // Cabecera: en «Arpegios» el diagrama es siempre de guitarra. Las formas solo se ofrecen con guitarra.
  const headInst: DiagramInstrument = tab === 'arpeggios' ? 'guitar' : instrument;
  // Suena el instrumento del diagrama (piano, ukelele y bajo con sus sonidos grabados).
  const voicings = useMemo(() => (headInst === 'guitar' ? getChordVoicings(chord) : []), [headInst, chord]);
  const vIdx = voicing >= voicings.length ? 0 : voicing;
  const headShape = voicings[vIdx]?.shape ?? null;
  // La forma elegida suena con sus propias notas (al cambiar de acorde, la primera forma).
  const sound = (c: string, arp = false, shape: number[] | null = c === chord ? headShape : null) => playChordAudio(c, headInst, arp, shape);

  const selectChord = (c: string) => {
    if (c !== chord) setVoicing(0);
    setChord(c);
    sound(c);
  };
  // «Escuchar» suena en bucle hasta pulsar «Parar», otro arpegio o cerrar la ventana. Cada vuelta toma el
  // acorde, la velocidad y el instrumento de ese momento.
  const [loopArp, setLoopArp] = useState<string | null>(null);
  const loopTimer = useRef<number | undefined>(undefined);
  const live = useRef({ speed, gtr, chord }); live.current = { speed, gtr, chord };
  const stopArp = () => { clearTimeout(loopTimer.current); loopTimer.current = undefined; setLoopArp(null); stopGuitar(); };
  const listenArpeggio = (id: string) => {
    const arp = RHYTHM_ARPEGGIOS.find((a) => a.id === id);
    if (!arp) return;
    if (loopArp === id) { stopArp(); return; }
    clearTimeout(loopTimer.current);
    setActiveArp(arp.id); setLoopArp(arp.id);
    const round = () => {
      const { speed: sp, gtr: tone } = live.current;
      void playGuitarNotes(arpNotes(arp, sp, tone), { tone });
      const period = 2 * arp.steps.length * arp.stepMs / sp;
      loopTimer.current = window.setTimeout(round, period);
    };
    round();
  };
  useEffect(() => { if (!open) stopArp(); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { clearTimeout(loopTimer.current); stopGuitar(); }, []);

  const cards = RHYTHM_ARPEGGIOS.filter((a) => cat === 'todos' || a.cat === cat);
  return (
    <Modal open={open} onClose={onClose} labelledBy="dictTitle-heading" backdropClassName="p-3 lg:p-6"
      panelClassName="bg-[#FFFDF9] border border-[#E6DEC8] rounded-2xl w-full max-w-3xl lg:max-w-6xl h-[86vh] p-4 flex flex-col gap-3 shadow-xl">
      <div id="chord-explorer-modal" className="contents">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 id="dictTitle-heading" className="text-sm font-extrabold text-stone-900">{t('dictTitle')}</h3>
            <p id="dictSub-heading" className="text-[11px] text-stone-500">{t('dictSub')}</p>
          </div>
          <button type="button" onClick={onClose} className="w-7 h-7 rounded-lg bg-stone-100 text-stone-700 text-xs" title={tx('Cerrar')} aria-label={tx('Cerrar')}><i className="fa-solid fa-xmark" aria-hidden="true"></i></button>
        </div>

        <div className="grid grid-cols-2 gap-1 bg-[#EFE9DC] p-1 rounded-xl border border-[#E6DEC8]" role="tablist">
          <button type="button" id="exp-tab-chords" role="tab" aria-selected={tab === 'chords'} onClick={() => setTab('chords')} className={tab === 'chords' ? TAB_ON : TAB_OFF}>
            <i className="fa-solid fa-guitar shrink-0" aria-hidden="true"></i><span>{tx('Acordes')}</span>
          </button>
          <button type="button" id="exp-tab-arpeggios" role="tab" aria-selected={tab === 'arpeggios'} onClick={() => setTab('arpeggios')} className={tab === 'arpeggios' ? TAB_ON : TAB_OFF}>
            <i className={`fa-solid fa-wave-square shrink-0 ${tab === 'arpeggios' ? '' : 'text-amber-700'}`} aria-hidden="true"></i><span>{tx('Arpegios por Ritmo')}</span>
          </button>
        </div>

        <div id="explorer-body" className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden flex flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-4">
        <div id="explorer-left" className="flex flex-col gap-3 shrink-0 lg:shrink lg:min-h-0 lg:overflow-y-auto lg:pr-1">
        {tab === 'chords' && (
          <div id="exp-chords-toolbar" className="flex flex-wrap items-center justify-between gap-2 bg-[#F7F4EE] border border-[#E6DEC8] rounded-xl p-2">
            <div className="grid grid-cols-4 gap-1">
              {INSTRUMENTS.map(([k, label]) => (
                <button key={k} type="button" id={`exp-inst-${k}`} aria-pressed={instrument === k} onClick={() => setInstrument(k)} className={instrument === k ? INST_ON : INST_OFF}>{tx(label)}</button>
              ))}
            </div>
            <div className="flex items-center gap-1" role="group" aria-label={tx('Tamaño')}>
              {DENSITIES.map(([k, label]) => (
                <button key={k} type="button" id={`exp-grid-${k}`} aria-pressed={density === k} onClick={() => setDensity(k)} className={density === k ? DEN_ON : DEN_OFF}>{label}</button>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 bg-white border border-[#E6DEC8] rounded-xl p-2.5">
          <div className="flex items-center gap-3 min-w-0">
            <div id="explorer-chord-diagram" className="shrink-0">
              <ChordDiagram key={accentKey} chord={chord} inst={headInst} shape={headShape} leftHanded={prefs.leftHanded} accentKey={accentKey} />
            </div>
            <div className="min-w-0">
              <div id="explorer-chord-title" className="text-base font-extrabold text-amber-800">{show(chord)}</div>
              <div id="explorer-chord-notes" className="text-xs font-mono text-stone-500 whitespace-nowrap">{getChordNotes(chord).map(show).join(' · ')}</div>
            </div>
          </div>
          <div className="flex flex-col items-stretch gap-1.5 shrink-0">
            <button type="button" onClick={() => sound(chord, false)} className="px-3 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-bold"><i className="fa-solid fa-play mr-1" aria-hidden="true"></i>{tx('Golpe')}</button>
            <button type="button" id="exp-arp-btn" onClick={() => sound(chord, true)} className="px-3 py-1.5 rounded-xl bg-stone-900 text-white text-xs font-bold">{tx('Arpegio')}</button>
            <button type="button" id="exp-map-btn" onClick={() => { presetChordMap(chord); openView('mapa-acordes'); }} className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold" title={tx('¿A dónde voy desde aquí?')}><i className="fa-solid fa-diagram-project mr-1" aria-hidden="true"></i>{tx('Mapa')}</button>
          </div>
        </div>

        {voicings.length >= 2 && (
          <div id="explorer-chord-voicings" className="bg-white border border-[#E6DEC8] rounded-xl p-2.5">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-extrabold uppercase text-stone-500">{tx(`Formas de tocar ${show(chord)}`)}</span>
              <span className="text-[10px] text-stone-400">{tx('Toca una para probarla')}</span>
            </div>
            <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${voicings.length}, minmax(0, 1fr))` }}>
              {voicings.map((v, i) => (
                <button key={i} type="button" aria-pressed={i === vIdx} onClick={() => { setVoicing(i); sound(chord, false, v.shape); }}
                  className={`rounded-xl border-2 ${i === vIdx ? 'border-amber-500 bg-amber-50' : 'border-[#E6DEC8] bg-white hover:border-amber-300'} p-1.5 flex flex-col items-center transition`}>
                  <ChordDiagram key={accentKey} chord={chord} inst="guitar" compact shape={v.shape} leftHanded={prefs.leftHanded} accentKey={accentKey} />
                  <span className="text-[10px] font-bold text-stone-700 leading-tight mt-1 text-center">{tx(v.name)}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        </div>
        <div id="explorer-right" className="flex flex-col gap-3 shrink-0 lg:shrink lg:min-h-0 lg:flex-1">

        {tab === 'chords' && (
          <div id="explorer-quality" className="flex flex-wrap gap-1 pb-1.5 mb-1 shrink-0" role="group" aria-label={tx('Tipo de acorde')}>
            {EXPLORER_QUALITIES.map(([q, label]) => (
              <button key={q} type="button" aria-pressed={quality === q} onClick={() => { setQuality(q); const l = explorerChordList(q); if (l[0] && q !== 'Mm') selectChord(l.find((c) => c.startsWith(chord.replace(/^([A-G][#b]?).*/, '$1'))) || l[0]); }}
                className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border ${quality === q ? 'bg-amber-600 text-white border-amber-700' : 'bg-white text-stone-700 border-[#DED5C1] hover:bg-stone-100'}`}>
                {tx(label)}
              </button>
            ))}
          </div>
        )}
        {tab === 'chords' && (
          <div id="explorer-chords-grid" className={`lg:flex-1 lg:overflow-y-auto pr-0.5 grid ${GRID[density]} content-start`}>
            {explorerChordList(quality).map((ch) => (
              <button key={ch} type="button" aria-pressed={ch === chord} onClick={() => selectChord(ch)}
                className={`p-2 rounded-xl border cursor-pointer flex flex-col items-center ${ch === chord ? 'border-amber-500 bg-amber-50' : 'border-[#E6DEC8] bg-white'}`}>
                <span className="text-xs font-extrabold text-amber-800 mb-1">{show(ch)}</span>
                <ChordDiagram key={accentKey} chord={ch} inst={instrument} compact={density !== 'detailed'} leftHanded={prefs.leftHanded} accentKey={accentKey} />
              </button>
            ))}
          </div>
        )}

        {tab === 'arpeggios' && (
          <div id="explorer-arpeggios-panel" className="lg:flex-1 lg:overflow-y-auto pr-0.5 space-y-2.5">
            <ToneSelect value={gtr} onChange={(t) => { setGtr(t); saveTone(t); stopGuitar(); }} tx={tx} />
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 mr-1 shrink-0">{tx('Acorde base:')}</span>
              {ARPEGGIO_QUICK_CHORDS.map((ch) => (
                <button key={ch} type="button" aria-pressed={ch === chord} onClick={() => selectChord(ch)}
                  className={`px-2.5 py-1 rounded-lg font-mono text-xs font-extrabold shrink-0 transition ${ch === chord ? 'bg-amber-600 text-white' : 'bg-white border border-[#DED5C1] text-stone-800 hover:bg-amber-50'}`}>{show(ch)}</button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 shrink-0">{tx('Estilo')}</span>
              <span className="relative flex-1">
                <select id="arp-cat-select" value={cat} onChange={(e) => setCat(e.target.value as ArpeggioCat)}
                  className="w-full appearance-none pl-3 pr-8 py-2 rounded-xl border border-[#DED5C1] bg-white text-sm font-bold text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-500">
                  {ARPEGGIO_CATS.map(([k, n]) => <option key={k} value={k}>{tx(n)}{k === 'todos' ? '' : ` (${RHYTHM_ARPEGGIOS.filter((a) => a.cat === k).length})`}</option>)}
                </select>
                <i className="fa-solid fa-chevron-down absolute right-3 top-1/2 -translate-y-1/2 text-stone-500 text-[10px] pointer-events-none" aria-hidden="true"></i>
              </span>
            </div>
            <div className="text-[10px] text-stone-500">{tx(`p pulgar · i índice · m medio · a anular · (i+m) a la vez. ${RHYTHM_ARPEGGIOS.length} arpegios en total.`)}</div>
            {cards.map((arp) => (
              <div key={arp.id} data-arp={arp.id} className={`p-3 rounded-2xl border transition space-y-2 ${activeArp === arp.id ? 'border-amber-500 bg-amber-50/70' : 'border-[#E6DEC8] bg-white'}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-extrabold text-stone-900">{tx(arp.name)}</span>
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-mono text-[10px] font-bold">{tx(arp.rhythm)}</span>
                    </div>
                    <div className="text-[11px] text-stone-500 mt-0.5">{tx(arp.desc)}</div>
                  </div>
                  <div className="shrink-0 w-[132px]">
                    <button type="button" data-listen="" onClick={() => listenArpeggio(arp.id)} className={`w-full px-3 py-1.5 rounded-xl ${loopArp === arp.id ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-600 hover:bg-emerald-700'} active:scale-95 text-white text-xs font-bold flex items-center justify-center gap-1 transition`}>
                      <i className={`fa-solid ${loopArp === arp.id ? 'fa-stop' : 'fa-play'}`} aria-hidden="true"></i><span>{tx(loopArp === arp.id ? 'Parar' : 'Escuchar')}</span>
                    </button>
                    <SpeedSlider speed={speed} tx={tx} onChange={(sp) => { setSpeed(sp); clearTimeout(restartArp.current); if (activeArp && !loopArp) { const a = RHYTHM_ARPEGGIOS.find((x) => x.id === activeArp); if (a) restartArp.current = window.setTimeout(() => void playGuitarNotes(arpNotes(a, sp, gtr), { tone: gtr }), 250); } }} />
                  </div>
                </div>
                <div className="flex items-center justify-between text-[11px] bg-[#F7F4EE] border border-[#E6DEC8] rounded-lg px-2.5 py-1">
                  <span className="font-semibold text-stone-600">{tx('Mano derecha:')}</span>
                  <span className="font-mono font-extrabold text-amber-800 tracking-wide">{arp.fingers}</span>
                </div>
                {/* Tablatura generada con la misma función que la app actual: solo números y nombres de cuerda fijos. */}
                <div dangerouslySetInnerHTML={{ __html: buildArpeggioTabHtml(arp, chord, headShape) }} />
              </div>
            ))}
          </div>
        )}
        </div>
        </div>
      </div>
    </Modal>
  );
}
