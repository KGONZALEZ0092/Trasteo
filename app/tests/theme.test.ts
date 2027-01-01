import { describe, expect, it } from 'vitest';
import { clampSongFontSize, clampUiScale, FONT_FAMILY_MAP, resolveDark } from '../src/ui/theme';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

describe('aspecto (theme.ts)', () => {
  it('límites de escala iguales que applyUiScale()', () => {
    // Fórmula de index.html: Math.max(0.9, Math.min(1.4, Math.round((Number(uiScale) || 1) * 10) / 10))
    const legacy = (v: unknown) => Math.max(0.9, Math.min(1.4, Math.round((Number(v) || 1) * 10) / 10));
    for (const v of [0, 0.5, 0.85, 0.9, 1, 1.04, 1.05, 1.2, 1.4, 1.5, 3, NaN, 'x', '1.3', null]) expect(clampUiScale(v)).toBe(legacy(v));
  });
  it('tamaño de letra de canciones entre 12 y 28 px', () => {
    expect([10, 12, 15, 28, 30].map(clampSongFontSize)).toEqual([12, 12, 15, 28, 28]);
  });
  it('«Seguir el sistema» manda sobre el modo oscuro guardado', () => {
    expect(resolveDark({ darkMode: true, followSystemDark: false }, false)).toBe(true);
    expect(resolveDark({ darkMode: true, followSystemDark: true }, false)).toBe(false);
    expect(resolveDark({ darkMode: false, followSystemDark: true }, true)).toBe(true);
  });
  it('las cuatro fuentes de siempre, iguales que en FONT_FAMILY_MAP de index.html', () => {
    const src = readFileSync(fileURLToPath(new URL('../../index.html', import.meta.url)), 'utf8');
    for (const [k, v] of [['sans', FONT_FAMILY_MAP.inter], ['mono', FONT_FAMILY_MAP.mono], ['serif', FONT_FAMILY_MAP.serif], ['system', FONT_FAMILY_MAP.system]] as const) expect(src).toContain(`${k}: "${v}"`);
  });

  it('cada letra nueva tiene sus archivos y su licencia', () => {
    const css = readFileSync(fileURLToPath(new URL('../src/ui/styles/fonts.css', import.meta.url)), 'utf8');
    for (const [k, v] of Object.entries(FONT_FAMILY_MAP)) {
      if (['inter', 'mono', 'serif', 'system'].includes(k)) continue;
      const name = v.split("'")[1]!;
      expect(css.split(`font-family: '${name}'`).length - 1, name).toBe(2);
      expect(readFileSync(fileURLToPath(new URL(`../public/fonts/LICENSE-${name.replace(/ /g, '')}-OFL.txt`, import.meta.url)), 'utf8')).toContain('SIL Open Font License');
    }
  });});
