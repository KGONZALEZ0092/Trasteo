// «Añadir a setlist»: traslado de #setlist-modal (renderSetlistModal, toggleSongInSetlist, createSetlistFromModal).
import { useState } from 'react';
import type { Song } from '../../data/types';
import { hasSong, newSetlist, toggleSong } from '../../features/library/setlists';
import { useLibrary } from '../../state/library';
import { usePrefs } from '../../state/prefs';
import { Modal } from '../Modal';

export function AddToSetlistModal({ song, onClose }: { song: Song | null; onClose(): void }) {
  const { tr, toast } = usePrefs();
  const { t, tx } = tr;
  const { setlists, updateSetlists } = useLibrary();
  const [name, setName] = useState('');

  const toggle = (id: string) => {
    if (!song) return;
    const sl = setlists.find((s) => s.id === id);
    const adding = !!sl && !hasSong(sl, song.id);
    updateSetlists((cur) => toggleSong(cur, id, song.id));
    if (adding && sl) { toast(tx(`Añadida a «${sl.name}»`)); setTimeout(onClose, 350); }
  };
  const create = () => {
    const n = name.trim();
    if (!n) { toast(tx('Escribe un nombre para el setlist')); return; }
    if (!song) return;
    updateSetlists((cur) => [newSetlist(n, [song.id]), ...cur]);
    setName('');
    // Igual que al marcar uno existente: aviso y la ventana se cierra sola.
    toast(tx(`Añadida a «${n}»`)); setTimeout(onClose, 350);
  };

  return (
    <Modal open={!!song} onClose={onClose} labelledBy="setlist-modal-title"
      panelClassName="bg-[#FFFDF9] border border-[#E6DEC8] rounded-2xl w-full max-w-xs p-4 space-y-2.5 shadow-xl">
      {song && <>
        <div className="flex items-center justify-between">
          <div>
            <h3 id="setlist-modal-title" className="text-sm font-bold">{tx('Añadir a setlist')}</h3>
            <p className="text-[11px] text-stone-500 truncate max-w-[14rem]">{`${song.title} · ${song.artist || ''}`}</p>
          </div>
          <button type="button" onClick={onClose} className="w-7 h-7 rounded-lg bg-stone-100 text-stone-700 text-xs" title={tx('Cerrar')} aria-label={tx('Cerrar')}><i className="fa-solid fa-xmark" aria-hidden="true"></i></button>
        </div>
        <div className="space-y-1.5 max-h-48 overflow-y-auto">
          {setlists.length ? setlists.map((sl) => {
            const included = hasSong(sl, song.id);
            return (
              <button key={sl.id} type="button" onClick={() => toggle(sl.id)} aria-pressed={included}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border text-xs font-bold transition ${included ? 'bg-amber-50 border-amber-400 text-amber-950' : 'bg-white border-[#DED5C1] text-stone-800 hover:bg-stone-50'}`}>
                <span className="truncate">{sl.name}</span>
                <i className={`fa-solid ${included ? 'fa-circle-check text-emerald-600' : 'fa-plus text-stone-400'}`} aria-hidden="true"></i>
              </button>
            );
          }) : <p className="text-xs text-stone-500">{t('noSetlists')}</p>}
        </div>
        <form className="flex items-center gap-1.5 pt-1 border-t border-[#EFE9DC]" onSubmit={(e) => { e.preventDefault(); create(); }}>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder={tx('Nuevo setlist...')} aria-label={tx('Nuevo setlist...')}
            className="flex-1 bg-white border border-[#DED5C1] rounded-lg px-2.5 py-1.5 text-xs" />
          <button type="submit" className="px-2.5 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-bold" aria-label={tx('Crear')}>+</button>
        </form>
      </>}
    </Modal>
  );
}
