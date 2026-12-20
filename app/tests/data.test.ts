import { createClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import {
  LocalStore, LEGACY_KEYS, attachScores, attachVersions, deleteSetlist, fetchNotes, fetchSetlistRows, loadCatalog, mapSongRow,
  mergeCloudSetlists, saveNote, saveSetlist, setFavorite, syncFavorites, type KeyValueStore, type Setlist,
} from '../src/data';
import { createFakePostgrest, type FakeOptions } from './fakePostgrest';
import { loadLegacy, plain } from './legacy';
import { SONGS } from './fixtures';

const L = loadLegacy();
const call = (fn: (...a: never[]) => unknown, ...args: unknown[]) => plain((fn as (...a: unknown[]) => unknown)(...args));
const clientFor = (opts: FakeOptions) => {
  const server = createFakePostgrest(opts);
  const sb = createClient('https://demo.supabase.co', 'sb_publishable_test', { global: { fetch: server.fetch }, auth: { persistSession: false, autoRefreshToken: false } });
  return { sb, server };
};
const songRow = (i: number, extra: Record<string, unknown> = {}) => ({
  id: i, slug: `s-${i}`, artist: 'Artista', title: `Canción ${String(i).padStart(5, '0')}`, url: `u${i}`, fetched_at: null, updated_at: null,
  raw_content: SONGS[i % SONGS.length], submitted_by: i % 3 ? null : 'ana', submitted_by_id: null, hidden: false, ...extra,
});

describe('catálogo · equivalencia con la app actual', () => {
  it('mapSongRow = mapSupabaseSongRow + ensureSongVersions', () => {
    for (let i = 0; i < SONGS.length; i++) for (const extra of [{}, { slug: null, url: null }, { raw_content: null }]) {
      const row = songRow(i, extra);
      const legacy = call(L.mapSupabaseSongRow, row) as Record<string, unknown>;
      // ensureSongVersions modifica el objeto: se ejecuta sobre la copia del contexto antiguo
      const legacyObj = (L.mapSupabaseSongRow as unknown as (r: unknown) => object)(row);
      (L.ensureSongVersions as unknown as (s: unknown) => void)(legacyObj);
      expect(mapSongRow(row)).toEqual(plain(legacyObj));
      expect(legacy.title).toBe(row.title);
    }
  });
});

describe('catálogo · carga por páginas (B2)', () => {
  it('descarga más de 1.000 canciones en varias páginas, ordenadas y sin las ocultas', async () => {
    const rows = Array.from({ length: 2345 }, (_, i) => songRow(i, { hidden: i % 100 === 7 }));
    const { sb, server } = clientFor({ tables: { songs: [...rows].reverse(), song_versions: [], song_scores: [] } });
    const r = await loadCatalog(sb);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.songs).toHaveLength(2345 - 24);
    expect(r.value.songs.some((s) => Number(s.id) % 100 === 7)).toBe(false);
    expect(r.value.songs.map((s) => s.title)).toEqual([...r.value.songs.map((s) => s.title)].sort());
    const songReqs = server.requests.filter((q) => q.table === 'songs');
    expect(songReqs).toHaveLength(3);
    expect(songReqs.map((q) => q.params.get('offset'))).toEqual(['0', '1000', '2000']);
    expect(songReqs[0]!.params.get('hidden')).toBe('not.is.true');
  });

  it('con una base de datos sin las columnas opcionales, reintenta sin ellas como la app actual', async () => {
    const rows = Array.from({ length: 30 }, (_, i) => songRow(i));
    const { sb, server } = clientFor({ tables: { songs: rows, song_versions: [], song_scores: [] }, missingColumns: { songs: ['hidden', 'submitted_by_id'] } });
    const r = await loadCatalog(sb, 10);
    expect(r.ok && r.value.songs.length).toBe(30);
    const selects = server.requests.filter((q) => q.table === 'songs').map((q) => q.params.get('select'));
    expect(selects.at(-1)).toContain('submitted_by');
    expect(selects.at(-1)).not.toContain('hidden');
  });

  it('sin permiso para versiones (invitado): carga las canciones y avisa, sin ocultar el error (B21)', async () => {
    const { sb } = clientFor({ tables: { songs: [songRow(1)], song_versions: [], song_scores: [] }, denied: ['song_versions'] });
    const r = await loadCatalog(sb);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.songs).toHaveLength(1);
    expect(r.value.warnings).toEqual([{ source: 'versions', error: expect.objectContaining({ code: '42501' }) }]);
  });

  it('si no se pueden leer las canciones, devuelve el error', async () => {
    const { sb } = clientFor({ tables: {} });
    const r = await loadCatalog(sb);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe('PGRST205');
  });

  it('versiones y puntuaciones se añaden como en loadPublicVersions / loadSongScores', () => {
    const songs = [mapSongRow(songRow(1)), mapSongRow(songRow(2))];
    attachVersions(songs, [{ id: 9, song_id: '1', label: null, key: null, content: 'Am\nhola', submitted_by: 'beto' }, { id: 9, song_id: 1, content: 'dup' }, { id: 5, song_id: 999, content: 'x' }]);
    expect(songs[0]!.versions.map((v) => [v.id, v.label, v.key])).toEqual([['v-1', 'Original', songs[0]!.key], ['sv-9', 'Versión de beto', songs[0]!.key]]);
    expect(songs[0]!.versions[1]!.content).toBe('[Am]hola');
    attachScores(songs, [{ song_id: '2', score: 4, votes: 3 }]);
    expect([songs[0]!.publicVotes, songs[1]!.publicVotes, songs[1]!.publicScore]).toEqual([0, 3, 4]);
  });
});

describe('datos del usuario en la nube', () => {
  const UID = 'u-1';
  it('las setlists viajan con su transposición por canción (H8) y se borran', async () => {
    const { sb, server } = clientFor({ tables: { user_setlists: [] } });
    const sl: Setlist = { id: 'sl-1', name: 'Bolo', songIds: [3, 'demo'], songMeta: { 3: { transpose: -2 } } };
    expect((await saveSetlist(sb, UID, sl)).ok).toBe(true);
    expect(server.requests[0]!.params.get('on_conflict')).toBe('id');
    const rows = await fetchSetlistRows(sb, UID);
    expect(rows.ok && rows.value).toEqual([{ id: 'sl-1', name: 'Bolo', song_ids: [3, 'demo'], song_meta: { 3: { transpose: -2 } } }]);
    expect((await deleteSetlist(sb, UID, 'sl-1')).ok).toBe(true);
    expect(server.tables.user_setlists).toHaveLength(0);
  });

  it('si la tabla no existe (situación actual de producción), el error se devuelve en vez de ocultarse (B19)', async () => {
    const { sb } = clientFor({ tables: {} });
    const r = await saveSetlist(sb, UID, { id: 'sl-1', name: 'x', songIds: [] });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe('PGRST205');
  });

  it('notas: guardar, leer y borrar al dejarla vacía', async () => {
    const { sb, server } = clientFor({ tables: { user_song_notes: [] } });
    await saveNote(sb, UID, 12, 'Rasgueo suave');
    await saveNote(sb, UID, 12, 'Rasgueo fuerte');
    expect(await fetchNotes(sb, UID)).toEqual({ ok: true, value: { 12: 'Rasgueo fuerte' } });
    await saveNote(sb, UID, 12, '   ');
    expect(server.tables.user_song_notes).toHaveLength(0);
  });

  it('favoritas: unión de las locales y las de la nube', async () => {
    const { sb } = clientFor({ tables: { user_favorites: [{ user_id: UID, song_id: 7 }, { user_id: 'otro', song_id: 99 }] } });
    expect(await syncFavorites(sb, UID, [1, 2])).toEqual({ ok: true, value: [1, 2, 7] });
    await setFavorite(sb, UID, 2, false);
    const after = await syncFavorites(sb, UID, []);
    expect(after.ok && [...after.value].sort()).toEqual([1, 7]);
  });

  it('mergeCloudSetlists: la nube manda, pero no se pierde lo que solo está en local', () => {
    const local: Setlist[] = [
      { id: 'a', name: 'Local A', songIds: [1], songMeta: { 1: { transpose: 2 } }, extra: 'se conserva' },
      { id: 'g', name: 'Grupo', songIds: [], shared: { remoteId: 'r', code: 'X', version: 1 } },
    ];
    const merged = mergeCloudSetlists(local, [
      { id: 'a', name: 'Nube A', song_ids: [1, 2], song_meta: {} },
      { id: 'b', name: 'Nube B', song_ids: [5], song_meta: { 5: { transpose: -1 } } },
    ]);
    expect(merged).toEqual([
      { id: 'a', name: 'Nube A', songIds: [1, 2], songMeta: { 1: { transpose: 2 } }, extra: 'se conserva' },
      { id: 'g', name: 'Grupo', songIds: [], shared: { remoteId: 'r', code: 'X', version: 1 } },
      { id: 'b', name: 'Nube B', songIds: [5], songMeta: { 5: { transpose: -1 } } },
    ]);
  });
});

describe('almacenamiento local compartido con la app actual', () => {
  const memory = (init: Record<string, string> = {}): KeyValueStore & { data: Map<string, string> } => {
    const data = new Map(Object.entries(init));
    return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
  };

  it('lee los datos con el formato de la app actual', () => {
    const kv = memory({
      [LEGACY_KEYS.USER]: 'ana@example.test',
      [LEGACY_KEYS.FAVS]: JSON.stringify({ 'ana@example.test': [1, 'demo'], guest: [3] }),
      [LEGACY_KEYS.SETLISTS]: JSON.stringify([{ id: 'sl-1', name: 'Bolo', songIds: [1], songMeta: { 1: { transpose: 3 } } }, { nada: 1 }]),
      [LEGACY_KEYS.NOTES]: JSON.stringify({ 1: 'nota' }),
      [LEGACY_KEYS.STATS]: JSON.stringify({ 1: { plays: 4, lastOpened: 1700000000000 } }),
      [LEGACY_KEYS.PREFS]: JSON.stringify({ notation: 'latin', fontSizePx: 18, uiLanguage: 'pt', accentTheme: 'ocean', darkMode: true, isProMode: true, fontFamilyKey: 'comic' }),
      [LEGACY_KEYS.EASY]: '1',
    });
    const s = new LocalStore(kv);
    expect(s.currentUserKey()).toBe('ana@example.test');
    expect(s.readFavorites('ana@example.test')).toEqual(['1', 'demo']);
    expect(s.readFavorites(null)).toEqual(['3']);
    expect(s.readSetlists()).toEqual([{ id: 'sl-1', name: 'Bolo', songIds: [1], songMeta: { 1: { transpose: 3 } } }]);
    expect(s.readNotes()).toEqual({ 1: 'nota' });
    expect(s.readStats()).toEqual({ 1: { plays: 4, lastOpened: 1700000000000 } });
    const p = s.readPrefs();
    expect([p.notation, p.fontSizePx, p.uiLanguage, p.accentTheme, p.darkMode, p.fontFamilyKey]).toEqual(['latin', 18, 'pt', 'ocean', true, 'sans']);
    expect('isProMode' in p).toBe(false);
    expect(s.readEasyMode()).toBe(true);
  });

  it('al escribir conserva lo que no conoce y lo de otros usuarios', () => {
    const kv = memory({
      [LEGACY_KEYS.PREFS]: JSON.stringify({ notation: 'latin', baseSongMeta: { 1: { tags: ['rock'] } }, isProMode: false }),
      [LEGACY_KEYS.FAVS]: JSON.stringify({ guest: [3], 'beto@x': [9] }),
      [LEGACY_KEYS.STATS]: JSON.stringify({ 1: { plays: 1, lastOpened: 1 } }),
    });
    const s = new LocalStore(kv);
    s.updatePrefs({ darkMode: true });
    expect(JSON.parse(kv.data.get(LEGACY_KEYS.PREFS)!)).toEqual({ notation: 'latin', baseSongMeta: { 1: { tags: ['rock'] } }, isProMode: false, darkMode: true });
    s.writeFavorites(null, [3, 4]);
    expect(JSON.parse(kv.data.get(LEGACY_KEYS.FAVS)!)).toEqual({ guest: [3, 4], 'beto@x': [9] });
    s.recordSongOpened(1, 500);
    s.recordSongOpened(2, 600);
    expect(JSON.parse(kv.data.get(LEGACY_KEYS.STATS)!)).toEqual({ 1: { plays: 2, lastOpened: 500 }, 2: { plays: 1, lastOpened: 600 } });
  });

  it('datos corruptos o almacenamiento bloqueado: no rompe ni borra nada', () => {
    const kv = memory({ [LEGACY_KEYS.SETLISTS]: '{roto', [LEGACY_KEYS.PREFS]: '[1,2]', [LEGACY_KEYS.FAVS]: 'null' });
    const s = new LocalStore(kv);
    expect(s.readSetlists()).toEqual([]);
    expect(s.readPrefs().notation).toBe('english');
    expect(s.readFavorites(null)).toEqual([]);
    expect(kv.data.get(LEGACY_KEYS.SETLISTS)).toBe('{roto');
    const blocked = new LocalStore({ getItem: () => { throw new Error('SecurityError'); }, setItem: () => { throw new Error('QuotaExceeded'); }, removeItem: () => { throw new Error('SecurityError'); } });
    expect(blocked.readNotes()).toEqual({});
    expect(blocked.writeNotes({ a: 'b' })).toBe(false);
    expect(blocked.currentUserKey()).toBeNull();
  });
});
