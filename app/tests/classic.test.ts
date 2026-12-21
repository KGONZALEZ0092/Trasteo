// Sustitución de la app: qué direcciones de la raíz atiende Trasteo clásico (/Trasteo/clasica/).
import { describe, expect, it } from 'vitest';
import { NATIVE_VIEWS, classicAppUrl, classicForwardUrl } from '../src/ui/nav/legacy';

const C = 'https://x.io/Trasteo/clasica/';
describe('classicForwardUrl', () => {
  it('las pantallas de la v3 se quedan en la v3', () => {
    for (const v of NATIVE_VIEWS) expect(classicForwardUrl(`?vista=${v}`, '', C), v).toBeNull();
    expect(classicForwardUrl('', '', C)).toBeNull();
    expect(classicForwardUrl('?modo-pruebas=1', '', C)).toBeNull();
    expect(classicForwardUrl('', '#access_token=abc&type=signup', C)).toBeNull(); // inicio de sesión: la v3
  });
  it('lo demás va a la clásica con todos sus parámetros', () => {
    for (const v of ['salto', 'mastil', 'perfil', 'cuenta', 'peticiones', 'componer', 'ajustes', 'setlists', 'camino-3', 'ritmo-salto-rumba', 'reto-mastil-x1', 'ranking-semana', 'aprende-loquesea'])
      expect(classicForwardUrl(`?vista=${v}&a=1`, '', C), v).toBe(`${C}?vista=${v}&a=1`);
    expect(classicForwardUrl('?trasteo_share=abc', '', C)).toBe(`${C}?trasteo_share=abc`);
    expect(classicForwardUrl('?cancion=paseo', '', C)).toBe(`${C}?cancion=paseo`);
    expect(classicForwardUrl('?pro=success', '', C)).toBe(`${C}?pro=success`);
    expect(classicForwardUrl('?source=play', '', C)).toBe(`${C}?source=play`);
    expect(classicForwardUrl('', '#access_token=a&type=recovery', C)).toBe(`${C}#access_token=a&type=recovery`);
  });
  it('dirección de la clásica: la de compilación o, en la vista previa, la raíz', () => {
    expect(classicAppUrl('/Trasteo/clasica/', 'https://x.io')).toBe(C);
  });
});
