// La canción que se está viendo, con la versión y el desplazamiento (tono − cejilla) que tiene en pantalla, para que
// el Mástil la toque igual (en la clásica: currentSongId, currentVersionId, currentTranspose y currentCapo).
export interface PlayingSong { songId: string; versionId: string; shift: number }
let current: PlayingSong | null = null;
export const setPlayingSong = (p: PlayingSong | null): void => { current = p; };
export const playingSong = (): PlayingSong | null => current;
