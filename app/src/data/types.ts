// Modelo de datos de canciones, idéntico al que usa la app actual en memoria y en localStorage.

export interface SongVersion {
  id: string;                    // 'v-1' (original) o 'sv-<id>' (versión pública de song_versions)
  label: string;
  key: string;
  content: string;               // formato interno [Am]letra
  votes: Record<string, number>;
  submittedBy?: string;
  submittedById?: string | null;
}

export interface Song {
  id: number | string;
  slug?: string | null;
  url?: string | null;
  title: string;
  artist: string;
  submittedBy: string;
  submittedById: string | null;
  key: string;
  content: string;
  tags: string[];
  versions: SongVersion[];
  publicVotes?: number;
  publicScore?: number;
  isDemo?: boolean;
  /** Revisada por el administrador (o canción oficial): no muestra «sin revisar». */
  reviewed?: boolean;
}

/** Fila de public.songs tal como llega de Supabase. */
export interface SongRow {
  id: number | string;
  slug?: string | null;
  url?: string | null;
  title: string;
  artist: string;
  raw_content?: string | null;
  submitted_by?: string | null;
  submitted_by_id?: string | null;
  hidden?: boolean | null;
  reviewed?: boolean | null;
}

export interface SongVersionRow {
  id: number | string;
  song_id: number | string;
  label?: string | null;
  key?: string | null;
  content?: string | null;
  submitted_by?: string | null;
  submitted_by_id?: string | null;
}
