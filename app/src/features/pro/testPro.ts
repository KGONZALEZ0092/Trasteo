// PRO en modo pruebas: el mismo mecanismo que la app actual (index.html, «PRO EN MODO PRUEBAS»).
// Solo en los dispositivos marcados como de pruebas (abriendo la app con ?modo-pruebas=1) aparece en Ajustes
// un interruptor que activa el PRO en ese dispositivo sin pagar. Se desmarca con ?modo-pruebas=0.
// Las dos apps comparten las claves, así que activarlo en una lo activa también en la otra.
// No da acceso a nada del servidor: el PRO de la v3 solo desbloquea funciones dentro de la app.
export const TEST_DEVICE_KEY = 'trasteo_test_device_v1';
export const TEST_PRO_KEY = 'trasteo_test_pro_v1';

/** Lee ?modo-pruebas de la dirección (1 marca, 0 desmarca) y devuelve si este dispositivo es de pruebas. */
export function initTestDevice(search: string, storage: Storage | null = safeStorage()): boolean {
  if (!storage) return false;
  try {
    const q = new URLSearchParams(search).get('modo-pruebas');
    if (q === '1') storage.setItem(TEST_DEVICE_KEY, '1');
    if (q === '0') { storage.removeItem(TEST_DEVICE_KEY); storage.removeItem(TEST_PRO_KEY); }
    return storage.getItem(TEST_DEVICE_KEY) === '1';
  } catch { return false; }
}

export function readTestPro(storage: Storage | null = safeStorage()): boolean {
  try { return !!storage && storage.getItem(TEST_DEVICE_KEY) === '1' && storage.getItem(TEST_PRO_KEY) === '1'; } catch { return false; }
}

export function writeTestPro(on: boolean, storage: Storage | null = safeStorage()): void {
  try { storage?.setItem(TEST_PRO_KEY, on ? '1' : '0'); } catch { /* sin almacenamiento */ }
}

function safeStorage(): Storage | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}
