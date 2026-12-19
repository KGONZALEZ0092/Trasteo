import { usePrefs } from '../state/prefs';

// Mismo aviso flotante que #toast-msg de la app actual.
export function Toast() {
  const { toastMessage } = usePrefs();
  if (!toastMessage) return null;
  return (
    <div role="status" aria-live="polite" className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-zinc-900 text-white text-xs font-semibold px-4 py-2 rounded-full shadow-lg border border-zinc-700">
      {toastMessage}
    </div>
  );
}
