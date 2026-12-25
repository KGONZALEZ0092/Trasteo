// «Peticiones de canciones» (requests-modal de la app actual): pedir una canción, votar las pedidas y
// «La subo yo», que abre el editor con el título y el artista (la petición se marca sola al publicarla).
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { createRequest, fetchRequests, reqKey, setRequestVote, type SongRequest } from '../../data/requests';
import { getSupabase } from '../../data/supabase';
import { useOptionalAuth } from '../../state/auth';
import { useLibrary } from '../../state/library';
import { usePrefs } from '../../state/prefs';

type Tab = 'open' | 'done';
type ListState = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready' };

export function RequestsModal({ open, prefillTitle = '', onClose, onOpenSong, onOpenAccount, onFulfil }: {
  open: boolean; prefillTitle?: string; onClose(): void; onOpenSong(id: string | number): void; onOpenAccount(): void;
  onFulfil(req: SongRequest): void;
}) {
  const { tr, toast } = usePrefs();
  const { tx } = tr;
  const user = useOptionalAuth()?.user ?? null;
  const { songs } = useLibrary();
  const [tab, setTab] = useState<Tab>('open');
  const [rows, setRows] = useState<SongRequest[]>([]);
  const [myVotes, setMyVotes] = useState<Set<string>>(new Set());
  const [state, setState] = useState<ListState>({ kind: 'loading' });
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  useEffect(() => { if (open && prefillTitle) { setTitle(prefillTitle); setArtist(''); } }, [open, prefillTitle]);

  const load = useCallback(async () => {
    setState((s) => (rows.length ? s : { kind: 'loading' }));
    const r = await fetchRequests(getSupabase(), user?.id ?? null);
    if (!r.ok) { setRows([]); setState({ kind: 'error' }); return; }
    setRows(r.value.rows); setMyVotes(r.value.myVotes); setState({ kind: 'ready' });
  }, [user, rows.length]);

  useEffect(() => { if (open) void load(); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const findCatalogSong = (t: string, a: string) => songs.find((s) => reqKey(s.title, s.artist) === reqKey(t, a)) ?? null;
  const goToSong = (id: string | number) => { onClose(); onOpenSong(id); };
  const needLogin = (msg: string) => { toast(tx(msg)); onClose(); onOpenAccount(); };

  const vote = async (id: string, onlyAdd = false) => {
    if (!user) { needLogin('Inicia sesión para votar'); return; }
    const voted = myVotes.has(id);
    if (voted && onlyAdd) return;
    const r = await setRequestVote(getSupabase(), id, user.id, !voted);
    if (!r.ok) { toast(tx('No se pudo guardar el voto')); return; }
    setMyVotes((cur) => { const n = new Set(cur); if (voted) n.delete(id); else n.add(id); return n; });
    setRows((cur) => cur.map((x) => (x.id === id ? { ...x, votes: (Number(x.votes) || 1) + (voted ? -1 : 1) } : x)));
  };

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    const t = title.trim(); const a = artist.trim();
    if (t.length < 2 || !a) return;
    const exists = findCatalogSong(t, a);
    if (exists) { toast(tx('Esa canción ya está en Trasteo')); goToSong(exists.id); return; }
    if (!user) { needLogin('Inicia sesión para pedir canciones'); return; }
    const same = rows.find((r) => !r.fulfilled_at && reqKey(r.title, r.artist) === reqKey(t, a));
    if (same) { await vote(same.id, true); toast(tx('Ya estaba pedida: le has sumado tu voto')); return; }
    const r = await createRequest(getSupabase(), t, a, user.id, user.name || user.key || null);
    if (!r.ok) { toast(tx(/límite/.test(r.error.message) ? 'Has llegado al límite de 5 peticiones por día' : 'No se pudo enviar la petición') + (r.error.offline ? '' : ` (${r.error.code ?? ''} ${r.error.message.slice(0, 90)})`)); return; }
    setTitle(''); setArtist('');
    toast(tx('Petición enviada'));
    setTab('open');
    void load();
  };

  const fulfil = (r: SongRequest) => {
    const exists = findCatalogSong(r.title, r.artist);
    if (exists) { toast(tx('Esa canción ya está en Trasteo')); goToSong(exists.id); return; }
    onClose();
    onFulfil(r);
    toast(tx('Pega la letra con acordes y publícala: la petición se marcará sola'));
  };

  if (!open) return null;
  const shown = rows.filter((r) => (tab === 'open' ? !r.fulfilled_at : !!r.fulfilled_at));
  const tabCls = (k: Tab) => 'flex-1 py-1.5 rounded-lg text-xs font-bold transition ' + (k === tab ? 'bg-stone-900 text-white' : 'bg-[#F7F4EE] text-stone-600 border border-[#E6DEC8]');
  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="requests-title" className="bg-[#FFFDF9] rounded-t-2xl sm:rounded-2xl w-full max-w-2xl lg:max-w-4xl max-h-[92vh] flex flex-col shadow-2xl border border-[#E6DEC8]">
        <div className="flex items-center justify-between gap-2 px-4 pt-3 pb-2 border-b border-[#EFE9DC]">
          <div>
            <h3 id="requests-title" className="text-base font-extrabold text-stone-900"><i className="fa-solid fa-hand-holding-heart text-rose-500 mr-1.5" aria-hidden="true"></i>{tx('Peticiones de canciones')}</h3>
            <p className="text-[11px] text-stone-500">{tx('Pide la canción que falta o sube una pedida y gana puntos extra')}</p>
          </div>
          <button type="button" onClick={onClose} className="w-8 h-8 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs" aria-label={tx('Cerrar')}><i className="fa-solid fa-xmark" aria-hidden="true"></i></button>
        </div>
        <form onSubmit={submit} className="px-4 pt-3 grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2">
          <input id="request-title" type="text" maxLength={120} required value={title} onChange={(e) => setTitle(e.target.value)} placeholder={tx('Título de la canción')} aria-label={tx('Título de la canción')} className="w-full bg-white border border-[#DED5C1] rounded-xl px-3 py-2 text-sm" />
          <input id="request-artist" type="text" maxLength={120} required value={artist} onChange={(e) => setArtist(e.target.value)} placeholder={tx('Artista')} aria-label={tx('Artista')} className="w-full bg-white border border-[#DED5C1] rounded-xl px-3 py-2 text-sm" />
          <button type="submit" className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-extrabold"><i className="fa-solid fa-plus mr-1" aria-hidden="true"></i>{tx('Pedir')}</button>
        </form>
        <div className="flex gap-1 px-4 pt-3" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'open'} onClick={() => setTab('open')} className={tabCls('open')}>{tx('Pendientes')}</button>
          <button type="button" role="tab" aria-selected={tab === 'done'} onClick={() => setTab('done')} className={tabCls('done')}>{tx('Conseguidas')}</button>
        </div>
        <div id="requests-list" className="overflow-y-auto px-4 py-3 space-y-2">
          {state.kind === 'loading' && !rows.length ? (
            <div className="text-sm text-stone-500 text-center py-6"><i className="fa-solid fa-spinner fa-spin mr-1" aria-hidden="true"></i>{tx('Cargando…')}</div>
          ) : state.kind === 'error' ? (
            <div className="text-sm text-stone-500 text-center py-6">{tx('Las peticiones aún no están activadas en el servidor.')}</div>
          ) : !shown.length ? (
            <div className="text-sm text-stone-500 text-center py-6">{tx(tab === 'open' ? 'No hay peticiones pendientes. ¡Pide la primera!' : 'Todavía no se ha conseguido ninguna.')}</div>
          ) : (
            <>
              {shown.map((r) => {
                const voted = myVotes.has(r.id); const done = !!r.fulfilled_at;
                return (
                  <div key={r.id} className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-[#E6DEC8]">
                    <button type="button" disabled={done} onClick={() => void vote(r.id)} aria-pressed={voted} aria-label={tx('Yo también la quiero')}
                      className={`w-12 shrink-0 flex flex-col items-center py-1 rounded-lg border ${voted ? 'bg-rose-50 border-rose-300 text-rose-600' : 'bg-[#F7F4EE] border-[#E6DEC8] text-stone-600'}`}>
                      <i className="fa-solid fa-heart text-xs" aria-hidden="true"></i><span className="text-xs font-extrabold font-mono">{Number(r.votes) || 1}</span>
                    </button>
                    <span className="min-w-0 flex-1"><span className="block text-sm font-bold text-stone-900 truncate">{r.title}</span>
                      <span className="block text-[11px] text-stone-500 truncate">{r.artist}{done && r.fulfilled_by_name ? ` · ${tx('subida por')} ${r.fulfilled_by_name}` : ''}</span></span>
                    {done ? (
                      <button type="button" onClick={() => goToSong(String(r.fulfilled_song_id ?? ''))} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold shrink-0"><i className="fa-solid fa-guitar mr-1" aria-hidden="true"></i>{tx('Tocar')}</button>
                    ) : (
                      <button type="button" onClick={() => fulfil(r)} className="px-3 py-1.5 rounded-lg bg-stone-900 text-white text-[11px] font-bold shrink-0"><i className="fa-solid fa-upload mr-1" aria-hidden="true"></i>{tx('La subo yo')}</button>
                    )}
                  </div>
                );
              })}
              {tab === 'open' && <div className="text-[10px] text-stone-400 pt-1">{tx('Quien sube una canción pedida gana 30 puntos, más 5 por cada persona que la pidió.')}</div>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
