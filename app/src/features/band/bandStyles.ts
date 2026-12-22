// Estilos de la Banda: copia exacta de BAND_STYLES de la app clásica (index.html).
// Cada patrón es una cadena de pasos (1/16, o 1/12 en el shuffle): 'x' golpe; en el bajo R raíz, 3/5/6/7/8
// grados y A nota de aproximación; en la guitarra D/U rasgueo abajo/arriba, X apagado, P pulgar.
export interface BandDrums { k?: string; s?: string; rim?: string; h?: string; ho?: string; ride?: string; clap?: string; cajB?: string; cajS?: string; shaker?: string; guiro?: string }
export interface BandStyle {
  name: string; bpm: number; beats: number; sub: number; swing: number; percussion?: 'cajon' | 'guiro';
  drums: BandDrums; chorusDrums?: BandDrums; bass: string;
  gtr: { mode: 'strum' | 'power' | 'arp' | 'skank' | 'funk' | 'boogie' | 'bossa'; pat: string };
  keys: { mode: 'pad' | 'organ' | 'rhodes' | 'stab' | 'bubble' | 'none' };
}
export const FREE_BAND_STYLES = ['pop', 'rock', 'ballad'];
/** Orden del desplegable de la clásica. */
export const BAND_STYLE_ORDER = ['pop', 'rock', 'ballad', 'country', 'rnb', 'funk', 'blues', 'reggae', 'rumba', 'cumbia', 'bossa', 'waltz'];
/** Los 12 instrumentos de la Banda, todos con sonidos grabados CC0 (public/audio/LICENSE-band.txt). */
export type Stem = 'drums' | 'cajon' | 'congas' | 'perc' | 'bass' | 'guitar' | 'nylon' | 'electric' | 'piano' | 'epiano' | 'vibes' | 'harmonica' | 'sax';
export const STEMS: { id: Stem; label: string; icon: string }[] = [
  { id: 'drums', label: 'Batería', icon: 'fa-drum' },
  { id: 'cajon', label: 'Cajón', icon: 'fa-box' },
  { id: 'congas', label: 'Congas', icon: 'fa-drum-steelpan' },
  { id: 'perc', label: 'Percusión', icon: 'fa-bell' },
  { id: 'bass', label: 'Bajo', icon: 'fa-wave-square' },
  { id: 'guitar', label: 'Guitarra acústica', icon: 'fa-guitar' },
  { id: 'nylon', label: 'Guitarra española', icon: 'fa-guitar' },
  { id: 'electric', label: 'Guitarra eléctrica', icon: 'fa-bolt' },
  { id: 'piano', label: 'Piano', icon: 'fa-music' },
  { id: 'epiano', label: 'Piano eléctrico', icon: 'fa-keyboard' },
  { id: 'vibes', label: 'Vibráfono', icon: 'fa-bars-staggered' },
  { id: 'harmonica', label: 'Armónica', icon: 'fa-wind' },
  { id: 'sax', label: 'Saxo', icon: 'fa-microphone-lines' },
];
/** Instrumentos que suenan al elegir cada estilo (el usuario puede encender o apagar cualquiera). */
export const STYLE_STEMS: Record<string, Stem[]> = {
  pop: ['drums', 'perc', 'bass', 'guitar', 'piano'],
  rock: ['drums', 'bass', 'electric', 'epiano'],
  ballad: ['drums', 'bass', 'guitar', 'piano', 'vibes'],
  country: ['drums', 'perc', 'bass', 'guitar', 'harmonica'],
  rnb: ['drums', 'perc', 'bass', 'epiano', 'sax'],
  funk: ['drums', 'perc', 'bass', 'electric', 'epiano', 'sax'],
  blues: ['drums', 'bass', 'electric', 'piano', 'harmonica'],
  reggae: ['drums', 'perc', 'bass', 'guitar', 'epiano'],
  rumba: ['cajon', 'perc', 'bass', 'nylon'],
  cumbia: ['congas', 'perc', 'bass', 'guitar', 'piano'],
  bossa: ['drums', 'perc', 'bass', 'nylon', 'epiano', 'vibes'],
  waltz: ['drums', 'bass', 'guitar', 'piano'],
};
export const stemsFor = (style: string): Record<Stem, boolean> => {
  const on = new Set(STYLE_STEMS[style] ?? STYLE_STEMS.pop!);
  return Object.fromEntries(STEMS.map((s) => [s.id, on.has(s.id)])) as Record<Stem, boolean>;
};
export const BAND_SPEEDS = [0.5, 0.75, 1, 1.25];

export const BAND_STYLES: Record<string, BandStyle> = {
    pop: { name: 'Pop', bpm: 96, beats: 4, sub: 4, swing: 0,
        drums: { k: 'x-------x-x-----', s: '----x-------x---', h: 'x-x-x-x-x-x-x-x-', ho: '', ride: '' },
        chorusDrums: { k: 'x-------x-x-----', s: '----x-------x---', h: '', ho: 'x-x-x-x-x-x-x-x-' },
        bass: 'R-----R-5---R-A-', gtr: { mode: 'strum', pat: 'D---D-U---U-D-U-' }, keys: { mode: 'pad' } },
    rock: { name: 'Rock', bpm: 120, beats: 4, sub: 4, swing: 0,
        drums: { k: 'x-----x-x-------', s: '----x-------x---', h: 'x-x-x-x-x-x-x-x-' },
        chorusDrums: { k: 'x-----x-x-x-----', s: '----x-------x---', ho: '', ride: 'x-x-x-x-x-x-x-x-' },
        bass: 'R-R-R-R-R-R-R-R-', gtr: { mode: 'power', pat: 'D-D-D-D-D-D-D-D-' }, keys: { mode: 'organ' } },
    ballad: { name: 'Balada', bpm: 70, beats: 4, sub: 4, swing: 0,
        drums: { k: 'x---------x-----', s: '', rim: '----x-------x---', h: 'x-x-x-x-x-x-x-x-' },
        chorusDrums: { k: 'x-------x-x-----', s: '----x-------x---', h: 'x-x-x-x-x-x-x-x-' },
        bass: 'R-------5-------', gtr: { mode: 'arp', pat: 'R-3-5-8-3-5-8-5-' }, keys: { mode: 'pad' } },
    rumba: { name: 'Rumba flamenca', bpm: 100, beats: 4, sub: 4, swing: 0, percussion: 'cajon',
        drums: { cajB: 'x-----x-x-----x-', cajS: '----x-------x---', shaker: 'xxxxxxxxxxxxxxxx' },
        chorusDrums: { cajB: 'x-----x-x-----x-', cajS: '----x--x----x--x', shaker: 'xxxxxxxxxxxxxxxx', clap: '----x-------x---' },
        bass: 'R-----5-R-----5-', gtr: { mode: 'strum', pat: 'D-U-X-U-D-U-X-U-' }, keys: { mode: 'none' } },
    reggae: { name: 'Reggae', bpm: 76, beats: 4, sub: 4, swing: 0.12,
        drums: { k: '--------x-------', s: '', rim: '--------x-------', h: 'x-x-x-x-x-x-x-x-' },
        chorusDrums: { k: '--------x-------', s: '--------x-------', h: 'x-xxx-xxx-xxx-xx' },
        bass: 'R--R--5-----R-3-', gtr: { mode: 'skank', pat: '----X-------X---' }, keys: { mode: 'bubble' } },
    funk: { name: 'Funk', bpm: 96, beats: 4, sub: 4, swing: 0.08,
        drums: { k: 'x-----x---x--x--', s: '----x--x-x--x---', h: 'xxxxxxxxxxxxxxxx' },
        chorusDrums: { k: 'x-----x---x--x--', s: '----x--x-x--x--x', h: 'xxxxxxxxxxxxxxxx', ho: '------x-------x-' },
        bass: 'R--8--R-7--R-5R-', gtr: { mode: 'funk', pat: 'DXUXXUDUXUDXDXUX' }, keys: { mode: 'stab' } },
    blues: { name: 'Blues shuffle', bpm: 80, beats: 4, sub: 3, swing: 0,
        drums: { k: 'x-----x-----', s: '---x-----x--', ride: 'x-xx-xx-xx-x' },
        chorusDrums: { k: 'x-----x-----', s: '---x-----x--', ride: 'x-xx-xx-xx-x', ho: '---x-----x--' },
        bass: 'R-3-5-6-8-6-', gtr: { mode: 'boogie', pat: 'D-DD-DD-DD-D' }, keys: { mode: 'organ' } },
    bossa: { name: 'Bossa nova', bpm: 120, beats: 4, sub: 4, swing: 0,
        drums: { k: 'x--xx--xx--xx--x', rim: 'x--x--x---x--x--', h: 'xxxxxxxxxxxxxxxx', s: '' },
        chorusDrums: { k: 'x--xx--xx--xx--x', rim: 'x--x--x---x--x--', shaker: 'xxxxxxxxxxxxxxxx' },
        bass: 'R-----5-5-----R-', gtr: { mode: 'bossa', pat: 'P--U--P-P-U--U--' }, keys: { mode: 'rhodes' } },
    country: { name: 'Country / Folk', bpm: 108, beats: 4, sub: 4, swing: 0,
        drums: { k: 'x-------x-------', s: '----x-------x---', h: 'x-x-x-x-x-x-x-x-' },
        chorusDrums: { k: 'x-------x-x-----', s: '----x-------x---', h: 'x-x-x-x-x-x-x-x-', shaker: 'xxxxxxxxxxxxxxxx' },
        bass: 'R-------5-------', gtr: { mode: 'strum', pat: 'P---D-U-P---D-U-' }, keys: { mode: 'none' } },
    cumbia: { name: 'Cumbia', bpm: 92, beats: 4, sub: 4, swing: 0, percussion: 'guiro',
        drums: { k: 'x-------x-------', s: '----x-------x---', guiro: 'x-xxx-xxx-xxx-xx' },
        chorusDrums: { k: 'x-------x-------', s: '----x-------x---', guiro: 'x-xxx-xxx-xxx-xx', ho: '--x---x---x---x-' },
        bass: 'R-----5-R-----5-', gtr: { mode: 'skank', pat: 'X-U-X-U-X-U-X-U-' }, keys: { mode: 'stab' } },
    waltz: { name: 'Vals 3/4', bpm: 96, beats: 3, sub: 4, swing: 0,
        drums: { k: 'x-----------', s: '', rim: '----x---x---', h: 'x---x---x---' },
        chorusDrums: { k: 'x-----------', s: '----x---x---', h: 'x-x-x-x-x-x-' },
        bass: 'R-----------', gtr: { mode: 'strum', pat: '----D---D---' }, keys: { mode: 'pad' } },
    rnb: { name: 'Soul / R&B', bpm: 84, beats: 4, sub: 4, swing: 0.14,
        drums: { k: 'x------x--x-----', s: '----x-------x---', h: 'x-x-x-x-x-x-x-x-' },
        chorusDrums: { k: 'x------x--x--x--', s: '----x-------x---', h: 'x-xxx-x-x-xxx-x-', clap: '----x-------x---' },
        bass: 'R------8--5---A-', gtr: { mode: 'arp', pat: '--3---5---3---8-' }, keys: { mode: 'rhodes' } }
};

// ---- Patrones de guitarra tomados de Aprende › Ritmos ----
import { RHYTHM_LIBRARY, RHYTHM_VARIATIONS } from '../learn/rhythmData';

/** Ritmo de Aprende que usa la guitarra de cada estilo de la Banda. */
export const BAND_RHYTHM: Record<string, string> = {
  pop: 'universal', rock: 'rock', ballad: 'baladalenta', rumba: 'rumba', reggae: 'reggae', funk: 'funk',
  blues: 'shuffle', bossa: 'bossa', country: 'country', cumbia: 'cumbia', waltz: 'vals', rnb: 'soul',
};

/** Nombres de las variaciones (0 = Básico) del ritmo de un estilo, como en Ritmos. */
export function bandRhythmVariations(style: string): string[] {
  const id = BAND_RHYTHM[style]; if (!id) return [];
  return ['Básico', ...(RHYTHM_VARIATIONS[id] ?? []).map((v) => v[0])];
}

const cache = new Map<string, { pat: string; acc: Set<number>; mode: BandStyle['gtr']['mode'] } | null>();
/** El rasgueo del ritmo de Ritmos llevado a la rejilla de la Banda (mismo compás; cada paso del ritmo cae en
 *  su paso de la Banda y el resto queda en silencio). null si el estilo no tiene ritmo o no encaja. */
export function bandRhythmPattern(style: string, variation = 0): { pat: string; acc: Set<number>; mode: BandStyle['gtr']['mode'] } | null {
  const key = style + ':' + variation;
  if (cache.has(key)) return cache.get(key)!;
  const S = BAND_STYLES[style]; const r = RHYTHM_LIBRARY.find((x) => x.id === BAND_RHYTHM[style]);
  let out: { pat: string; acc: Set<number>; mode: BandStyle['gtr']['mode'] } | null = null;
  if (S && r && r.beats === S.beats && S.sub % r.sub === 0) {
    const strum = (variation ? RHYTHM_VARIATIONS[r.id]?.[variation - 1]?.[1] : undefined) ?? r.strum;
    const f = S.sub / r.sub;
    const pat = Array.from({ length: S.beats * S.sub }, (_, i) => (i % f === 0 ? strum[i / f] ?? '-' : '-')).join('');
    // Rock con su sonido de quintas, funk con su rasgueo apagado y reggae/cumbia con su golpe corto; el resto, rasgueo.
    const mode = S.gtr.mode === 'power' || S.gtr.mode === 'funk' || S.gtr.mode === 'skank' ? S.gtr.mode : 'strum';
    out = { pat, acc: new Set(r.accents.map((a) => a * f)), mode };
  }
  cache.set(key, out); return out;
}
