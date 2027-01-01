// Datos guardados en el dispositivo, con las MISMAS claves y el MISMO formato que la app actual.
//
// La app actual (/Trasteo/) y la v3 (/Trasteo/v3/) están en el mismo dominio y comparten localStorage:
// así el usuario puede ir y volver entre las dos sin perder nada y no hace falta ninguna migración.
// Reglas: nunca se borra una clave; un dato corrupto se trata como vacío sin romper la app; al escribir se
// conservan los campos que esta versión no conoce (los puede usar la otra).
import type { NotationSystem } from '../music';

export const LEGACY_KEYS = {
  USER: 'trasteo_user_v1',
  FAVS: 'trasteo_favs_v1',
  SETLISTS: 'trasteo_setlists_v1',
  STATS: 'trasteo_stats_v1',
  NOTES: 'trasteo_notes_v1',
  PREFS: 'trasteo_prefs_v1',
  BASE_META: 'trasteo_base_song_meta_v1',
  EASY: 'trasteo_easy_v1',
  UPLOADS: 'trasteo_uploads_v1',
  SCORES: 'trasteo_scores_v1',
  TUNING: 'trasteo_tuning_v1',
  TUNER_REF: 'trasteo_tuner_ref_v1',
  MIC_OK: 'trasteo_mic_ok_v1',
} as const;

/** localDayKey de la app actual: AAAA-MM-DD en hora local. */
export const SCORES_EVENT = 'trasteo-scores';

export function localDayKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Subconjunto de la API de localStorage (inyectable en las pruebas). */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

export class LocalStore {
  constructor(private readonly kv: KeyValueStore) {}

  private readJson(key: string): unknown {
    try {
      const raw = this.kv.getItem(key);
      return raw == null ? null : JSON.parse(raw);
    } catch {
      return null;
    }
  }

  /** Devuelve false si no se pudo guardar (almacenamiento lleno o bloqueado), sin lanzar errores. */
  private writeJson(key: string, value: unknown): boolean {
    try {
      this.kv.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  // ---------- Usuario con sesión (email o id) ----------
  currentUserKey(): string | null {
    try {
      return this.kv.getItem(LEGACY_KEYS.USER) || null;
    } catch {
      return null;
    }
  }

  /** Guarda (o borra) el usuario con sesión: la app actual lo usa como clave de favoritas. */
  writeCurrentUserKey(key: string | null): boolean {
    try {
      if (key) this.kv.setItem(LEGACY_KEYS.USER, key);
      else this.kv.removeItem(LEGACY_KEYS.USER);
      return true;
    } catch {
      return false;
    }
  }

  /** Preferencias tal como están guardadas (con los campos que la v3 no usa), para subirlas a la nube. */
  readRawPrefs(): Record<string, unknown> {
    const p = this.readJson(LEGACY_KEYS.PREFS);
    return isObject(p) ? p : {};
  }

  // ---------- Preferencias ----------
  readPrefs(): Prefs {
    const p = this.readJson(LEGACY_KEYS.PREFS);
    return parsePrefs(isObject(p) ? p : {});
  }

  /** Actualiza solo los campos indicados y conserva el resto del objeto (incluidos los que la v3 no usa). */
  updatePrefs(patch: Partial<Prefs>): boolean {
    const cur = this.readJson(LEGACY_KEYS.PREFS);
    return this.writeJson(LEGACY_KEYS.PREFS, { ...(isObject(cur) ? cur : {}), ...patch });
  }

  // ---------- Favoritas: { [usuario | 'guest']: id[] } ----------
  readFavorites(userKey: string | null): string[] {
    const all = this.readJson(LEGACY_KEYS.FAVS);
    const list = isObject(all) ? all[userKey ?? 'guest'] : null;
    return Array.isArray(list) ? list.map((id) => String(id)) : [];
  }

  /** Guarda la lista de un usuario conservando las de los demás. Los ids se guardan tal cual (número o texto). */
  writeFavorites(userKey: string | null, ids: (string | number)[]): boolean {
    const all = this.readJson(LEGACY_KEYS.FAVS);
    return this.writeJson(LEGACY_KEYS.FAVS, { ...(isObject(all) ? all : {}), [userKey ?? 'guest']: ids });
  }

  /** Borra las favoritas guardadas de un usuario (al eliminar su cuenta), conservando las de los demás. */
  writeFavoritesRemoveUser(userKey: string): boolean {
    const all = this.readJson(LEGACY_KEYS.FAVS);
    if (!isObject(all)) return true;
    const { [userKey]: _removed, ...rest } = all;
    return this.writeJson(LEGACY_KEYS.FAVS, rest);
  }

  // ---------- Setlists ----------
  readSetlists(): Setlist[] {
    const list = this.readJson(LEGACY_KEYS.SETLISTS);
    if (!Array.isArray(list)) return [];
    return list.filter((s): s is Setlist => isObject(s) && typeof s.id === 'string').map((s) => ({
      ...s,
      name: String(s.name ?? ''),
      songIds: Array.isArray(s.songIds) ? s.songIds : [],
    }));
  }

  writeSetlists(setlists: Setlist[]): boolean {
    return this.writeJson(LEGACY_KEYS.SETLISTS, setlists);
  }

  // ---------- Notas por canción: { [songId]: texto } ----------
  readNotes(): Record<string, string> {
    const n = this.readJson(LEGACY_KEYS.NOTES);
    if (!isObject(n)) return {};
    return Object.fromEntries(Object.entries(n).map(([k, v]) => [k, String(v ?? '')]));
  }

  writeNotes(notes: Record<string, string>): boolean {
    return this.writeJson(LEGACY_KEYS.NOTES, notes);
  }

  // ---------- Datos propios de canciones del catálogo: { [songId]: { tags?, votesByVersion?, … } } ----------
  // La app actual los lee con applyBaseSongMeta (las etiquetas sustituyen a las de la canción).
  readBaseMeta(): Record<string, Record<string, unknown>> {
    const m = this.readJson(LEGACY_KEYS.BASE_META);
    if (!isObject(m)) return {};
    return Object.fromEntries(Object.entries(m).filter(([, v]) => isObject(v))) as Record<string, Record<string, unknown>>;
  }

  writeBaseMeta(meta: Record<string, Record<string, unknown>>): boolean {
    return this.writeJson(LEGACY_KEYS.BASE_META, meta);
  }

  // ---------- Estadísticas: { [songId]: { plays, lastOpened } } ----------
  readStats(): Record<string, SongStats> {
    const s = this.readJson(LEGACY_KEYS.STATS);
    if (!isObject(s)) return {};
    const out: Record<string, SongStats> = {};
    for (const [k, v] of Object.entries(s)) {
      if (isObject(v)) out[k] = { ...v, plays: Number(v.plays) || 0, lastOpened: Number(v.lastOpened) || 0 };
    }
    return out;
  }

  /** Igual que openSong en la app actual: suma una reproducción y guarda la fecha. */
  recordSongOpened(songId: string | number, now = Date.now()): boolean {
    const raw = this.readJson(LEGACY_KEYS.STATS);
    const all = isObject(raw) ? raw : {};
    const prev = isObject(all[songId]) ? (all[songId] as Record<string, unknown>) : {};
    return this.writeJson(LEGACY_KEYS.STATS, { ...all, [songId]: { plays: (Number(prev.plays) || 0) + 1, lastOpened: now } });
  }

  // ---------- Versión fácil ----------
  /** guestDailyUploads: subidas sin cuenta en el día de hoy. */
  readGuestUploadsToday(now = new Date()): number {
    const d = this.readJson(LEGACY_KEYS.UPLOADS);
    return isObject(d) && d.day === localDayKey(now) ? Number(d.n) || 0 : 0;
  }

  bumpGuestUploads(now = new Date()): boolean {
    return this.writeJson(LEGACY_KEYS.UPLOADS, { day: localDayKey(now), n: this.readGuestUploadsToday(now) + 1 });
  }

  /** Puntuaciones y retos de la app actual (trasteo_scores_v1): se leen y escriben enteras, sin perder campos. */
  readScores(): Record<string, unknown> {
    const s = this.readJson(LEGACY_KEYS.SCORES);
    return isObject(s) ? s : {};
  }

  writeScores(scores: Record<string, unknown>): boolean {
    const ok = this.writeJson(LEGACY_KEYS.SCORES, scores);
    // Aviso para los paneles que lo muestran (rutina de hoy, reto semanal) cuando otra pantalla lo cambia.
    try { if (typeof window !== 'undefined') window.dispatchEvent(new Event(SCORES_EVENT)); } catch { /* sin ventana */ }
    return ok;
  }

  readEasyMode(): boolean {
    try {
      return this.kv.getItem(LEGACY_KEYS.EASY) === '1';
    } catch {
      return false;
    }
  }

  writeEasyMode(on: boolean): boolean {
    try {
      this.kv.setItem(LEGACY_KEYS.EASY, on ? '1' : '0');
      return true;
    } catch {
      return false;
    }
  }

  /** Valores sueltos guardados como texto (afinación, La de referencia, permiso de micro…). */
  readText(key: string): string | null {
    try {
      return this.kv.getItem(key);
    } catch {
      return null;
    }
  }

  /** Guarda un texto; `null` borra la clave. */
  writeText(key: string, value: string | null): boolean {
    try {
      if (value === null) this.kv.removeItem(key);
      else this.kv.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  }
}

// ---------- Tipos y validación ----------

export interface Setlist {
  id: string;
  name: string;
  songIds: (string | number)[];
  /** Transposición por canción dentro de la setlist. */
  songMeta?: Record<string, { transpose?: number }>;
  /** Setlist de grupo (compartida). */
  shared?: { remoteId: string; code: string; version: number };
  [extra: string]: unknown;
}

export interface SongStats {
  plays: number;
  lastOpened: number;
  [extra: string]: unknown;
}

export type Instrument = 'guitar' | 'ukulele' | 'bass' | 'piano';
/** 'sans' es la letra de la app (Outfit); 'inter', la que usaba antes. */
export const FONT_KEYS = ['sans', 'sora', 'urbanist', 'manrope', 'jakarta', 'figtree', 'grotesk', 'lexend', 'nunito', 'dmsans', 'inter', 'mono', 'serif', 'system'] as const;
export type FontFamilyKey = (typeof FONT_KEYS)[number];
export type AccentTheme = 'amber' | 'coral' | 'ocean' | 'violet' | 'lime';
export const UI_LANGUAGES = ['es', 'en', 'pt', 'fr', 'de', 'it', 'zh', 'ja', 'ko', 'ar'] as const;
export type UiLanguage = (typeof UI_LANGUAGES)[number];

export interface Prefs {
  instrument: Instrument;
  notation: NotationSystem;
  leftHanded: boolean;
  fontSizePx: number;
  uiScale: number;
  fontFamilyKey: FontFamilyKey;
  scrollSpeedMultiplier: number;
  uiLanguage: UiLanguage;
  darkMode: boolean;
  accentTheme: AccentTheme;
  handsFreeEnabled: boolean;
  followSystemDark: boolean;
}

/** Valores por defecto de la app actual. */
export const DEFAULT_PREFS: Prefs = {
  instrument: 'guitar', notation: 'english', leftHanded: false, fontSizePx: 15, uiScale: 1, fontFamilyKey: 'sans',
  scrollSpeedMultiplier: 1, uiLanguage: 'es', darkMode: false, accentTheme: 'amber', handsFreeEnabled: true, followSystemDark: false,
};

const ACCENTS: readonly string[] = ['amber', 'coral', 'ocean', 'violet', 'lime'];

/**
 * Misma interpretación que loadState() de la app actual. Diferencia deliberada: `isProMode` guardado en el
 * dispositivo se ignora; el PRO solo lo decide el servidor (user_subscriptions).
 */
export function parsePrefs(p: Record<string, unknown>): Prefs {
  const out: Prefs = { ...DEFAULT_PREFS };
  if (p.instrument) out.instrument = p.instrument as Instrument;
  if (p.notation) out.notation = p.notation as NotationSystem;
  if (typeof p.leftHanded === 'boolean') out.leftHanded = p.leftHanded;
  if (p.fontSizePx) out.fontSizePx = Number(p.fontSizePx) || DEFAULT_PREFS.fontSizePx;
  if (p.uiScale) out.uiScale = Number(p.uiScale) || DEFAULT_PREFS.uiScale;
  if (typeof p.fontFamilyKey === 'string' && (FONT_KEYS as readonly string[]).includes(p.fontFamilyKey)) out.fontFamilyKey = p.fontFamilyKey as FontFamilyKey;
  if (p.scrollSpeedMultiplier) out.scrollSpeedMultiplier = Number(p.scrollSpeedMultiplier) || DEFAULT_PREFS.scrollSpeedMultiplier;
  if (typeof p.uiLanguage === 'string' && (UI_LANGUAGES as readonly string[]).includes(p.uiLanguage)) out.uiLanguage = p.uiLanguage as UiLanguage;
  if (typeof p.darkMode === 'boolean') out.darkMode = p.darkMode;
  if (typeof p.accentTheme === 'string' && ACCENTS.includes(p.accentTheme)) out.accentTheme = p.accentTheme as AccentTheme;
  if (typeof p.handsFreeEnabled === 'boolean') out.handsFreeEnabled = p.handsFreeEnabled;
  if (typeof p.followSystemDark === 'boolean') out.followSystemDark = p.followSystemDark;
  return out;
}
