// «¿Qué puedo tocar?» (playable-modal de la app actual: openPlayable, renderPlayable y compañía): marcas los
// acordes que sabes y te dice qué canciones del catálogo puedes tocar (con cejilla si hace falta), cuáles te
// quedan a un acorde y qué acorde te conviene aprender.
import { useState } from 'react';
import {
  PLAYABLE_GROUPS, analyzePlayable, learnPlayableChord, playableState, setPlayableGroup, togglePlayableChord, togglePlayableSimplify,
} from '../../features/discover/playable';
import { formatChordDisplay } from '../../music/notes';
import { useLibrary } from '../../state/library';
import { usePrefs } from '../../state/prefs';
import type { Song } from '../../data/types';
import { ChordModal } from '../chords/ChordModal';

export function PlayableModal({ open, onClose, onOpenSong }: { open: boolean; onClose(): void; onOpenSong(id: string | number): void }) {
  const { store, prefs, tr, toast } = usePrefs();
  const { tx } = tr;
  const { songs } = useLibrary();
  const [, setTick] = useState(0);
  const [chordModal, setChordModal] = useState<string | null>(null);
  if (!open) return null;
  const show = (c: string) => formatChordDisplay(c, prefs.notation);
  const refresh = () => setTick((n) => n + 1);
  const st = playableState(store.readScores());
  const known = new Set(st.knownChords);
  const res = analyzePlayable(songs, st);
  const openSong = (id: string | number) => { onClose(); onOpenSong(id); };

  const songRow = (song: Song, extra: React.ReactNode) => (
    <button key={String(song.id)} type="button" onClick={() => openSong(song.id)} className="w-full min-w-0 flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-[#E6DEC8] hover:border-amber-400 text-left">
      <i className="fa-solid fa-music text-amber-600 text-xs" aria-hidden="true"></i>
      <span className="min-w-0 flex-1"><span className="block text-sm font-bold text-stone-900 truncate">{song.title || ''}</span><span className="block text-[11px] text-stone-500 truncate">{song.artist || ''}</span></span>
      {extra}
    </button>
  );

  return (
    <div id="playable-modal" className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      onKeyDown={(e) => { if (e.key === 'Escape' && !chordModal) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="playable-title" className="bg-[#FFFDF9] rounded-t-2xl sm:rounded-2xl w-full max-w-2xl lg:max-w-4xl max-h-[92vh] flex flex-col shadow-2xl border border-[#E6DEC8]">
        <div className="flex items-center justify-between gap-2 px-4 pt-3 pb-2 border-b border-[#EFE9DC]">
          <div>
            <h3 id="playable-title" className="text-base font-extrabold text-stone-900"><i className="fa-solid fa-unlock-keyhole text-amber-600 mr-1.5" aria-hidden="true"></i>{tx('¿Qué puedo tocar?')}</h3>
            <p className="text-[11px] text-stone-500">{tx('Marca los acordes que ya sabes y te digo qué canciones puedes tocar')}</p>
          </div>
          <button type="button" onClick={onClose} autoFocus className="w-8 h-8 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs" aria-label={tx('Cerrar')}><i className="fa-solid fa-xmark" aria-hidden="true"></i></button>
        </div>
        <div id="playable-body" className="overflow-y-auto px-4 py-3">
          {PLAYABLE_GROUPS.map((g, gi) => {
            const all = g.chords.every((c) => known.has(c));
            return (
              <div key={g.name} className="mb-2.5">
                <div className="flex items-center justify-between mb-1"><span className="text-[11px] font-extrabold uppercase text-stone-500">{tx(g.name)}</span>
                  <button type="button" onClick={() => { setPlayableGroup(store, gi, !all); refresh(); }} className="text-[11px] font-bold text-amber-700 underline">{all ? tx('Quitar todos') : tx('Los sé todos')}</button></div>
                <div className="flex flex-wrap gap-1.5">{g.chords.map((c) => (
                  <button key={c} type="button" aria-pressed={known.has(c)} onClick={() => { togglePlayableChord(store, c); refresh(); }}
                    className={`min-w-[44px] px-2.5 py-1.5 rounded-lg text-sm font-extrabold font-mono border transition ${known.has(c) ? 'bg-amber-500 border-amber-500 text-zinc-950' : 'bg-white border-[#DED5C1] text-stone-600 hover:border-amber-400'}`}>{show(c)}</button>
                ))}</div>
              </div>
            );
          })}
          <label className="flex items-center gap-2 text-[12px] text-stone-600 mb-3 cursor-pointer"><input type="checkbox" checked={st.playableSimplify} onChange={() => { togglePlayableSimplify(store); refresh(); }} className="w-4 h-4 accent-amber-600" />{tx('Tocar Am7, Cmaj7, sus… como su acorde básico')}</label>
          {res.nextChords.length > 0 && (
            <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-3 mb-3">
              <div className="text-[11px] font-extrabold uppercase text-emerald-800 mb-1.5"><i className="fa-solid fa-key mr-1" aria-hidden="true"></i>{tx('Tu siguiente acorde')}</div>
              <div className="flex flex-wrap gap-2">{res.nextChords.map(([c, n]) => (
                <div key={c} className="flex items-center gap-2 bg-white border border-emerald-200 rounded-xl px-2.5 py-1.5">
                  <button type="button" onClick={() => setChordModal(c)} className="text-base font-extrabold font-mono text-emerald-800 underline decoration-dotted">{show(c)}</button>
                  <span className="text-[11px] text-stone-600">{tx(`desbloquea ${n} ${n === 1 ? 'canción' : 'canciones'}`)}</span>
                  <button type="button" onClick={() => { learnPlayableChord(store, c); refresh(); toast(tx(`${show(c)} añadido a tus acordes`)); }} className="text-[11px] font-bold px-2 py-1 rounded-lg bg-emerald-600 text-white">{tx('Ya lo sé')}</button>
                </div>
              ))}</div>
            </div>
          )}
          <div className="text-sm font-extrabold text-stone-900 mb-1.5">{tx(`Puedes tocar ${res.can.length} ${res.can.length === 1 ? 'canción' : 'canciones'}`)}</div>
          <div className="grid gap-1.5 sm:grid-cols-2 mb-3">
            {res.can.length
              ? res.can.slice(0, 60).map((it) => songRow(it.song, it.capo
                ? <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-stone-900 text-white shrink-0">{tx(`Cejilla ${it.capo}`)}</span>
                : <span className="text-[10px] text-stone-400 shrink-0">{tx(`${it.n} acordes`)}</span>))
              : <div className="text-[12px] text-stone-500">{tx('Todavía ninguna. Marca más acordes o mira cuál te conviene aprender.')}</div>}
          </div>
          {res.almost.length > 0 && (<>
            <div className="text-sm font-extrabold text-stone-900 mb-1.5">{tx('Te falta solo un acorde')}</div>
            <div className="grid gap-1.5 sm:grid-cols-2">{res.almost.slice(0, 40).map((it) => songRow(it.song, <span className="text-[11px] font-extrabold font-mono px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 shrink-0">+{show(it.missing)}</span>))}</div>
          </>)}
          <div className="text-[10px] text-stone-400 mt-3">{tx('Se busca en las canciones cargadas del catálogo. Con cejilla, la canción suena en su tono original usando formas que ya sabes.')}</div>
        </div>
      </div>
      <ChordModal chord={chordModal} instrument={prefs.instrument} onClose={() => setChordModal(null)} />
    </div>
  );
}
