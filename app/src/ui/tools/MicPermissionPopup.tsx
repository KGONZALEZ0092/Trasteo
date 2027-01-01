// Ventana «¿Activamos el micrófono?» (showMicPermissionPopup de la app actual).
import { useEffect, useRef } from 'react';
import { setMicLater } from '../../features/tuner/mic';
import { usePrefs } from '../../state/prefs';

const FEATURE_TEXT: Record<string, string> = {
  tuner: 'El afinador te escucha para decirte en tiempo real si cada cuerda está alta, baja o afinada.',
  game: 'Destreza te escucha tocar para comprobar el acorde o la nota y si vas a tiempo.',
};

export function MicPermissionPopup({ feature, onAllow, onClose }: { feature: string; onAllow(): void; onClose(): void }) {
  const { tr } = usePrefs();
  const { tx } = tr;
  const allow = useRef<HTMLButtonElement>(null);
  useEffect(() => { const id = setTimeout(() => allow.current?.focus({ preventScroll: true }), 50); return () => clearTimeout(id); }, []);
  const later = () => { setMicLater(); onClose(); };
  return (
    <div id="mic-permission-modal" className="fixed inset-0 flex items-end sm:items-center justify-center bg-black/50 p-3" style={{ zIndex: 200 }}
      onClick={(e) => { if (e.target === e.currentTarget) later(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="mic-perm-title" className="w-full max-w-sm rounded-3xl bg-zinc-900 border border-zinc-700 text-white p-5 shadow-2xl" style={{ marginBottom: 'var(--sab)' }}>
        <div className="flex items-center gap-3">
          <span className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0" style={{ background: 'rgb(var(--ac-400))', color: '#09090b' }}><i className="fa-solid fa-microphone text-lg" aria-hidden="true"></i></span>
          <h3 id="mic-perm-title" className="text-base font-extrabold">{tx('¿Activamos el micrófono?')}</h3>
        </div>
        <p className="mt-3 text-sm text-zinc-300">{tx(FEATURE_TEXT[feature] ?? 'Esta función necesita escucharte con el micrófono.')}</p>
        <p className="mt-2 text-xs text-zinc-400"><i className="fa-solid fa-lock mr-1" aria-hidden="true"></i>{tx('El sonido se analiza en tu dispositivo: no se graba ni se envía.')}</p>
        <p className="mt-1 text-xs text-zinc-400">{tx('Si lo permites, se activará solo cada vez que entres. Puedes apagarlo cuando quieras con el botón Mic.')}</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" id="mic-perm-later" onClick={later} className="py-2.5 rounded-xl bg-zinc-800 border border-zinc-700 text-sm font-bold text-zinc-200">{tx('Ahora no')}</button>
          <button type="button" id="mic-perm-allow" ref={allow} onClick={() => { onClose(); onAllow(); }} className="py-2.5 rounded-xl text-sm font-extrabold" style={{ background: 'rgb(var(--ac-400))', color: '#09090b' }}>
            <i className="fa-solid fa-microphone mr-1" aria-hidden="true"></i>{tx('Permitir')}
          </button>
        </div>
      </div>
    </div>
  );
}
