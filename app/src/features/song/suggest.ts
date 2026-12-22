// Sugerencias de ritmo y arpegio según las etiquetas de la canción (función nueva de Trasteo 3.0, pedida por el
// usuario: «que la app sugiera arpegios o ritmos según la etiqueta; por ejemplo, rumba te proponga un arpegio y un
// ritmo, dentro de la canción»). Solo usa la biblioteca de ritmos de Aprende y los arpegios del diccionario.
import { RHYTHM_LIBRARY, type Rhythm } from '../learn/rhythms';
import { RHYTHM_ARPEGGIOS, type RhythmArpeggio } from '../../music/arpeggioData';

/** Palabra clave (sin tildes, minúsculas) → [id de ritmo, id de arpegio]. Las más concretas van primero. */
export const STYLE_RULES: [string[], string, string][] = [
  [['rumba', 'rumbita', 'rumbera'], 'rumba', 'rumba-arpegio'],
  [['tangos'], 'tangos', 'tangos-arp'],
  [['sevillana'], 'sevillanas', 'flamenco-pami'],
  [['buleria'], 'buleria', 'alzapua'],
  [['solea'], 'solea', 'tremolo'],
  [['alegria'], 'alegrias', 'flamenco-pami'],
  [['seguiriya', 'siguiriya'], 'seguiriya', 'flamenco-pami'],
  [['guajira'], 'guajira', 'flamenco-pami'],
  [['flamenc'], 'rumba', 'flamenco-pami'],
  [['bolero'], 'bolero', 'bolero-arp'],
  [['bachata'], 'bachata', 'bachata-requinto'],
  [['salsa', 'son cubano', 'cubana', 'cubano', 'trova'], 'son', 'guajeo'],
  [['merengue'], 'merengue', 'tresillo'],
  [['cumbia'], 'cumbia', 'tresillo'],
  [['chacarera'], 'chacarera', 'chacarera-arp'],
  [['zamba', 'folklore', 'folclore'], 'zamba', 'zamba-arp'],
  [['huayno'], 'huayno', 'huayno-arp'],
  [['samba'], 'samba', 'samba-violao'],
  [['bossa'], 'bossa', 'bossa-nova'],
  [['milonga'], 'milonga', 'bajo-cantabile'],
  [['tango', 'habanera'], 'tango', 'bajo-cantabile'],
  [['reggaeton', 'dembow', 'urbano', 'urbana'], 'dembow', 'pop-moderno'],
  [['reggae'], 'reggae', 'agudas'],
  [['ska'], 'ska', 'agudas'],
  [['funk'], 'funk', 'pinza-16'],
  [['jazz', 'swing'], 'charleston', 'jazz-comping'],
  [['blues'], 'shuffle', 'blues-shuffle'],
  [['soul', 'rnb', 'r&b', 'gospel'], 'baladasoul', 'balada-68'],
  [['punk'], 'poppunk', 'agudas'],
  [['power ballad', 'balada rock'], 'powerballad', 'cascada'],
  [['vals', 'waltz'], 'vals', 'vals-34'],
  [['6/8', '12/8'], 'balada68', 'balada-68'],
  [['country', 'folk', 'americana', 'cantautor'], 'country', 'pop-fingerpicking'],
  [['balada latina', 'latina', 'latino'], 'baladalatina', 'bolero-arp'],
  [['balada', 'lenta', 'romantica'], 'baladalenta', 'balada-44'],
  [['rock', 'heavy', 'grunge'], 'rock', 'cascada'],
  [['pop', 'indie'], 'universal', 'pop-moderno'],
];

/** Cuando ninguna etiqueta encaja: el rasgueo universal y el primer arpegio. */
export const DEFAULT_SUGGESTION: [string, string] = ['universal', 'pima'];

export const normalizeTag = (t: string): string =>
  String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/^#/, '').replace(/[-_]+/g, ' ').trim();

export interface Suggestion { rhythm: Rhythm; arpeggio: RhythmArpeggio; /** Etiqueta que la ha decidido, o null si es la general. */ tag: string | null }

export function suggestForTags(tags: readonly string[]): Suggestion {
  const norm = tags.map((t) => [t, normalizeTag(t)] as const);
  for (const [keys, rid, aid] of STYLE_RULES) {
    const hit = norm.find(([, n]) => keys.some((k) => n === k || n.includes(k)));
    if (hit) return build(rid, aid, hit[0]);
  }
  return build(DEFAULT_SUGGESTION[0], DEFAULT_SUGGESTION[1], null);
}

function build(rid: string, aid: string, tag: string | null): Suggestion {
  const rhythm = RHYTHM_LIBRARY.find((r) => r.id === rid);
  const arpeggio = RHYTHM_ARPEGGIOS.find((a) => a.id === aid);
  if (!rhythm || !arpeggio) throw new Error(`Sugerencia sin datos: ${rid} / ${aid}`);
  return { rhythm, arpeggio, tag };
}

/** El ritmo con los acordes de la canción (hasta 4, en orden de aparición) en lugar de los de su ejemplo. */
export function rhythmWithSongChords(r: Rhythm, songChords: readonly string[]): Rhythm {
  // Todos los acordes de la canción en su orden (sin repetir el mismo acorde dos compases seguidos).
  const bars = songChords.filter((c, i, a) => c && c !== a[i - 1]);
  return bars.length ? { ...r, harm: undefined, bars } : r;
}
