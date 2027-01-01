// «Diccionario Panorámico de Acordes» (los arpegios están en Aprende): traslado de #chord-explorer-modal (openChordExplorerModal,
// setExplorerInstrument, setExplorerGridDensity, selectExplorerChord, playExplorerChord, renderChordExplorerHeader,
// renderExplorerVoicings, selectExplorerVoicing, renderChordExplorer).
// Como en la app actual, lo elegido (instrumento, tamaño, acorde, filtro…) se conserva mientras la app esté abierta.
import { openView } from '../nav/legacy';
import { presetChordMap } from './ChordMapModal';
import { useMemo, useState } from 'react';
import { playChordAudio } from '../../audio/chordSound';
import { EXPLORER_QUALITIES, explorerChordList } from '../../music/arpeggios';
import { getChordNotes } from '../../music/chords';
import type { DiagramInstrument } from '../../music/diagram';
import { formatChordDisplay } from '../../music/notes';
import { getChordVoicings } from '../../music/voicings';
import { usePrefs } from '../../state/prefs';
import { ChordDiagram } from '../chords/ChordDiagram';
import { WinPage } from '../WinPage';

type Density = 'mini' | 'compact' | 'detailed';
const saved = { instrument: 'guitar' as DiagramInstrument, chord: 'C', voicing: 0, density: 'compact' as Density };

/** Abre el diccionario en ese acorde (al entrar por una página acordes/<acorde>/). */
export function presetDictionaryChord(chord: string | null, instrument: DiagramInstrument = 'guitar'): void { Object.assign(saved, { voicing: 0, instrument }, chord ? { chord } : {}); }

const INSTRUMENTS: [DiagramInstrument, string][] = [['guitar', 'Guitarra'], ['bass', 'Bajo'], ['piano', 'Piano'], ['ukulele', 'Ukelele']];
const DENSITIES: [Density, string][] = [['mini', 'S'], ['compact', 'M'], ['detailed', 'L']];
const GRID: Record<Density, string> = { mini: 'grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-1.5', compact: 'grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-2', detailed: 'grid-cols-2 lg:grid-cols-2 xl:grid-cols-4 gap-2.5' };

export function ChordExplorerModal({ open, onClose }: { open: boolean; onClose(): void }) {
  const { prefs, tr, dark } = usePrefs();
  const { t, tx } = tr;
  const show = (c: string) => formatChordDisplay(c, prefs.notation);
  const [instrument, setInstrument] = useState<DiagramInstrument>(saved.instrument);
  const [chord, setChord] = useState(saved.chord);
  const [voicing, setVoicing] = useState(saved.voicing);
  const [density, setDensity] = useState<Density>(saved.density);
  const [quality, setQuality] = useState('Mm');
  Object.assign(saved, { instrument, chord, voicing, density });
  const accentKey = `${prefs.accentTheme}|${dark}`;
  // Las formas solo se ofrecen con guitarra.
  // Suena el instrumento del diagrama (piano, ukelele y bajo con sus sonidos grabados).
  const voicings = useMemo(() => (instrument === 'guitar' ? getChordVoicings(chord) : []), [instrument, chord]);
  const vIdx = voicing >= voicings.length ? 0 : voicing;
  const headShape = voicings[vIdx]?.shape ?? null;
  // La forma elegida suena con sus propias notas (al cambiar de acorde, la primera forma).
  const sound = (c: string, arp = false, shape: number[] | null = c === chord ? headShape : null) => playChordAudio(c, instrument, arp, shape);

  const selectChord = (c: string) => {
    if (c !== chord) setVoicing(0);
    setChord(c);
    sound(c);
  };
  if (!open) return null;
  return (
    <WinPage id="chord-explorer-modal" titleId="dictTitle-heading" title={t('dictTitle')} sub={t('dictSub')} onClose={onClose}>
        <div id="explorer-body" className="flex flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-6 lg:items-start">
        <div id="explorer-left" className="flex flex-col gap-3 lg:sticky lg:top-5">
                  <div id="exp-chords-toolbar" className="flex flex-wrap items-center justify-between gap-2 ">
            <div className="lt-seg flex-auto w-full sm:w-auto">
              {INSTRUMENTS.map(([k, label]) => (
                <button key={k} type="button" id={`exp-inst-${k}`} aria-pressed={instrument === k} onClick={() => setInstrument(k)}>{tx(label)}</button>
              ))}
            </div>
            <div className="lt-seg flex-auto sm:flex-none" role="group" aria-label={tx('Tamaño')}>
              {DENSITIES.map(([k, label]) => (
                <button key={k} type="button" id={`exp-grid-${k}`} aria-pressed={density === k} onClick={() => setDensity(k)} className="px-3">{label}</button>
              ))}
            </div>
          </div>

        <div className="flex items-center justify-between gap-2 bg-white border border-[#E6DEC8] rounded-xl p-2.5">
          <div className="flex items-center gap-3 min-w-0">
            <div id="explorer-chord-diagram" className="shrink-0">
              <ChordDiagram key={accentKey} chord={chord} inst={instrument} shape={headShape} leftHanded={prefs.leftHanded} accentKey={accentKey} />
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
        <div id="explorer-right" className="flex flex-col gap-3 min-w-0">

                  <div id="explorer-quality" className="flex flex-wrap gap-1 pb-1.5 mb-1 shrink-0" role="group" aria-label={tx('Tipo de acorde')}>
            {EXPLORER_QUALITIES.map(([q, label]) => (
              <button key={q} type="button" aria-pressed={quality === q} onClick={() => { setQuality(q); const l = explorerChordList(q); if (l[0] && q !== 'Mm') selectChord(l.find((c) => c.startsWith(chord.replace(/^([A-G][#b]?).*/, '$1'))) || l[0]); }}
                className={`px-3 rounded-lg text-[11px] font-bold border ${quality === q ? 'bg-amber-600 text-white border-amber-700' : 'bg-white text-stone-700 border-[#DED5C1] hover:bg-stone-100'}`}>
                {tx(label)}
              </button>
            ))}
          </div>
                  <div id="explorer-chords-grid" className={`grid ${GRID[density]} content-start`}>
            {explorerChordList(quality).map((ch) => (
              <button key={ch} type="button" aria-pressed={ch === chord} onClick={() => selectChord(ch)}
                className={`p-2 rounded-xl border cursor-pointer flex flex-col items-center ${ch === chord ? 'border-amber-500 bg-amber-50' : 'border-[#E6DEC8] bg-white'}`}>
                <span className="text-xs font-extrabold text-amber-800 mb-1">{show(ch)}</span>
                <ChordDiagram key={accentKey} chord={ch} inst={instrument} compact={density !== 'detailed'} leftHanded={prefs.leftHanded} accentKey={accentKey} />
              </button>
            ))}
          </div>
        </div>
        </div>
    </WinPage>
  );
}
