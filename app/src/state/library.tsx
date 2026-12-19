// Catálogo, favoritas y estadísticas de uso. Lee y escribe las mismas claves que la app actual.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { getSupabase } from '../data/supabase';
import { loadCatalog } from '../data/songs';
import type { Song } from '../data/types';
import type { Setlist, SongStats } from '../data/localStore';
import { buildDemoSong } from '../features/library/demoSong';
import { usePrefs } from './prefs';

/** Límite de favoritas de la versión gratuita (toggleFavoriteById de la app actual). */
export const FREE_FAVORITES_LIMIT = 100;

type CatalogStatus = { kind: 'loading' } | { kind: 'ready'; empty: boolean } | { kind: 'error'; offline: boolean };

interface LibraryApi {
  songs: Song[];
  status: CatalogStatus;
  reload(): void;
  favorites: ReadonlySet<string>;
  /** Devuelve false si no se pudo añadir (límite de la versión gratuita). */
  toggleFavorite(id: string | number): boolean;
  stats: Record<string, SongStats>;
  recordOpened(id: string | number): void;
  setlists: Setlist[];
  /** Cambia las setlists y las guarda en trasteo_setlists_v1 (solo en el dispositivo hasta el bloque 6). */
  updateSetlists(fn: (cur: Setlist[]) => Setlist[]): void;
  /** Etiquetas propias de una canción (trasteo_base_song_meta_v1; la app actual las aplica igual). */
  setSongTags(id: string | number, tags: string[]): void;
  /** Notas personales por canción (trasteo_notes_v1, solo en el dispositivo hasta el bloque 6). */
  notes: Record<string, string>;
  setNote(id: string | number, text: string): void;
}

type BaseMeta = Record<string, Record<string, unknown>>;
/** applyBaseSongMeta de la app actual: las etiquetas guardadas sustituyen a las de la canción. */
function withBaseMeta(songs: Song[], meta: BaseMeta): Song[] {
  return songs.map((s) => {
    const tags = meta[String(s.id)]?.tags;
    return Array.isArray(tags) ? { ...s, tags: tags.map(String) } : s;
  });
}

const Ctx = createContext<LibraryApi | null>(null);

type CatalogLoader = () => ReturnType<typeof loadCatalog>;
const defaultLoader: CatalogLoader = () => loadCatalog(getSupabase());

export function LibraryProvider({ children, loader = defaultLoader }: { children: ReactNode; loader?: CatalogLoader }) {
  const { store } = usePrefs();
  const userKey = store.currentUserKey();
  const [rawSongs, setSongs] = useState<Song[]>(() => [buildDemoSong()]);
  const [baseMeta, setBaseMeta] = useState<BaseMeta>(() => store.readBaseMeta());
  const [notes, setNotes] = useState<Record<string, string>>(() => store.readNotes());
  const songs = useMemo(() => withBaseMeta(rawSongs, baseMeta), [rawSongs, baseMeta]);
  const [status, setStatus] = useState<CatalogStatus>({ kind: 'loading' });
  const [favorites, setFavorites] = useState<Set<string>>(() => new Set(store.readFavorites(userKey)));
  const [stats, setStats] = useState<Record<string, SongStats>>(() => store.readStats());
  const [attempt, setAttempt] = useState(0);
  const [setlists, setSetlists] = useState<Setlist[]>(() => store.readSetlists());

  useEffect(() => {
    let cancelled = false;
    setStatus({ kind: 'loading' });
    loader().then((res) => {
      if (cancelled) return;
      if (res.ok) {
        // Igual que la app actual: la canción de prueba va siempre la primera.
        setSongs([buildDemoSong(), ...res.value.songs]);
        setStatus({ kind: 'ready', empty: res.value.songs.length === 0 });
      } else {
        setSongs([buildDemoSong()]);
        setStatus({ kind: 'error', offline: res.error.offline || (typeof navigator !== 'undefined' && navigator.onLine === false) });
      }
    }, () => {
      if (!cancelled) setStatus({ kind: 'error', offline: typeof navigator !== 'undefined' && navigator.onLine === false });
    });
    return () => { cancelled = true; };
  }, [loader, attempt]);

  // Cambios hechos en la app actual en otra pestaña
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'trasteo_favs_v1') setFavorites(new Set(store.readFavorites(store.currentUserKey())));
      if (e.key === 'trasteo_stats_v1') setStats(store.readStats());
      if (e.key === 'trasteo_setlists_v1') setSetlists(store.readSetlists());
      if (e.key === 'trasteo_base_song_meta_v1') setBaseMeta(store.readBaseMeta());
      if (e.key === 'trasteo_notes_v1') setNotes(store.readNotes());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [store]);

  const toggleFavorite = useCallback((id: string | number) => {
    const key = String(id);
    const next = new Set(store.readFavorites(userKey));
    if (next.has(key)) next.delete(key);
    else {
      if (next.size >= FREE_FAVORITES_LIMIT) return false;
      next.add(key);
    }
    store.writeFavorites(userKey, [...next]);
    setFavorites(next);
    return true;
  }, [store, userKey]);

  const recordOpened = useCallback((id: string | number) => {
    store.recordSongOpened(id);
    setStats(store.readStats());
  }, [store]);

  const updateSetlists = useCallback((fn: (cur: Setlist[]) => Setlist[]) => {
    // Se parte de lo guardado, por si la app actual lo cambió en otra pestaña.
    const next = fn(store.readSetlists());
    store.writeSetlists(next);
    setSetlists(next);
  }, [store]);

  const setSongTags = useCallback((id: string | number, tags: string[]) => {
    const meta = store.readBaseMeta();
    meta[String(id)] = { ...(meta[String(id)] || {}), tags };
    store.writeBaseMeta(meta);
    setBaseMeta(meta);
  }, [store]);

  const setNote = useCallback((id: string | number, text: string) => {
    const cur = store.readNotes();
    cur[String(id)] = text;
    store.writeNotes(cur);
    setNotes(cur);
  }, [store]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  const api = useMemo(() => ({ songs, status, reload, favorites, toggleFavorite, stats, recordOpened, setlists, updateSetlists, setSongTags, notes, setNote }),
    [songs, status, reload, favorites, toggleFavorite, stats, recordOpened, setlists, updateSetlists, setSongTags, notes, setNote]);
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useLibrary(): LibraryApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('useLibrary fuera de LibraryProvider');
  return v;
}
