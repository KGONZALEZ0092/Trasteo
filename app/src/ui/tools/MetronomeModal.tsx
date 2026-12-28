// Metrónomo suelto (Herramientas › Metrónomo y trasteo.app/metronomo/): el mismo de las canciones, más grande.
import { usePrefs } from '../../state/prefs';
import { Modal } from '../Modal';
import { Metronome } from '../song/Metronome';

export function MetronomeModal({ open, onClose }: { open: boolean; onClose(): void }) {
  const { tr } = usePrefs();
  const { tx } = tr;
  return (
    <Modal open={open} onClose={onClose} labelledBy="metronome-title" panelClassName="w-full max-w-md bg-[#FFFDF9] rounded-2xl shadow-2xl p-4">
      <div id="metronome-modal" className="flex items-center justify-between gap-2 mb-3">
        <h2 id="metronome-title" className="text-base font-extrabold text-stone-900"><i className="fa-solid fa-stopwatch-20 text-violet-500 mr-1.5" aria-hidden="true"></i>{tx('Metrónomo')}</h2>
        <button type="button" onClick={onClose} aria-label={tx('Cerrar')} className="w-8 h-8 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700"><i className="fa-solid fa-xmark" aria-hidden="true"></i></button>
      </div>
      <Metronome tx={tx} />
      <p className="mt-3 text-[11px] text-stone-500">{tx('Pulsa «Tap» varias veces al ritmo de una canción para saber su tempo.')}</p>
    </Modal>
  );
}
