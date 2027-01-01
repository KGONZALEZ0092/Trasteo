import { usePrefs } from '../state/prefs';

// Avisos flotantes: el normal (#toast-msg) y el que lleva botón «Deshacer» (showUndoToast) de la app actual.
export function Toast() {
  const { toastMessage, toastAction, toast } = usePrefs();
  if (!toastMessage) return null;
  if (toastAction) {
    return (
      <div role="status" aria-live="polite" className="fixed left-1/2 -translate-x-1/2 z-[70] flex items-center gap-3 bg-zinc-900 text-white rounded-2xl shadow-2xl border border-zinc-700 pl-4 pr-2 py-2 text-sm max-w-[calc(100%-2rem)]" id="toast-undo" style={{ bottom: 'calc(20px + env(safe-area-inset-bottom))' }}>
        <span className="min-w-0 truncate">{toastMessage}</span>
        <button type="button" onClick={() => { toastAction.run(); toast(''); }} className="shrink-0 px-3 py-1.5 rounded-xl bg-amber-500 text-zinc-950 font-extrabold text-xs">{toastAction.label}</button>
      </div>
    );
  }
  return (
    <div id="toast-msg" role="status" aria-live="polite" className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-zinc-900 text-white text-xs font-semibold px-4 py-2 rounded-full shadow-lg border border-zinc-700">
      {toastMessage}
    </div>
  );
}
