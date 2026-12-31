import { useEffect, useState } from 'react';
import { SignInLink } from '../account/SignInLink';
import { SONG_POINTS, snoozeSongInvite, songInviteDue } from '../../features/progress/songInvite';
import { usePrefs } from '../../state/prefs';
import { Modal } from '../Modal';

/** Aviso para subir canciones. `ready`: se ha abierto una canción y se ha vuelto a la lista, sin otra ventana abierta. */
export function SongInvite({ ready, signedIn, onUpload }: { ready: boolean; signedIn: boolean; onUpload(): void }) {
  const { tr } = usePrefs();
  const { tx } = tr;
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!ready || !songInviteDue()) return;
    const t = setTimeout(() => { snoozeSongInvite(7); setOpen(true); }, 1200);
    return () => clearTimeout(t);
  }, [ready]);
  const close = () => setOpen(false);
  return (
    <Modal open={open} onClose={close} labelledBy="song-invite-title" panelClassName="bg-[#FFFDF9] text-stone-900 border border-[#E6DEC8] rounded-2xl w-full max-w-sm p-5 text-center shadow-2xl">
      <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500 text-zinc-950 flex items-center justify-center text-2xl"><i className="fa-solid fa-guitar" aria-hidden="true"></i></div>
      <h3 id="song-invite-title" className="mt-3 text-lg font-extrabold">{tx('El cancionero está creciendo')}</h3>
      <p className="mt-1.5 text-sm text-stone-600 leading-snug">{tx(`Todavía faltan muchas canciones. ¿Nos ayudas? Sube una y gana ${SONG_POINTS} puntos.`)}</p>
      {!signedIn && <p className="mt-1.5 text-xs text-stone-500"><SignInLink label={tx('Inicia sesión')} />{tx(' antes de subirla para sumar los puntos.')}</p>}
      <button type="button" id="song-invite-upload" onClick={() => { snoozeSongInvite(30); close(); onUpload(); }} className="mt-4 w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-zinc-950 text-sm font-extrabold">{tx('Subir canción')}</button>
      <button type="button" id="song-invite-later" onClick={close} className="mt-1.5 w-full py-2 rounded-xl text-stone-600 text-sm font-bold">{tx('Ahora no')}</button>
    </Modal>
  );
}
