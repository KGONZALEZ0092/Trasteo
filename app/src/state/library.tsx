// Catálogo, favoritas y estadísticas de uso. Lee y escribe las mismas claves que la app actual.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { getSupabase } from '../data/supabase';
import { loadCatalog } from '../data/songs';
import type { Song, SongVersion } from '../data/types';
import { setSongVote } from '../data/contrib';
import type { Setlist, SongStats } from '../data/localStore';
import { buildDemoSong } from '../features/library/demoSong';
import { usePrefs } from './prefs';
import { useOptionalAuth } from './auth';
import { cloudPreferences, fetchProfile, saveProfilePrefs } from '../data/account';
import { deleteSetlist, fetchNotes, fetchSetlistRows, mergeCloudSetlists, saveNote, saveSetlist, setFavorite, syncFavorites } from '../data/userData';
import { parsePrefs, type Prefs } from '../data/localStore';
import type { Result } from '../data/result';

/** Preferencias que la app actual aplica al bajar el perfil (syncAllUserDataFromCloud); no incluye la velocidad del scroll. */
const PULLED_PREFS = ['instrument', 'notation', 'leftHanded', 'fontSizePx', 'uiScale', 'fontFamilyKey', 'uiLanguage', 'darkMode', 'accentTheme', 'handsFreeEnabled', 'followSystemDark'] as const;
export function prefsFromCloud(p: Record<string, unknown>): Partial<Prefs> {
  const valid = parsePrefs(p);
  const out: Partial<Prefs> = {};
  for (const k of PULLED_PREFS) if (p[k] !== undefined && p[k] !== null && p[k] !== '' && valid[k] === p[k]) (out as Record<string, unknown>)[k] = valid[k];
  return out;
}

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
  /** Repite la sincronización con la cuenta; false si algo no se pudo sincronizar. */
  syncNow(): Promise<boolean>;
  /** Clave con la que se vota en este dispositivo (getVoterKey de la app actual). */
  voterKey: string;
  /** Vota una versión (+1/-1; repetir el mismo voto lo quita) y lo envía a song_votes con la sesión iniciada. */
  voteVersion(songId: string | number, versionId: string, delta: 1 | -1): void;
  /** Añade al catálogo en memoria una canción recién publicada. */
  addSong(song: Song): void;
  /** Añade a una canción una versión recién publicada. */
  addVersion(songId: string | number, version: SongVersion): void;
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
  const { store, toast, tr, prefs, update } = usePrefs();
  const auth = useOptionalAuth();
  const user = auth?.user ?? null;
  const userKey = user ? user.key : (auth ? null : store.currentUserKey());
  const sb = useMemo(() => (user ? getSupabase() : null), [user]);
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

  useEffect(() => { setFavorites(new Set(store.readFavorites(userKey))); }, [store, userKey]);

  // ---------- Nube ----------
  // Los fallos no se callan (B19): se avisa una vez por tipo y lo guardado en el dispositivo se conserva.
  const warned = useRef(new Set<string>());
  const cloudFailed = useCallback((what: 'favs' | 'notes' | 'setlists' | 'prefs' | 'votes', r: Result<unknown>) => {
    if (r.ok) return;
    const missing = r.error.code === 'PGRST205' || r.error.code === '42P01';
    const key = missing ? 'missing' : what;
    if (warned.current.has(key)) return;
    warned.current.add(key);
    const label = { favs: 'tus favoritas', notes: 'tus notas', setlists: 'tus setlists', prefs: 'tus ajustes', votes: 'tus votos' }[what];
    toast(tr.tx(missing
      ? 'La sincronización de setlists y notas aún no está activada en el servidor: se guardan en este dispositivo.'
      : r.error.offline ? `Sin conexión: ${label} se guardan en este dispositivo y se subirán al volver a entrar.` : `No se pudieron guardar ${label} en tu cuenta. Siguen en este dispositivo.`));
  }, [toast, tr]);

  // Al iniciar sesión: la misma fusión que syncAllUserDataFromCloud de la app actual.
  const [cloudReady, setCloudReady] = useState(false);
  const runSync = useCallback(async (u: NonNullable<typeof user>, client: NonNullable<typeof sb>, alive: () => boolean): Promise<boolean> => {
    let ok = true;
    const fail = (what: 'favs' | 'notes' | 'setlists' | 'prefs', r: Result<unknown>) => { ok = false; cloudFailed(what, r); };
    const localFavs = store.readFavorites(u.key).length ? store.readFavorites(u.key) : store.readFavorites(null);
    const favs = await syncFavorites(client, u.id, localFavs);
    if (!alive()) return false;
    if (favs.ok) { store.writeFavorites(u.key, favs.value.map(String)); setFavorites(new Set(favs.value.map(String))); } else fail('favs', favs);

    for (const [songId, content] of Object.entries(store.readNotes())) {
      if (!String(content).trim()) continue;
      const r = await saveNote(client, u.id, songId, content);
      if (!r.ok) { fail('notes', r); break; }
    }
    const cloudNotes = await fetchNotes(client, u.id);
    if (!alive()) return false;
    if (cloudNotes.ok) { const merged = { ...store.readNotes(), ...cloudNotes.value }; store.writeNotes(merged); setNotes(merged); } else fail('notes', cloudNotes);

    for (const sl of store.readSetlists().filter((x) => !x.shared)) {
      const r = await saveSetlist(client, u.id, sl);
      if (!r.ok) { fail('setlists', r); break; }
    }
    const rows = await fetchSetlistRows(client, u.id);
    if (!alive()) return false;
    if (rows.ok) { if (rows.value.length) { const merged = mergeCloudSetlists(store.readSetlists(), rows.value); store.writeSetlists(merged); setSetlists(merged); } } else fail('setlists', rows);

    const profile = await fetchProfile(client, u.id);
    if (!alive()) return false;
    if (profile.ok && profile.value.preferences) {
      const p = profile.value.preferences;
      if (p.baseSongMeta && typeof p.baseSongMeta === 'object' && !Array.isArray(p.baseSongMeta)) {
        const meta = { ...store.readBaseMeta(), ...(p.baseSongMeta as BaseMeta) };
        store.writeBaseMeta(meta); setBaseMeta(meta);
      }
      const patch = prefsFromCloud(p);
      if (Object.keys(patch).length) update(patch);
    } else if (!profile.ok) fail('prefs', profile);
    setCloudReady(true);
    return ok;
  }, [store, update, cloudFailed]);

  const syncedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!user || !sb) { syncedFor.current = null; return; }
    if (syncedFor.current === user.id) return;
    syncedFor.current = user.id;
    let alive = true;
    void runSync(user, sb, () => alive);
    return () => { alive = false; };
  }, [user, sb, runSync]);

  /** Botón «Sincronizar ahora»: repite la fusión y dice si todo fue bien. */
  const syncNow = useCallback(async () => {
    if (!user || !sb) return false;
    warned.current.clear();
    return runSync(user, sb, () => true);
  }, [user, sb, runSync]);

  // Preferencias y etiquetas propias → profiles.preferences (syncPrefsToCloud, con los valores en uso), tras la sincronización inicial.
  useEffect(() => { if (!user) setCloudReady(false); }, [user]);
  useEffect(() => {
    if (!user || !sb || !cloudReady) return;
    const id = setTimeout(() => {
      saveProfilePrefs(sb, user.id, user.name || user.key, cloudPreferences({ ...store.readRawPrefs(), ...prefs }, store.readBaseMeta())).then((r) => cloudFailed('prefs', r));
    }, 800);
    return () => clearTimeout(id);
  }, [user, sb, cloudReady, prefs, baseMeta, store, cloudFailed]);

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
      if (!auth?.isPro && next.size >= FREE_FAVORITES_LIMIT) return false;
      next.add(key);
    }
    store.writeFavorites(userKey, [...next]);
    setFavorites(next);
    if (user && sb) setFavorite(sb, user.id, key, next.has(key)).then((r) => cloudFailed('favs', r));
    return true;
  }, [store, userKey, user, sb, cloudFailed, auth?.isPro]);

  const recordOpened = useCallback((id: string | number) => {
    store.recordSongOpened(id);
    setStats(store.readStats());
  }, [store]);

  const updateSetlists = useCallback((fn: (cur: Setlist[]) => Setlist[]) => {
    // Se parte de lo guardado, por si la app actual lo cambió en otra pestaña.
    const prev = store.readSetlists();
    const next = fn(prev);
    store.writeSetlists(next);
    setSetlists(next);
    // Solo se suben las setlists que cambian, y se borran las quitadas (las de grupo van por otro camino).
    if (user && sb) {
      const before = new Map(prev.map((s) => [s.id, JSON.stringify(s)]));
      for (const sl of next) if (!sl.shared && before.get(sl.id) !== JSON.stringify(sl)) saveSetlist(sb, user.id, sl).then((r) => cloudFailed('setlists', r));
      const ids = new Set(next.map((s) => s.id));
      for (const sl of prev) if (!sl.shared && !ids.has(sl.id)) deleteSetlist(sb, user.id, sl.id).then((r) => cloudFailed('setlists', r));
    }
  }, [store, user, sb, cloudFailed]);

  const setSongTags = useCallback((id: string | number, tags: string[]) => {
    const meta = store.readBaseMeta();
    meta[String(id)] = { ...(meta[String(id)] || {}), tags };
    store.writeBaseMeta(meta);
    setBaseMeta(meta);
  }, [store]);

  const noteTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const setNote = useCallback((id: string | number, text: string) => {
    const cur = store.readNotes();
    cur[String(id)] = text;
    store.writeNotes(cur);
    setNotes(cur);
    // Como saveSongNotes: se sube 600 ms después de dejar de escribir.
    if (user && sb) {
      const k = String(id);
      clearTimeout(noteTimers.current.get(k));
      noteTimers.current.set(k, setTimeout(() => { saveNote(sb, user.id, k, text).then((r) => cloudFailed('notes', r)); }, 600));
    }
  }, [store, user, sb, cloudFailed]);

  const voterKey = user ? user.key : 'guest_local';
  const voteVersion = useCallback((songId: string | number, versionId: string, delta: 1 | -1) => {
    const song = rawSongs.find((x) => String(x.id) === String(songId));
    const ver = song?.versions.find((v) => v.id === versionId);
    if (!song || !ver) return;
    const votes = { ...(ver.votes || {}) };
    const before = Number(votes[voterKey] || 0);
    if (before === delta) delete votes[voterKey]; else votes[voterKey] = delta;
    setSongs((prev) => prev.map((x) => (x === song ? { ...x, versions: x.versions.map((v) => (v.id === versionId ? { ...v, votes } : v)) } : x)));
    // Como syncPublicVote: el voto cuenta para la canción (song_votes), no para la versión.
    if (user && sb && !song.isDemo) setSongVote(sb, user.id, songId, before === delta ? 0 : delta).then((r) => cloudFailed('votes', r));
  }, [rawSongs, voterKey, user, sb, cloudFailed]);

  const addSong = useCallback((song: Song) => setSongs((prev) => [...prev, song]), []);
  const addVersion = useCallback((songId: string | number, version: SongVersion) => {
    setSongs((prev) => prev.map((s) => (String(s.id) === String(songId) ? { ...s, versions: [...s.versions, version] } : s)));
  }, []);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  const api = useMemo(() => ({ songs, status, reload, favorites, toggleFavorite, stats, recordOpened, setlists, updateSetlists, setSongTags, notes, setNote, syncNow, voterKey, voteVersion, addSong, addVersion }),
    [songs, status, reload, favorites, toggleFavorite, stats, recordOpened, setlists, updateSetlists, setSongTags, notes, setNote, syncNow, voterKey, voteVersion, addSong, addVersion]);
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useLibrary(): LibraryApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('useLibrary fuera de LibraryProvider');
  return v;
}
