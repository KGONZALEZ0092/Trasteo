import { describe, expect, it } from 'vitest';
import { applyRow, cleanCode, genCode, groupSongsToAdd, songsPayload } from '../src/features/library/sharedSetlists';
import type { Song } from '../src/data/types';

const song = (id: number, title: string): Song => ({ id, title, artist: 'X', submittedBy: '', submittedById: null, key: 'Am', content: '[Am]hola', tags: [], versions: [{ id: 'v-1', label: 'Original', key: 'Am', content: '[Am]hola', votes: {} }] });

describe('setlists de grupo (como la clásica)', () => {
  it('código de 6 caracteres sin letras confusas', () => {
    const c = genCode();
    expect(c).toMatch(/^[A-HJKMNP-Z2-9]{6}$/);
    expect(cleanCode(' ab-c 23x ')).toBe('ABC23X');
  });
  it('el envío lleva letra y tono de cada canción', () => {
    const p = songsPayload({ id: 's', name: 'E', songIds: [1, 99], songMeta: { '1': { transpose: 2 } } }, [song(1, 'Uno')]);
    expect(p[0]).toMatchObject({ id: 1, title: 'Uno', key: 'Am', content: '[Am]hola', transpose: 2 });
    expect(p[1]).toEqual({ id: 99, transpose: 0 });
  });
  it('solo aplica versiones más nuevas y añade las canciones que faltan', () => {
    const sl = { id: 'gsl-r', name: 'Viejo', songIds: [], shared: { remoteId: 'r', code: 'AAAAAA', version: 2 } };
    expect(applyRow(sl, { id: 'r', code: 'AAAAAA', name: 'N', songs: [], version: 2 })).toBeNull();
    const up = applyRow(sl, { id: 'r', code: 'AAAAAA', name: 'Nuevo', songs: [{ id: 5, transpose: -1 }, { id: 6 }], version: 3 })!;
    expect(up).toMatchObject({ name: 'Nuevo', songIds: [5, 6], songMeta: { '5': { transpose: -1 } }, shared: { version: 3 } });
    const add = groupSongsToAdd([{ id: 5, title: 'T', content: '[C]x' }, { id: 6 }, { id: 1, content: 'y' }], (id) => id === '1');
    expect(add.map((s) => s.id)).toEqual([5]);
    expect(add[0]!.tags).toEqual(['grupo']);
  });
});
