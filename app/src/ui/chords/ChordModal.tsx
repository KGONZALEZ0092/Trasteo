// Ventana de acorde: traslado de #chord-modal (openChordModal, renderChordVoicingsInModal, selectChordVoicing).
import { useEffect, useState } from 'react';
import { playChord, playChordAudio, setModalChord } from '../../audio/chordSound';
import type { Instrument } from '../../data/localStore';
import { getChordNotes } from '../../music/chords';
import { formatChordDisplay } from '../../music/notes';
import { getChordVoicings } from '../../music/voicings';
import { usePrefs } from '../../state/prefs';
import { Modal } from '../Modal';
import { ChordDiagram } from './ChordDiagram';

export function ChordModal({ chord, instrument, onClose }: { chord: string | null; instrument: Instrument; onClose(): void }) {
  const { prefs, tr } = usePrefs();
  const { tx } = tr;
  const [vi, setVi] = useState(0);
  const voicings = chord ? getChordVoicings(chord) : [];
  const shape = instrument === 'guitar' ? (voicings[vi] ?? voicings[0])?.shape ?? null : null;
  const sound = (arpeggio: boolean) => chord && (instrument === 'guitar' ? playChord(chord, shape, arpeggio) : playChordAudio(chord, instrument, arpeggio));

  // Al abrir suena el acorde, como en la app actual.
  useEffect(() => {
    setVi(0);
    if (chord) setModalChord(chord, 0);
    if (chord) { if (instrument === 'guitar') playChord(chord, getChordVoicings(chord)[0]?.shape ?? null, false); else playChordAudio(chord, instrument, false); }
  }, [chord, instrument]);

  const show = (c: string) => formatChordDisplay(c, prefs.notation);
  return (
    <Modal open={!!chord} onClose={onClose} labelledBy="modal-chord-name"
      panelClassName="bg-[#FFFDF9] border border-[#E6DEC8] rounded-2xl w-full max-w-xs p-4 space-y-3 shadow-xl text-center">
      {chord && <>
        <div className="flex items-center justify-between">
          <div className="text-left">
            <h3 id="modal-chord-name" className="text-lg font-extrabold text-amber-800 leading-none">{show(chord)}</h3>
            <p className="text-[11px] font-mono text-stone-500 mt-1">{getChordNotes(chord).map(show).join(' · ')}</p>
          </div>
          <button type="button" onClick={onClose} className="w-7 h-7 rounded-lg bg-stone-100 text-stone-700 text-xs" title={tx('Cerrar')} aria-label={tx('Cerrar')}><i className="fa-solid fa-xmark" aria-hidden="true"></i></button>
        </div>
        <div className="flex justify-center py-2 bg-white border border-[#EFE9DC] rounded-xl">
          <ChordDiagram chord={chord} inst={instrument} shape={shape} leftHanded={prefs.leftHanded} accentKey={prefs.accentTheme} />
        </div>
        {instrument === 'guitar' && voicings.length >= 2 && (
          <div className="text-left">
            <div className="text-[10px] font-extrabold uppercase text-stone-500 mb-1">{tx('Otras formas de tocarlo')}</div>
            <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${voicings.length}, minmax(0, 1fr))` }}>
              {voicings.map((v, i) => (
                <button key={i} type="button" aria-pressed={i === vi} onClick={() => { setVi(i); setModalChord(chord, i); playChord(chord, v.shape, false); }}
                  className={`rounded-xl border ${i === vi ? 'border-amber-500 bg-amber-50' : 'border-[#E6DEC8] bg-white'} p-1 flex flex-col items-center transition`}>
                  <ChordDiagram chord={chord} inst="guitar" compact shape={v.shape} leftHanded={prefs.leftHanded} accentKey={prefs.accentTheme} />
                  <span className="text-[9px] font-bold text-stone-600 leading-tight mt-0.5">{v.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => sound(false)} className="py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold">
            <i className="fa-solid fa-volume-high mr-1" aria-hidden="true"></i><span>{tx('Golpe')}</span>
          </button>
          <button type="button" onClick={() => sound(true)} className="py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold">
            <i className="fa-solid fa-guitar mr-1" aria-hidden="true"></i><span>{tx('Arpegio')}</span>
          </button>
        </div>
      </>}
    </Modal>
  );
}
