// Trasteo clásico está retirado: sus direcciones antiguas (?vista=…) se traducen a su pantalla de la v3.
import { describe, expect, it } from 'vitest';
import { aliasLegacyVista } from '../src/ui/nav/legacy';

describe('direcciones de la clásica', () => {
  it('se traducen a su pantalla de la v3', () => {
    expect(aliasLegacyVista('salto')).toEqual({ vista: 'mastil' });
    expect(aliasLegacyVista('ritmo-salto-rumba')).toEqual({ vista: 'mastil', ritmo: 'rumba' });
    expect(aliasLegacyVista('reto-mastil-x1')).toEqual({ vista: 'mastil' });
    expect(aliasLegacyVista('reto-eco')).toEqual({ vista: 'eco' });
    expect(aliasLegacyVista('reto-dosdedos-a')).toEqual({ vista: 'dosmanos' });
    expect(aliasLegacyVista('camino-3')).toEqual({ vista: 'aprende-path' });
    expect(aliasLegacyVista('afinador')).toBeNull();
    expect(aliasLegacyVista(null)).toBeNull();
  });
});
