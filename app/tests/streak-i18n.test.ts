import { describe, expect, it } from 'vitest';
import { streakMessage } from '../src/features/progress/daily';
import { loadLanguage } from '../src/i18n/languages';

describe('aviso de racha traducido', () => {
  it('ja, fr y en sin español', async () => {
    for (const l of ['ja', 'fr', 'en'] as const) {
      const tr = await loadLanguage(l);
      for (const r of [{ earned: 5, streak: 1 }, { earned: 15, streak: 7 }, { earned: 5, streak: 3 }]) {
        const s = tr.tx(streakMessage(r));
        expect(s, s).not.toMatch(/Racha|puntos|bonus semana|día/);
      }
    }
  });
});
