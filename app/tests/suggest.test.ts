import { describe, expect, it } from 'vitest';
import { STYLE_RULES, normalizeTag, rhythmWithSongChords, suggestForTags } from '../src/features/song/suggest';
import { RHYTHM_LIBRARY } from '../src/features/learn/rhythms';
import { RHYTHM_ARPEGGIOS } from '../src/music/arpeggioData';
import { rhythmDemo } from '../src/features/learn/rhythms';

describe('sugerencias por etiqueta', () => {
  it('todas las reglas apuntan a ritmos y arpegios que existen', () => {
    for (const [, rid, aid] of STYLE_RULES) {
      expect(RHYTHM_LIBRARY.some((r) => r.id === rid), rid).toBe(true);
      expect(RHYTHM_ARPEGGIOS.some((a) => a.id === aid), aid).toBe(true);
    }
  });
  it('rumba propone ritmo y arpegio de rumba', () => {
    const s = suggestForTags(['Rumba']);
    expect([s.rhythm.id, s.arpeggio.id, s.tag]).toEqual(['rumba', 'rumba-arpegio', 'Rumba']);
  });
  it('ignora tildes, almohadilla y guiones, y busca dentro de la etiqueta', () => {
    expect(normalizeTag('#Bulerías')).toBe('bulerias');
    expect(suggestForTags(['#Bulerías']).rhythm.id).toBe('buleria');
    expect(suggestForTags(['rumba-catalana']).rhythm.id).toBe('rumba');
    expect(suggestForTags(['Balada Rock']).rhythm.id).toBe('powerballad');
    expect(suggestForTags(['pop rock']).rhythm.id).toBe('rock');
    expect(suggestForTags(['pop-punk']).rhythm.id).toBe('poppunk');
    expect(suggestForTags(['Folklore argentino']).rhythm.id).toBe('zamba');
    expect(suggestForTags(['tangos']).rhythm.id).toBe('tangos');
    expect(suggestForTags(['tango']).rhythm.id).toBe('tango');
  });
  it('la etiqueta más concreta gana aunque vaya después', () => {
    const s = suggestForTags(['pop', 'bachata']);
    expect([s.rhythm.id, s.tag]).toEqual(['bachata', 'bachata']);
  });
  it('sin etiqueta de estilo: sugerencia general marcada como tal', () => {
    const s = suggestForTags(['demo', 'favorita']);
    expect([s.rhythm.id, s.arpeggio.id, s.tag]).toEqual(['universal', 'pima', null]);
    expect(suggestForTags([]).tag).toBeNull();
  });
  it('el ritmo suena con todos los acordes de la canción en orden', () => {
    const r = RHYTHM_LIBRARY.find((x) => x.id === 'solea')!; // usa armonía por pasos (harm)
    const withSong = rhythmWithSongChords(r, ['Am', 'G', 'G', 'Am', 'F', 'E', 'Dm']);
    expect(withSong.bars).toEqual(['Am', 'G', 'Am', 'F', 'E', 'Dm']);
    expect(withSong.harm).toBeUndefined();
    const freqs = new Set(rhythmDemo(withSong, 4).events.filter((e) => e.kind === 'string').map((e) => (e as { freq: number }).freq));
    expect(freqs.size).toBeGreaterThan(5);
    expect(rhythmWithSongChords(r, [])).toBe(r);
  });
});
