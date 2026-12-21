// Panel de setlists de la lista: traslado de #setlists-panel y renderSetlistsPanel() de index.html.
// Las setlists de grupo se muestran y se pueden tocar en Modo Bolo, pero se editan en la app actual hasta
// el bloque 10 (si no, los cambios no llegarían al resto del grupo).
import { useState } from 'react';
import type { Song } from '../../data/types';
import { changeTranspose, moveSong, newSetlist, playableIds, removeSong, songTranspose } from '../../features/library/setlists';
import { normalizeTextForMatch } from '../../music/text';
import { useLibrary } from '../../state/library';
import { bestVotedVersion } from '../../features/library/filterSongs';
import { shareSetlist, type SharePayload } from '../../features/song/share';
import { ShareModal } from '../share/ShareModal';
import { usePrefs } from '../../state/prefs';
import { openInLegacy } from '../nav/legacy';

export function SetlistsPanel({ activeId, onSelect, onOpenSong, onStartGig }: {
  activeId: string | null; onSelect(id: string | null): void;
  onOpenSong(setlistId: string, songId: string | number): void; onStartGig(setlistId: string): void;
}) {
  const { tr, toast } = usePrefs();
  const { t, tx } = tr;
  const { songs, setlists, updateSetlists } = useLibrary();
  const [name, setName] = useState('');
  const [q, setQ] = useState('');
  const byId = new Map(songs.map((s) => [String(s.id), s] as const));
  const current = setlists.find((s) => s.id === activeId) ?? setlists[0];
  const [share, setShare] = useState<SharePayload | null>(null);
  // shareActiveSetlist: cada canción con su versión mejor votada.
  const shareCurrent = () => {
    if (!current) return;
    const items = current.songIds.map((id) => byId.get(String(id))).filter((s): s is Song => !!s).map((song) => ({ song, version: bestVotedVersion(song) }));
    setShare(shareSetlist(current.name, items));
  };

  const create = () => {
    const n = name.trim();
    if (!n) { toast(tx('Escribe un nombre para el setlist')); return; }
    const sl = newSetlist(n);
    updateSetlists((cur) => [sl, ...cur]);
    onSelect(sl.id);
    setName('');
  };
  const readOnly = (fn: () => void) => () => {
    if (current?.shared) { toast(tx('Las setlists de grupo se editan, por ahora, en la app actual')); return; }
    fn();
  };
  const remove = (id: string) => {
    const sl = setlists.find((s) => s.id === id);
    if (!sl) return;
    if (sl.shared) { toast(tx('Para salir de un setlist de grupo, usa por ahora la app actual')); return; }
    const index = setlists.findIndex((s) => s.id === id);
    const copy = JSON.parse(JSON.stringify(sl)) as typeof sl;
    updateSetlists((cur) => cur.filter((s) => s.id !== id));
    if (activeId === id) onSelect(null);
    toast(tx(`Setlist «${sl.name}» borrado`), { label: tx('Deshacer'), run: () => {
      updateSetlists((cur) => { const next = [...cur]; next.splice(Math.max(0, index), 0, copy); return next; });
      onSelect(copy.id);
    } });
  };

  const catalog = new Set(byId.keys());
  const all = current ? playableIds(current, catalog).map((id) => byId.get(String(id))!).filter(Boolean) as Song[] : [];
  const nq = normalizeTextForMatch(q);
  const shown = nq ? all.filter((s) => normalizeTextForMatch(`${s.title} ${s.artist || ''}`).includes(nq)) : all;

  return (
    <div className="px-3 lg:px-6 py-2.5 bg-[#F7F4EE] border-b border-[#E6DEC8]">
      <form className="flex items-center gap-1.5 mb-2 max-w-lg" onSubmit={(e) => { e.preventDefault(); create(); }}>
        <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder={tx('Nuevo setlist (ej. Ensayo)...')} aria-label={tx('Nuevo setlist (ej. Ensayo)...')}
          className="flex-1 bg-white border border-[#DED5C1] rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-amber-600" />
        <button type="submit" className="px-3 py-1.5 rounded-lg bg-stone-900 text-white text-xs font-semibold hover:bg-stone-800">{tx('Crear')}</button>
      </form>
      <button type="button" id="setlists-group-btn" onClick={() => openInLegacy('setlists')} className="mb-2 -mt-1 text-[11px] font-bold text-amber-800 hover:underline">
        <i className="fa-solid fa-users mr-1" aria-hidden="true"></i>{tx('Setlists de grupo: compartir con tu grupo o unirte con un código')} <i className="fa-solid fa-arrow-up-right-from-square text-[9px]" aria-hidden="true"></i>
      </button>
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {setlists.length ? setlists.map((s) => {
          const active = s.id === current?.id;
          const n = playableIds(s, catalog).length;
          return (
            <div key={s.id} className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold shrink-0 ${active ? 'bg-amber-600 text-white border-amber-700' : 'bg-white border-[#DED5C1] text-stone-800'}`}>
              <button type="button" onClick={() => onSelect(s.id)} aria-pressed={active} className="cursor-pointer">
                {s.shared && <i className="fa-solid fa-users text-[10px] mr-1" aria-hidden="true"></i>}{s.name} ({n})
              </button>
              <button type="button" onClick={() => remove(s.id)} className="w-7 h-7 -mr-1.5 rounded-full flex items-center justify-center opacity-80 hover:opacity-100 hover:bg-black/10" aria-label={tx(`Borrar setlist ${s.name}`)}>
                <i className="fa-solid fa-xmark text-xs" aria-hidden="true"></i>
              </button>
            </div>
          );
        }) : <span className="text-[11px] text-stone-400">{t('noSetlists')}</span>}
      </div>

      {current && all.length > 0 && (
        <div className="mt-2 mb-1 flex items-center justify-between gap-2 bg-amber-50 border border-amber-300 rounded-xl px-2.5 py-1.5 text-xs">
          <div className="min-w-0">
            <span className="font-extrabold text-amber-950"><i className="fa-solid fa-bolt text-amber-600 mr-1" aria-hidden="true"></i>{tx('Modo Bolo')}</span>
            <span className="text-[11px] text-amber-800 ml-1 truncate">{tx('Secuencia continua con pantalla activa')}</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button type="button" onClick={shareCurrent} className="px-2 py-1 rounded-lg bg-white hover:bg-amber-100 text-amber-950 border border-amber-300 text-[11px] font-bold transition" title={tx('Compartir setlist')}>
              <i className="fa-solid fa-share-nodes mr-0.5" aria-hidden="true"></i>{tx('Compartir')}
            </button>
            <button type="button" onClick={() => onStartGig(current.id)} className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-extrabold transition">{tx('Empezar bolo')}</button>
          </div>
        </div>
      )}
      {current && all.length > 0 && (
        <div className="mt-2 mb-1">
          <div className="relative max-w-md">
            <i className="fa-solid fa-magnifying-glass absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400 text-[11px]" aria-hidden="true"></i>
            <input type="text" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tx('Buscar canción en el setlist...')} aria-label={tx('Buscar canción en el setlist...')}
              className="w-full bg-white border border-[#DED5C1] rounded-lg pl-8 pr-7 py-1 text-xs focus:outline-none focus:border-amber-600" />
            {q && <button type="button" onClick={() => setQ('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 text-[11px]" title={tx('Limpiar')} aria-label={tx('Limpiar')}><i className="fa-solid fa-xmark" aria-hidden="true"></i></button>}
          </div>
        </div>
      )}
      {current && (
        <div className="mt-1.5 space-y-1.5">
          {!all.length ? <div className="text-[11px] text-stone-400 py-1">{t('emptySetlist')}</div>
            : !shown.length ? <div className="text-[11px] text-stone-400 py-1">{tx('No hay coincidencias en este setlist')}</div>
              : shown.map((s) => {
                const realIdx = current.songIds.findIndex((id) => String(id) === String(s.id));
                const trn = songTranspose(current, s.id);
                return (
                  <div key={String(s.id)} className="flex items-center justify-between gap-1 bg-white border border-[#E6DEC8] rounded-xl px-2 py-1.5 text-xs">
                    <div className="flex flex-col -my-1 shrink-0">
                      <button type="button" disabled={realIdx <= 0} onClick={readOnly(() => updateSetlists((c) => moveSong(c, current.id, s.id, -1)))} className={`text-stone-400 hover:text-stone-800 leading-none px-1 ${realIdx <= 0 ? 'opacity-30 pointer-events-none' : ''}`} title={tx('Subir')} aria-label={tx('Subir')}><i className="fa-solid fa-chevron-up text-[9px]" aria-hidden="true"></i></button>
                      <button type="button" disabled={realIdx >= current.songIds.length - 1} onClick={readOnly(() => updateSetlists((c) => moveSong(c, current.id, s.id, 1)))} className={`text-stone-400 hover:text-stone-800 leading-none px-1 ${realIdx >= current.songIds.length - 1 ? 'opacity-30 pointer-events-none' : ''}`} title={tx('Bajar')} aria-label={tx('Bajar')}><i className="fa-solid fa-chevron-down text-[9px]" aria-hidden="true"></i></button>
                    </div>
                    <button type="button" onClick={() => onOpenSong(current.id, s.id)} className="flex-1 min-w-0 text-left font-bold text-stone-800 truncate">
                      <span className="font-mono text-amber-700 mr-1.5">{realIdx + 1}.</span>{s.title}
                    </button>
                    <div className="flex items-center gap-0.5 shrink-0 bg-[#F7F4EE] border border-[#E6DEC8] rounded-lg px-0.5" title={tx('Tono para este setlist')}>
                      <button type="button" onClick={readOnly(() => updateSetlists((c) => changeTranspose(c, current.id, s.id, -1)))} className="w-5 h-5 text-stone-500 hover:text-stone-900 font-bold" aria-label={tx('Bajar tono en este setlist')}>−</button>
                      <span className={`font-mono text-[10px] font-extrabold ${trn ? 'text-amber-700' : 'text-stone-400'} w-6 text-center`}>{trn > 0 ? '+' + trn : (trn || '0')}</span>
                      <button type="button" onClick={readOnly(() => updateSetlists((c) => changeTranspose(c, current.id, s.id, 1)))} className="w-5 h-5 text-stone-500 hover:text-stone-900 font-bold" aria-label={tx('Subir tono en este setlist')}>+</button>
                    </div>
                    <button type="button" onClick={readOnly(() => updateSetlists((c) => removeSong(c, current.id, s.id)))} className="text-stone-400 hover:text-rose-600 px-1" aria-label={tx('Quitar del setlist')}><i className="fa-solid fa-trash-can text-[11px]" aria-hidden="true"></i></button>
                  </div>
                );
              })}
        </div>
      )}
      <ShareModal payload={share} onClose={() => setShare(null)} />
    </div>
  );
}
