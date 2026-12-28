import { beforeEach, describe, expect, it, vi } from 'vitest';
import { snoozeSongInvite, songInviteDue } from '../src/features/progress/songInvite';
import { ACHIEVEMENTS, claimFounderBadges } from '../src/features/learn/learn';

describe('aviso para subir canciones', () => {
  beforeEach(() => {
    const m = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } });
  });
  it('sale la primera vez y descansa los días indicados', () => {
    expect(songInviteDue(1000)).toBe(true);
    snoozeSongInvite(7, 1000);
    expect(songInviteDue(1000 + 6.9 * 86400000)).toBe(false);
    expect(songInviteDue(1000 + 7 * 86400000)).toBe(true);
  });
});

describe('insignia de los 20 primeros', () => {
  const orig = ACHIEVEMENTS.find((a) => a.id === 'founder10')!;
  it('el 20 la tiene y el 21 no', () => {
    expect(orig.test({ founder: 20 } as never)).toBe(true);
    expect(orig.test({ founder: 21 } as never)).toBe(false);
    expect(orig.test({ founder: 0 } as never)).toBe(false);
  });
  it('se concede una sola vez y conserva los demás logros', () => {
    let s: Record<string, unknown> = { achievements: ['song1'], minutes: 5 };
    const store = { readScores: () => s, writeScores: (x: Record<string, unknown>) => { s = x; } } as never;
    expect(claimFounderBadges(store, 15)).toEqual(['founder', 'founder100', 'founder10']);
    expect(claimFounderBadges(store, 15)).toEqual([]);
    expect(s).toMatchObject({ founderNumber: 15, minutes: 5, achievements: ['song1', 'founder', 'founder100', 'founder10'] });
  });
});
