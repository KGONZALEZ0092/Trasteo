import { describe, expect, it } from 'vitest';
import type { Setlist } from '../src/data/localStore';
import { changeTranspose, moveSong, newSetlist, playableIds, removeSong, songTranspose, toggleSong } from '../src/features/library/setlists';

const base: Setlist[] = [{ id: 'sl-1', name: 'Ensayo', songIds: [1, '2', 3], songMeta: { 3: { transpose: 2 } }, extra: 'se conserva' }, { id: 'sl-2', name: 'Bolo', songIds: [] }];

describe('setlists', () => {
  it('nueva setlist con el formato de la app actual', () => expect(newSetlist('X', [5], 42)).toEqual({ id: 'sl-42', name: 'X', songIds: [5] }));
  it('añadir y quitar compara ids como texto y conserva campos', () => {
    const a = toggleSong(base, 'sl-1', '1');
    expect(a[0]!.songIds).toEqual(['2', 3]);
    expect(a[0]!.extra).toBe('se conserva');
    expect(toggleSong(a, 'sl-1', 7)[0]!.songIds).toEqual(['2', 3, 7]);
    expect(removeSong(base, 'sl-1', '3')[0]!.songIds).toEqual([1, '2']);
    expect(base[0]!.songIds).toEqual([1, '2', 3]); // no se modifica el original
  });
  it('mover dentro de los límites', () => {
    expect(moveSong(base, 'sl-1', 3, -1)[0]!.songIds).toEqual([1, 3, '2']);
    expect(moveSong(base, 'sl-1', 1, -1)[0]!.songIds).toEqual([1, '2', 3]);
    expect(moveSong(base, 'sl-1', 3, 1)[0]!.songIds).toEqual([1, '2', 3]);
  });
  it('tono por canción entre −11 y +11; 0 borra la entrada', () => {
    expect(songTranspose(changeTranspose(base, 'sl-1', 3, 1)[0], 3)).toBe(3);
    expect(changeTranspose(base, 'sl-1', 3, -2)[0]!.songMeta).toEqual({});
    let l = base; for (let i = 0; i < 15; i++) l = changeTranspose(l, 'sl-1', 1, -1);
    expect(songTranspose(l[0], 1)).toBe(-11);
  });
  it('canciones tocables: solo las que existen en el catálogo', () => expect(playableIds(base[0], new Set(['1', '3']))).toEqual([1, 3]));
});
