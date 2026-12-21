import { describe, expect, it } from 'vitest';
import { initTestDevice, readTestPro, writeTestPro, TEST_DEVICE_KEY, TEST_PRO_KEY } from '../src/features/pro/testPro';

function mem(): Storage {
  const m = new Map<string, string>();
  return { get length() { return m.size; }, clear: () => m.clear(), getItem: (k) => m.get(k) ?? null, key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => { m.delete(k); }, setItem: (k, v) => { m.set(k, String(v)); } };
}

describe('PRO en modo pruebas', () => {
  it('sin marcar el dispositivo no hay PRO aunque la clave esté a 1', () => {
    const s = mem(); s.setItem(TEST_PRO_KEY, '1');
    expect(initTestDevice('', s)).toBe(false);
    expect(readTestPro(s)).toBe(false);
  });
  it('?modo-pruebas=1 marca el dispositivo y el interruptor activa y desactiva el PRO', () => {
    const s = mem();
    expect(initTestDevice('?modo-pruebas=1', s)).toBe(true);
    expect(initTestDevice('', s)).toBe(true);
    expect(readTestPro(s)).toBe(false);
    writeTestPro(true, s); expect(readTestPro(s)).toBe(true);
    writeTestPro(false, s); expect(readTestPro(s)).toBe(false);
  });
  it('?modo-pruebas=0 desmarca el dispositivo y apaga el PRO de pruebas', () => {
    const s = mem(); s.setItem(TEST_DEVICE_KEY, '1'); s.setItem(TEST_PRO_KEY, '1');
    expect(initTestDevice('?x=1&modo-pruebas=0', s)).toBe(false);
    expect(s.getItem(TEST_PRO_KEY)).toBeNull();
    expect(readTestPro(s)).toBe(false);
  });
});
