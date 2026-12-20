// Estado de preferencias compartido por toda la app. Lee y escribe trasteo_prefs_v1, la misma clave que la
// app actual, así que un cambio en una versión se ve en la otra.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { LocalStore, type Prefs } from '../data/localStore';
import { loadLanguage, spanish } from '../i18n/languages';
import type { Translator } from '../i18n/translate';
import { applyAppearance, resolveDark, systemPrefersDark } from '../ui/theme';

export interface ToastAction { label: string; run(): void }

interface PrefsApi {
  /** Almacenamiento local compartido con la app actual. */
  store: LocalStore;
  prefs: Prefs;
  /** Modo oscuro efectivo (tiene en cuenta «Seguir el sistema»). */
  dark: boolean;
  tr: Translator;
  update(patch: Partial<Prefs>): void;
  /** Aviso flotante; con `action` muestra un botón (p. ej. «Deshacer») y dura 6 s, como showUndoToast. */
  toast(message: string, action?: ToastAction): void;
  toastMessage: string | null;
  toastAction: ToastAction | null;
  /** Aviso cuando el navegador no deja guardar (modo privado o almacenamiento lleno). */
  saveFailed: boolean;
}

const Ctx = createContext<PrefsApi | null>(null);

function safeLocalStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function PrefsProvider({ children, store }: { children: ReactNode; store?: LocalStore }) {
  const local = useMemo(() => {
    if (store) return store;
    const ls = safeLocalStorage();
    const memory = new Map<string, string>();
    return new LocalStore(ls ?? { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => void memory.set(k, v), removeItem: (k) => void memory.delete(k) });
  }, [store]);
  const [prefs, setPrefs] = useState<Prefs>(() => local.readPrefs());
  const [systemDark, setSystemDark] = useState<boolean>(systemPrefersDark);
  const [tr, setTr] = useState<Translator>(spanish);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastAction, setToastAction] = useState<ToastAction | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const dark = resolveDark(prefs, systemDark);

  useEffect(() => applyAppearance(prefs, dark), [prefs, dark]);

  // Seguir el sistema: escucha los cambios del dispositivo (igual que la app actual).
  useEffect(() => {
    let mq: MediaQueryList | undefined;
    try {
      mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    } catch {
      return;
    }
    if (!mq) return;
    const onChange = () => setSystemDark(mq!.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq!.removeEventListener?.('change', onChange);
  }, []);

  // Carga bajo demanda del idioma elegido.
  useEffect(() => {
    let cancelled = false;
    loadLanguage(prefs.uiLanguage).then(
      (t) => { if (!cancelled) setTr(t); },
      () => { if (!cancelled) setTr(spanish); },
    );
    return () => { cancelled = true; };
  }, [prefs.uiLanguage]);

  // Si otra pestaña (por ejemplo, la app actual) cambia las preferencias, se aplican aquí también.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => { if (e.key === 'trasteo_prefs_v1') setPrefs(local.readPrefs()); };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [local]);

  const update = useCallback((patch: Partial<Prefs>) => {
    setPrefs((cur) => ({ ...cur, ...patch }));
    setSaveFailed(!local.updatePrefs(patch));
  }, [local]);

  const toast = useCallback((message: string, action?: ToastAction) => {
    setToastMessage(message);
    setToastAction(action ?? null);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => { setToastMessage(null); setToastAction(null); }, action ? 6000 : 2200);
  }, []);

  const api = useMemo(() => ({ store: local, prefs, dark, tr, update, toast, toastMessage, toastAction, saveFailed }), [local, prefs, dark, tr, update, toast, toastMessage, toastAction, saveFailed]);
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function usePrefs(): PrefsApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('usePrefs fuera de PrefsProvider');
  return v;
}
