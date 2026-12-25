// Panel de administración (solo cuentas de public.app_admins): denuncias pendientes y canciones ocultas.
import { useEffect, useState } from 'react';
import { listHiddenSongs, listReports, resolveReport, searchSongs, setSongHidden, type AdminReport, type AdminSong, deleteSong, restoreSong, listTrash, type TrashedSong } from '../../data/admin';
import { usePrefs } from '../../state/prefs';
import { Modal } from '../Modal';
import { UsersTab } from './UsersTab';
import { StatsTab } from './StatsTab';
import { useLibrary } from '../../state/library';

type Tab = 'reports' | 'songs' | 'users' | 'stats';
const BTN = 'px-2 py-1 rounded-lg text-[11px] font-bold disabled:opacity-50';

export function AdminModal({ onClose }: { onClose(): void }) {
  const { tr, toast } = usePrefs();
  const { tx } = tr;
  const { songs: library } = useLibrary();
  const [tab, setTab] = useState<Tab>('reports');
  const [showDone, setShowDone] = useState(false);
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [songs, setSongs] = useState<Record<string, AdminSong>>({});
  const [hidden, setHidden] = useState<AdminSong[]>([]);
  const [trash, setTrash] = useState<TrashedSong[]>([]);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<AdminSong[]>([]);
  const [searched, setSearched] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = async () => {
    setErr(null);
    const r = await listReports();
    if ('error' in r) setErr(r.error); else { setReports(r.reports); setSongs(r.songs); }
    const h = await listHiddenSongs();
    if (Array.isArray(h)) setHidden(h); else setErr(h.error);
    const tr = await listTrash();
    if (Array.isArray(tr)) setTrash(tr); // sin la migración de la papelera, simplemente no se muestra
  };
  useEffect(() => { void load(); }, []);

  const act = async (key: string, fn: () => Promise<string | null>, ok: string) => {
    setBusy(key); const e = await fn(); setBusy(null);
    if (e) { toast(`${tx('No se pudo completar')}: ${e}`); return; }
    toast(tx(ok)); void load(); if (q) void runSearch();
  };
  const hideFromReport = (r: AdminReport) => act('r' + r.id, async () => (r.song_id ? (await setSongHidden(r.song_id, true, `denuncia ${r.id}`)) : null) ?? resolveReport(r.id, 'ocultada'), 'Canción ocultada y denuncia cerrada');
  const dismiss = (r: AdminReport) => act('r' + r.id, () => resolveReport(r.id, 'descartada'), 'Denuncia descartada');
  const toggleSong = (s: AdminSong) => act('s' + s.id, () => setSongHidden(s.id, !s.hidden), s.hidden ? 'Canción visible de nuevo' : 'Canción ocultada');
  const removeSong = (s: AdminSong) => { if (!window.confirm(`${tx('¿Eliminar esta canción del listado público?')}\n${s.title} · ${s.artist}\n${tx('Quedará en la papelera y podrás restaurarla.')}`)) return; void act('d' + s.id, () => deleteSong(s.id), 'Canción eliminada (en la papelera)'); };
  const restore = (t: TrashedSong) => act('t' + t.id, () => restoreSong(t.id), 'Canción restaurada');
  const runSearch = async () => { const r = await searchSongs(q); if (Array.isArray(r)) { setFound(r); setSearched(q.trim()); } else setErr(r.error); };

  const pending = reports.filter((r) => !r.resolved_at);
  const list = showDone ? reports : pending;
  const fmt = (d?: string | null) => (d ? new Date(d).toLocaleString() : '');
  const songRow = (s: AdminSong) => (
    <div key={s.id} className="flex items-center justify-between gap-2 bg-white border border-[#E6DEC8] rounded-xl px-2.5 py-1.5">
      <div className="min-w-0"><div className="text-xs font-bold text-stone-900 truncate">{s.title}</div><div className="text-[11px] text-stone-500 truncate">{s.artist} · #{s.id}</div></div>
      <div className="flex gap-1 shrink-0">
      <button type="button" disabled={busy === 's' + s.id} onClick={() => void toggleSong(s)} className={`${BTN} ${s.hidden ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'}`}>{tx(s.hidden ? 'Mostrar' : 'Ocultar')}</button>
      <button type="button" disabled={busy === 'd' + s.id} onClick={() => removeSong(s)} className={`${BTN} bg-stone-800 text-white`} title={tx('Eliminar')} aria-label={tx('Eliminar')}><i className="fa-solid fa-trash-can" aria-hidden="true"></i></button>
      </div>
    </div>
  );

  return (
    <Modal open onClose={onClose} labelledBy="admin-title" panelClassName="bg-[#FFFDF9] border border-[#E6DEC8] rounded-2xl w-full max-w-2xl h-[86vh] p-4 flex flex-col gap-3 shadow-xl">
      <div id="admin-modal" className="contents">
        <div className="flex items-center justify-between gap-2">
          <h3 id="admin-title" className="text-sm font-extrabold text-stone-900"><i className="fa-solid fa-shield-halved mr-1.5 text-amber-700" aria-hidden="true"></i>{tx('Panel de administración')}</h3>
          <button type="button" onClick={onClose} aria-label={tx('Cerrar')} className="w-7 h-7 rounded-lg bg-stone-100 text-stone-600 text-xs"><i className="fa-solid fa-xmark" aria-hidden="true"></i></button>
        </div>
        <div className="grid grid-cols-4 gap-1 bg-stone-100 rounded-xl p-1 text-[11px] sm:text-xs font-bold">
          <button type="button" id="admin-tab-reports" onClick={() => setTab('reports')} className={`py-1.5 rounded-lg ${tab === 'reports' ? 'bg-white shadow text-stone-900' : 'text-stone-500'}`}>{tx('Denuncias')} {pending.length > 0 && <span className="ml-1 px-1.5 rounded-full bg-rose-600 text-white text-[10px]">{pending.length}</span>}</button>
          <button type="button" id="admin-tab-songs" onClick={() => setTab('songs')} className={`py-1.5 rounded-lg ${tab === 'songs' ? 'bg-white shadow text-stone-900' : 'text-stone-500'}`}>{tx('Canciones')}</button>
          <button type="button" id="admin-tab-users" onClick={() => setTab('users')} className={`py-1.5 rounded-lg ${tab === 'users' ? 'bg-white shadow text-stone-900' : 'text-stone-500'}`}>{tx('Usuarios')}</button>
          <button type="button" id="admin-tab-stats" onClick={() => setTab('stats')} className={`py-1.5 rounded-lg ${tab === 'stats' ? 'bg-white shadow text-stone-900' : 'text-stone-500'}`}>{tx('Estadísticas')}</button>
        </div>
        {err && <div className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2 py-1.5">{tx('Error')}: {err}</div>}
        <div className="flex-1 min-h-0 overflow-y-auto space-y-2">
          {tab === 'stats' ? <StatsTab tx={tx} songs={library} /> : tab === 'users' ? <UsersTab tx={tx} /> : tab === 'reports' ? (<>
            <label className="flex items-center gap-1.5 text-[11px] text-stone-600"><input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} />{tx('Ver también las cerradas')}</label>
            {!list.length && <p className="text-xs text-stone-500">{tx('No hay denuncias pendientes.')}</p>}
            {list.map((r) => { const s = r.song_id ? songs[r.song_id] : undefined; return (
              <div key={r.id} className="bg-white border border-[#E6DEC8] rounded-xl p-2.5 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-stone-900 truncate">{s ? `${s.title} · ${s.artist}` : `${tx('Canción')} #${r.song_id ?? '?'}`}{s?.hidden && <span className="ml-1.5 px-1.5 rounded bg-stone-200 text-stone-700 text-[10px]">{tx('oculta')}</span>}</div>
                    <div className="text-[11px] text-stone-500">{fmt(r.created_at)}{r.resolved_at ? ` · ${tx(r.resolution === 'ocultada' ? 'Cerrada: ocultada' : 'Cerrada: descartada')}` : ''}</div>
                  </div>
                </div>
                <div className="text-[11px] text-stone-800"><b>{tx('Motivo')}:</b> {r.reason || '—'}</div>
                {r.details && <div className="text-[11px] text-stone-700 whitespace-pre-wrap">{r.details}</div>}
                {r.contact && <div className="text-[11px] text-stone-600"><b>{tx('Contacto')}:</b> {r.contact}</div>}
                {!r.resolved_at && <div className="flex gap-1.5 pt-1">
                  <button type="button" disabled={busy === 'r' + r.id} onClick={() => void hideFromReport(r)} className={`${BTN} bg-rose-600 text-white`}><i className="fa-solid fa-eye-slash mr-1" aria-hidden="true"></i>{tx('Ocultar canción')}</button>
                  <button type="button" disabled={busy === 'r' + r.id} onClick={() => void dismiss(r)} className={`${BTN} bg-stone-200 text-stone-800`}>{tx('Descartar')}</button>
                </div>}
              </div>
            ); })}
          </>) : (<>
            <form className="flex gap-1.5" onSubmit={(e) => { e.preventDefault(); void runSearch(); }}>
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tx('Buscar canción o artista...')} className="flex-1 bg-white border border-[#DED5C1] rounded-xl px-3 py-1.5 text-xs" />
              <button type="submit" className={`${BTN} bg-stone-900 text-white`}>{tx('Buscar')}</button>
            </form>
            {found.map(songRow)}
            {searched && !found.length && <p className="text-xs text-stone-500">{tx('No se ha encontrado ninguna canción con')} «{searched}».</p>}
            <div className="text-[11px] font-extrabold uppercase tracking-wide text-stone-500 pt-2">{tx('Canciones ocultas')} ({hidden.length})</div>
            {!hidden.length && <p className="text-xs text-stone-500">{tx('No hay canciones ocultas.')}</p>}
            {hidden.map(songRow)}
            <div className="text-[11px] font-extrabold uppercase tracking-wide text-stone-500 pt-2"><i className="fa-solid fa-trash-can mr-1" aria-hidden="true"></i>{tx('Papelera')} ({trash.length})</div>
            {!trash.length && <p className="text-xs text-stone-500">{tx('La papelera está vacía.')}</p>}
            {trash.map((t) => (
              <div key={'t' + t.id} className="flex items-center justify-between gap-2 bg-white border border-[#E6DEC8] rounded-xl px-2.5 py-1.5">
                <div className="min-w-0"><div className="text-xs font-bold text-stone-900 truncate">{t.title}</div><div className="text-[11px] text-stone-500 truncate">{t.artist} · {fmt(t.deletedAt)}</div></div>
                <button type="button" disabled={busy === 't' + t.id} onClick={() => void restore(t)} className={`${BTN} bg-emerald-600 text-white`}>{tx('Restaurar')}</button>
              </div>
            ))}
          </>)}
        </div>
      </div>
    </Modal>
  );
}
