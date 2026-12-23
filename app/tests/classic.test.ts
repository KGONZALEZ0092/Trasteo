// Sustitución de la app: qué direcciones de la raíz atiende Trasteo clásico (/Trasteo/clasica/).
import { describe, expect, it } from 'vitest';
import { NATIVE_VIEWS, aliasLegacyVista, classicAppUrl, classicForwardUrl } from '../src/ui/nav/legacy';

const C = 'https://x.io/Trasteo/clasica/';
describe('classicForwardUrl', () => {
  it('las pantallas de la v3 se quedan en la v3', () => {
    for (const v of NATIVE_VIEWS) expect(classicForwardUrl(`?vista=${v}`, '', C), v).toBeNull();
    expect(classicForwardUrl('', '', C)).toBeNull();
    expect(classicForwardUrl('?modo-pruebas=1', '', C)).toBeNull();
    expect(classicForwardUrl('', '#access_token=abc&type=signup', C)).toBeNull(); // inicio de sesión: la v3
  });
  it('ya no queda nada que mande a la clásica salvo una ?vista= desconocida', () => {
    for (const v of ['cuenta', 'peticiones', 'ajustes', 'setlists']) expect(classicForwardUrl(`?vista=${v}`, '', C), v).toBeNull();
    expect(classicForwardUrl('?vista=loquesea&a=1', '', C)).toBe(`${C}?vista=loquesea&a=1`);
    expect(classicForwardUrl('?trasteo_share=abc', '', C)).toBeNull();
    expect(classicForwardUrl('?cancion=paseo', '', C)).toBeNull();
    expect(classicForwardUrl('?pro=success', '', C)).toBeNull();
    expect(classicForwardUrl('?source=play', '', C)).toBeNull();
    expect(classicForwardUrl('', '#access_token=a&type=recovery', C)).toBeNull();
  });
  it('las direcciones antiguas se traducen a su pantalla de la v3', () => {
    expect(aliasLegacyVista('salto')).toEqual({ vista: 'mastil' });
    expect(aliasLegacyVista('ritmo-salto-rumba')).toEqual({ vista: 'mastil', ritmo: 'rumba' });
    expect(aliasLegacyVista('reto-mastil-x1')).toEqual({ vista: 'mastil' });
    expect(aliasLegacyVista('reto-eco')).toEqual({ vista: 'eco' });
    expect(aliasLegacyVista('reto-dosdedos-a')).toEqual({ vista: 'dosmanos' });
    expect(aliasLegacyVista('camino-3')).toEqual({ vista: 'aprende-path' });
    expect(aliasLegacyVista('afinador')).toBeNull();
  });
  it('dirección de la clásica: la de compilación o, en la vista previa, la raíz', () => {
    expect(classicAppUrl('/Trasteo/clasica/', 'https://x.io')).toBe(C);
  });
});
