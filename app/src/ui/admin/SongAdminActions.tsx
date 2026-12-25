// Botones de administrador al pie de una canción: ocultarla del listado público o eliminarla (a la papelera).
// Solo aparecen si la cuenta con sesión es administradora (is_app_admin en el servidor, que es quien decide).
import { useEffect, useState } from 'react';
import type { Song } from '../../data/types';
import { useOptionalAuth } from '../../state/auth';
import { useLibrary } from '../../state/library';
import { usePrefs } from '../../state/prefs';
import { checkIsAdmin, deleteSong, setSongHidden, setSongReviewed } from '../../data/admin';
import { isSongUnreviewed } from '../../features/library/filterSongs';

export function SongAdminActions({ song, onRemoved }: { song: Song; onRemoved(): void }) {
  const auth = useOptionalAuth();
  const { reload } = useLibrary();
  const { tr, toast } = usePrefs();
  const tx = tr.tx;
  const [admin, setAdmin] = useState(false);
  const [busy, setBusy] = useState(false);
  const uid = auth?.user?.id;
  useEffect(() => { let on = true; setAdmin(false); if (uid) void checkIsAdmin().then((a) => { if (on) setAdmin(a); }); return () => { on = false; }; }, [uid]);
  if (!admin) return null;
  const run = async (fn: () => Promise<string | null>, ok: string, leave = true) => {
    setBusy(true); const e = await fn(); setBusy(false);
    if (e) { toast(`${tx('No se pudo completar')}: ${e}`); return; }
    toast(tx(ok)); reload(); if (leave) onRemoved();
  };
  const hide = () => { if (window.confirm(`${tx('¿Ocultar esta canción del listado público?')}\n${song.title} · ${song.artist}`)) void run(() => setSongHidden(String(song.id), true, 'desde la canción'), 'Canción ocultada'); };
  const del = () => { if (window.confirm(`${tx('¿Eliminar esta canción del listado público?')}\n${song.title} · ${song.artist}\n${tx('Quedará en la papelera y podrás restaurarla.')}`)) void run(() => deleteSong(String(song.id), 'desde la canción'), 'Canción eliminada (en la papelera)'); };
  return (
    <span id="song-admin-actions" className="flex items-center gap-2">
      <span className="text-[10px] font-extrabold uppercase text-amber-700">{tx('Admin')}</span>
      {isSongUnreviewed(song) && <button type="button" disabled={busy} onClick={() => void run(() => setSongReviewed(String(song.id), true), 'Canción marcada como revisada', false)} className="text-stone-500 hover:text-emerald-700"><i className="fa-solid fa-circle-check mr-1" aria-hidden="true"></i>{tx('Marcar revisada')}</button>}
      <button type="button" disabled={busy} onClick={hide} className="text-stone-500 hover:text-rose-600"><i className="fa-solid fa-eye-slash mr-1" aria-hidden="true"></i>{tx('Ocultar')}</button>
      <button type="button" disabled={busy} onClick={del} className="text-stone-500 hover:text-rose-700"><i className="fa-solid fa-trash-can mr-1" aria-hidden="true"></i>{tx('Eliminar')}</button>
    </span>
  );
}
