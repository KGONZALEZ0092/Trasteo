// Permiso de micrófono, como en la app actual: se pide una vez con una explicación y, si se concede, el micro
// se enciende solo al entrar en el afinador (trasteo_mic_ok_v1). «Ahora no» no vuelve a preguntar en la sesión.
import { LEGACY_KEYS, type LocalStore } from '../../data/localStore';

const LATER_KEY = 'trasteo_mic_later';

export const micRemember = (store: LocalStore, ok: boolean): void => { store.writeText(LEGACY_KEYS.MIC_OK, ok ? '1' : null); };
export const micRemembered = (store: LocalStore): boolean => store.readText(LEGACY_KEYS.MIC_OK) === '1';

export async function micPermissionState(): Promise<PermissionState | null> {
  try {
    const st = await navigator.permissions?.query({ name: 'microphone' as PermissionName });
    return st ? st.state : null;
  } catch {
    return null;
  }
}

export function micLaterThisSession(): boolean { try { return !!sessionStorage.getItem(LATER_KEY); } catch { return false; } }
export function setMicLater(): void { try { sessionStorage.setItem(LATER_KEY, '1'); } catch { /* sin almacenamiento */ } }

export const micAvailable = (): boolean => !!navigator.mediaDevices?.getUserMedia;

/** micAutoStart: 'start' si se puede encender ya, 'ask' si hay que enseñar la explicación, 'skip' si no. */
export async function micAutoDecision(store: LocalStore): Promise<'start' | 'ask' | 'skip'> {
  if (!micAvailable()) return 'skip';
  const state = await micPermissionState();
  if (state === 'denied') { micRemember(store, false); return 'skip'; }
  if (micRemembered(store) || state === 'granted') return 'start';
  if (micLaterThisSession()) return 'skip';
  return 'ask';
}
