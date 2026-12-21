// «¿Qué puedo tocar?» (como la app actual): con los acordes que sabes, qué canciones del catálogo puedes tocar
// (con cejilla si hace falta), cuáles te quedan a un acorde y qué acorde te conviene aprender.
import type { LocalStore } from '../../data/localStore';
import type { Song } from '../../data/types';
import { parseChordSymbol, transposeChord } from '../../music/notes';
import { normalizeSongContent } from '../../music/songFormat';

export const PLAYABLE_GROUPS = [
  { name: 'Básicos', chords: ['C', 'D', 'E', 'G', 'A', 'Am', 'Dm', 'Em'] },
  { name: 'Con séptima', chords: ['A7', 'B7', 'C7', 'D7', 'E7', 'G7', 'Am7', 'Em7', 'Dm7'] },
  { name: 'Con cejilla', chords: ['F', 'Bm', 'B', 'F#m', 'C#m', 'G#m', 'Cm', 'Gm', 'Fm', 'A#', 'D#', 'G#', 'F#', 'C#'] },
] as const;

export interface PlayableState { knownChords: string[]; playableSimplify: boolean }
/** playableState: los acordes que sabes (por defecto C G D Em Am) y si se simplifican Am7, Cmaj7, sus… */
export function playableState(scores: Record<string, unknown>): PlayableState {
  const known = Array.isArray(scores.knownChords) ? (scores.knownChords as string[]) : ['C', 'G', 'D', 'Em', 'Am'];
  return { knownChords: known, playableSimplify: typeof scores.playableSimplify === 'boolean' ? scores.playableSimplify : true };
}
function save(store: LocalStore, st: PlayableState): void {
  store.writeScores({ ...store.readScores(), knownChords: st.knownChords, playableSimplify: st.playableSimplify });
}
export function togglePlayableChord(store: LocalStore, ch: string): void {
  const st = playableState(store.readScores());
  const known = [...st.knownChords];
  const i = known.indexOf(ch);
  if (i >= 0) known.splice(i, 1); else known.push(ch);
  save(store, { ...st, knownChords: known });
}
export function setPlayableGroup(store: LocalStore, gi: number, on: boolean): void {
  const st = playableState(store.readScores());
  const set = new Set(st.knownChords);
  PLAYABLE_GROUPS[gi]!.chords.forEach((c) => (on ? set.add(c) : set.delete(c)));
  save(store, { ...st, knownChords: [...set] });
}
export function togglePlayableSimplify(store: LocalStore): void {
  const st = playableState(store.readScores());
  save(store, { ...st, playableSimplify: !st.playableSimplify });
}
export function learnPlayableChord(store: LocalStore, ch: string): void {
  const st = playableState(store.readScores());
  save(store, { ...st, knownChords: st.knownChords.includes(ch) ? st.knownChords : [...st.knownChords, ch] });
}

/** chordCore: raíz + menor + séptima, lo que hace falta saber de un acorde. */
export function chordCore(ch: string): { triad: string; seven: string; exact: string } {
  const base = String(ch || '').split('/')[0]!;
  const { root, suffix } = parseChordSymbol(base);
  const s = String(suffix || '');
  const minor = /^(m(?!aj)|min|-)/.test(s);
  const rest = minor ? s.replace(/^(min|m|-)/, '') : s;
  const seventh = /^7$/.test(rest);
  return { triad: root + (minor ? 'm' : ''), seven: root + (minor ? 'm' : '') + (seventh ? '7' : ''), exact: root + s };
}
/** songChordList: acordes distintos de la versión original de la canción. */
export function songChordList(song: Song): string[] {
  try {
    const v = song.versions?.[0] ?? song;
    const content = normalizeSongContent(v.content || song.content || '');
    const set = new Set<string>();
    (content.match(/\[([^\]]+)\]/g) || []).forEach((t) => { const c = t.slice(1, -1).trim(); if (/^[A-G]/.test(c)) set.add(c); });
    return [...set];
  } catch { return []; }
}
export function chordIsKnown(ch: string, known: Set<string>, simplify: boolean): boolean {
  const c = chordCore(ch);
  return known.has(c.exact) || known.has(c.seven) || (simplify && known.has(c.triad));
}
export interface PlayableResult { can: { song: Song; capo: number; n: number }[]; almost: { song: Song; missing: string }[]; nextChords: [string, number][] }
export function analyzePlayable(songs: readonly Song[], st: PlayableState): PlayableResult {
  const known = new Set(st.knownChords);
  const can: PlayableResult['can'] = [], almost: PlayableResult['almost'] = [], unlock: Record<string, number> = {};
  songs.forEach((song) => {
    const chords = songChordList(song);
    if (chords.length < 2) return;
    for (let capo = 0; capo <= 7; capo++) {
      const shapes = chords.map((c) => transposeChord(c, -capo));
      if (shapes.every((c) => chordIsKnown(c, known, st.playableSimplify))) { can.push({ song, capo, n: chords.length }); return; }
    }
    const missing = [...new Set(chords.filter((c) => !chordIsKnown(c, known, st.playableSimplify)).map((c) => (st.playableSimplify ? chordCore(c).triad : chordCore(c).seven)))];
    if (missing.length === 1) { almost.push({ song, missing: missing[0]! }); unlock[missing[0]!] = (unlock[missing[0]!] || 0) + 1; }
  });
  can.sort((a, b) => a.capo - b.capo || String(a.song.title).localeCompare(String(b.song.title)));
  const nextChords = Object.entries(unlock).sort((a, b) => b[1] - a[1]).slice(0, 3);
  return { can, almost, nextChords };
}
