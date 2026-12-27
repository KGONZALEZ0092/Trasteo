// Aviso «El cancionero está creciendo»: invita a subir una canción al entrar en la app. Para no cansar sale como
// mucho una vez cada 7 días, y descansa 30 días cuando se pulsa «Subir canción».
/** Puntos por cada canción propia publicada. Si cambia, hay que cambiarlo también en la vista community_points. */
export const SONG_POINTS = 20;
const KEY = 'trasteo_song_invite_until';
const DAY = 86400000;

export function songInviteDue(now = Date.now()): boolean {
  try { return now >= (Number(localStorage.getItem(KEY)) || 0); } catch { return false; }
}
export function snoozeSongInvite(days: number, now = Date.now()): void {
  try { localStorage.setItem(KEY, String(now + days * DAY)); } catch { /* sin almacenamiento */ }
}
