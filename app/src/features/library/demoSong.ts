// Canción de prueba de la app actual (letra original de Trasteo), siempre disponible aunque el catálogo no cargue.
import type { Song } from '../../data/types';

const DEMO_SONG_CONTENT = `Intro:
[Am] [G] [F] [E7]

Estrofa 1:
[Am]Bajo la farola [G]de la calle del puerto
[F]suena una guitarra [E7]con el último aliento
[Am]cuento los compases [G]que me quedan por andar
[F]y en cada acorde [E7]vuelvo a respirar

Estribillo:
[C]Trastea, trastea, [G]que la noche es nuestra
[Am]tres acordes y un [F]sueño en la maleta
[C]trastea, trastea, [G]que no pare el pulso
[F]que el ritmo nos [E7]lleve hasta el [Am]rumbo

Estrofa 2:
[Am]Cejilla en el segundo, [G]las uñas desgastadas
[F]el metrónomo late [E7]como late el alma
[Am]si me equivoco [G]vuelvo a empezar
[F]que la música [E7]sabe esperar

Puente:
[Dm7]Sube la marea, [G7]baja la [Cmaj7]canción
[F]y en el silencio [E7]vuelve el corazón

Estribillo final:
[C]Trastea, trastea, [G]que la noche es nuestra
[Am]tres acordes y un [F]sueño en la maleta
[C]trastea, trastea, [G]que no pare el pulso
[F]que el ritmo nos [E7]lleve hasta el [Am]rumbo

Final:
[Am] [G] [F] [E7] [Am]`;

export const DEMO_SONG_ID = 'demo-trasteo';

export function buildDemoSong(): Song {
  return {
    id: DEMO_SONG_ID, slug: DEMO_SONG_ID, url: '', title: 'Canción de prueba', artist: 'Trasteo', submittedBy: '', submittedById: null,
    key: 'Am', content: DEMO_SONG_CONTENT, tags: ['demo'], isDemo: true,
    versions: [{ id: 'v-1', label: 'Original', key: 'Am', content: DEMO_SONG_CONTENT, votes: {} }],
  };
}
