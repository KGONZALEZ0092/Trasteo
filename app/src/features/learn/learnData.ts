// Datos de «Aprende», copiados literalmente de index.html con scripts/extract-learn.cjs (no se reescriben a mano):
// LESSONS (español), LESSONS_EN (inglés, para los demás idiomas), LEARN_PATH, LEVEL_OPTIONS y el entrenador de oído.
export interface LessonBoard { from?: number; to?: number; pcs?: number[]; strings?: number[]; root?: number; onlyFrets?: number[]; marksOpen?: boolean; custom?: { s: number; f: number; role: string }[]; capoAt?: number }
export interface Lesson {
  id: string; title: string; icon: string; body: string[]; board?: LessonBoard;
  listen?: { label: string; interval: number }[]; listenChords?: { label: string; chord: string }[];
  listenScale?: { root: string; steps: number[]; octave?: number }; progressions?: { label: string; chords: string[] }[];
  quiz: { q: string; options: string[]; answer: number; explain: string }; mic: { type: 'note' | 'chord'; target: string; label: string };
  /** Lección nueva de la v3 (la app clásica no la tiene). */
  v3?: boolean;
  /** Botones para oír técnicas de punteo (v3). */
  techniques?: { label: string; kind: 'hammer' | 'pull' | 'slide' | 'bend' | 'vibrato' }[];
}
export interface LessonEn { techniques?: string[]; title: string; body: string[]; quiz: { q: string; options: string[]; explain: string }; mic: string; listen?: string[]; listenChords?: string[] }
export type PathNodeType = 'lesson' | 'salto' | 'mastil' | 'ear' | 'eco' | 'dosmanos';
export interface PathNodeDef { id: string; type: PathNodeType; ref: string; label: string; diff?: string; /** Paso nuevo de la v3. */ v3?: boolean }
export interface PathUnit { title: string; icon: string; nodes: PathNodeDef[] }
export type EarMode = 'intervals' | 'chords' | 'degrees';

export const LESSONS: Lesson[] = [
    {
        id: 'notas', title: 'Las 12 notas y los trastes', icon: 'fa-music',
        body: [
            'En la música occidental solo hay <b>12 notas</b>, y se repiten una y otra vez más agudas o más graves.',
            'Siete tienen nombre propio: <b>Do, Re, Mi, Fa, Sol, La y Si</b> (en inglés C, D, E, F, G, A, B). Las otras cinco son las que quedan entre medias y se escriben con sostenido (#, medio tono más agudo) o bemol (b, medio tono más grave): Do# es lo mismo que Reb.',
            'En la guitarra, <b>cada traste es medio tono</b> (un semitono). Ojo con una trampa: entre <b>Mi y Fa</b> y entre <b>Si y Do</b> no hay nota intermedia; están pegadas, a un solo traste.',
            'Aquí tienes las notas naturales en la 6ª cuerda (la más gruesa). Toca cualquier casilla para oírla.'
        ],
        board: { from: 0, to: 12, pcs: [0, 2, 4, 5, 7, 9, 11], strings: [0] },
        quiz: { q: 'En la 6ª cuerda, ¿qué nota suena en el traste 3?', options: ['Fa', 'Sol', 'La'], answer: 1, explain: 'La cuerda al aire es Mi. Traste 1 = Fa, traste 2 = Fa#, traste 3 = Sol.' },
        mic: { type: 'note', target: 'G', label: 'Toca un Sol: 6ª cuerda, traste 3' }
    },
    {
        id: 'cifrado', v3: true, title: 'El cifrado americano: C, Am, G7…', icon: 'fa-font',
        body: [
            'En los cancioneros los acordes casi nunca se escriben «Do mayor» o «La menor», sino con <b>letras</b>: es el <b>cifrado americano</b>, y es el que usa Trasteo.',
            'Cada nota tiene su letra: <b>C = Do, D = Re, E = Mi, F = Fa, G = Sol, A = La, B = Si</b>. Truco: empieza en <b>A = La</b> y sigue el abecedario (A La, B Si, C Do, D Re, E Mi, F Fa, G Sol).',
            'La letra sola es el acorde <b>mayor</b>: <b>C</b> = Do mayor, <b>F</b> = Fa mayor, <b>G</b> = Sol mayor. Una <b>m</b> detrás lo hace <b>menor</b>: <b>Cm</b> = Do menor, <b>Am</b> = La menor, <b>Em</b> = Mi menor.',
            'Sostenidos y bemoles van pegados a la letra: <b>F#</b> = Fa sostenido mayor, <b>F#m</b> = Fa sostenido menor, <b>Bb</b> = Si bemol mayor.',
            'Lo que va después añade notas al acorde: <b>G7</b> = Sol séptima, <b>Cmaj7</b> = Do séptima mayor, <b>Am7</b> = La menor séptima, <b>Dsus4</b> = Re con cuarta suspendida, <b>Cdim</b> = Do disminuido, <b>Caug</b> = Do aumentado.',
            'Si ves una barra, como <b>C/G</b>, es el acorde de Do mayor con <b>Sol en el bajo</b>: tocas Do pero la nota más grave es Sol.',
            'Si prefieres leer Do, Re, Mi, en cualquier canción puedes cambiar entre «C D E» y «Do Re Mi». Escucha la diferencia entre mayor, menor y séptima:'
        ],
        listenChords: [{ label: 'C (Do mayor)', chord: 'C' }, { label: 'Cm (Do menor)', chord: 'Cm' }, { label: 'G7 (Sol séptima)', chord: 'G7' }, { label: 'Am (La menor)', chord: 'Am' }],
        quiz: { q: '¿Qué acorde es «Dm»?', options: ['Re mayor', 'Re menor', 'Mi menor'], answer: 1, explain: 'D es Re, y la «m» lo hace menor: Dm = Re menor.' },
        mic: { type: 'chord', target: 'G', label: 'Toca un G (Sol mayor)' }
    },
    {
        id: 'cuerdas', title: 'Las seis cuerdas al aire', icon: 'fa-grip-lines',
        body: [
            'Afinada de forma estándar, la guitarra al aire suena, de la más gruesa a la más fina: <b>Mi – La – Re – Sol – Si – Mi</b>.',
            'Las cuerdas se cuentan al revés de lo que parece: la <b>1ª es la más fina</b> (Mi agudo) y la <b>6ª la más gruesa</b> (Mi grave).',
            'Un truco para recordarlas: <i>«Mi Loro Reza Solo Si Madruga»</i>. Cada palabra empieza como la cuerda.',
            'Saber las cuerdas al aire es el punto de partida para encontrar cualquier nota: solo hay que ir contando trastes desde ahí.'
        ],
        board: { from: 0, to: 5, marksOpen: true },
        quiz: { q: '¿Qué número tiene la cuerda que suena Re al aire?', options: ['3ª', '4ª', '5ª'], answer: 1, explain: 'De la 6ª a la 1ª: Mi (6ª), La (5ª), Re (4ª), Sol (3ª), Si (2ª), Mi (1ª).' },
        mic: { type: 'note', target: 'A', label: 'Toca la 5ª cuerda al aire (La)' }
    },
    {
        id: 'octavas', title: 'La misma nota en otra cuerda', icon: 'fa-clone',
        body: [
            'Cuando subes <b>12 trastes</b> por una cuerda vuelves a la misma nota, una <b>octava</b> más aguda.',
            'Hay un atajo más cómodo: la <b>forma de octava</b>. Desde una nota en la 6ª o la 5ª cuerda, baja <b>dos cuerdas</b> hacia el suelo y sube <b>dos trastes</b>: ahí está la misma nota.',
            'Si al bajar esas dos cuerdas pasas por la 2ª cuerda (la de Si), súbela <b>tres trastes</b> en vez de dos, porque esa cuerda está afinada un poco distinta.',
            'Abajo ves todos los Do entre el traste 0 y el 12. Fíjate en cómo se repite el dibujo.'
        ],
        board: { from: 0, to: 12, pcs: [0], root: 0 },
        quiz: { q: 'Tocas Do en la 5ª cuerda, traste 3. ¿Dónde está la misma nota una octava más aguda con la forma de octava?', options: ['3ª cuerda, traste 5', '4ª cuerda, traste 3', '6ª cuerda, traste 5'], answer: 0, explain: 'Dos cuerdas hacia abajo (de la 5ª a la 3ª) y dos trastes más arriba (del 3 al 5).' },
        mic: { type: 'note', target: 'C', label: 'Toca un Do en cualquier sitio del mástil' }
    },
    {
        id: 'intervalos', title: 'Distancias entre notas (intervalos)', icon: 'fa-ruler-horizontal',
        body: [
            'La distancia entre dos notas se llama <b>intervalo</b> y se mide en semitonos, es decir, en trastes.',
            '<b>Semitono</b> = 1 traste. <b>Tono</b> = 2 trastes. A partir de ahí hay tres distancias que vas a usar siempre: la <b>tercera menor</b> (3 trastes), la <b>tercera mayor</b> (4 trastes) y la <b>quinta</b> (7 trastes).',
            'La quinta tiene un dibujo muy fácil en la guitarra: la nota en la cuerda de al lado (más fina), <b>dos trastes más arriba</b>. Esa pareja de notas es el famoso <b>acorde de quinta</b> del rock.',
            'Escucha cada intervalo con los botones y fíjate en su color: la tercera menor suena más triste y la mayor más alegre.'
        ],
        board: { from: 3, to: 9, custom: [{ s: 0, f: 5, role: 'R' }, { s: 1, f: 7, role: '5' }, { s: 2, f: 7, role: 'R' }] },
        listen: [{ label: '3ª menor', interval: 3 }, { label: '3ª mayor', interval: 4 }, { label: 'Quinta', interval: 7 }],
        quiz: { q: '¿Cuántos trastes hay en una quinta?', options: ['5', '7', '4'], answer: 1, explain: 'La quinta son 7 semitonos: por ejemplo, de La (6ª cuerda, traste 5) a Mi (5ª cuerda, traste 7).' },
        mic: { type: 'note', target: 'E', label: 'Toca la quinta de La: un Mi (5ª cuerda, traste 7)' }
    },
    {
        id: 'acordes', title: 'Cómo se forma un acorde', icon: 'fa-layer-group',
        body: [
            'Un acorde básico (una <b>tríada</b>) son tres notas: la <b>raíz</b>, que le da nombre, su <b>tercera</b> y su <b>quinta</b>.',
            '<b>Acorde mayor</b>: raíz + 4 semitonos + 3 semitonos. Do mayor = <b>Do – Mi – Sol</b>.',
            '<b>Acorde menor</b>: raíz + 3 semitonos + 4 semitonos. Do menor = <b>Do – Mib – Sol</b>. Solo cambia una nota, la tercera, y con eso pasa de sonar alegre a sonar triste.',
            'Abajo tienes el Do mayor abierto con cada nota coloreada según su función: raíz, tercera y quinta. Aunque toques cinco cuerdas, solo hay esas tres notas repetidas.'
        ],
        board: { from: 0, to: 4, custom: [{ s: 1, f: 3, role: 'R' }, { s: 2, f: 2, role: '3' }, { s: 3, f: 0, role: '5' }, { s: 4, f: 1, role: 'R' }, { s: 5, f: 0, role: '3' }] },
        listenChords: [{ label: 'Do mayor', chord: 'C' }, { label: 'Do menor', chord: 'Cm' }],
        quiz: { q: '¿Qué nota cambia entre Do mayor y Do menor?', options: ['La raíz (Do)', 'La tercera (Mi)', 'La quinta (Sol)'], answer: 1, explain: 'La tercera baja medio tono: Mi pasa a Mib. La raíz y la quinta no se mueven.' },
        mic: { type: 'chord', target: 'C', label: 'Toca un acorde de Do mayor' }
    },
    {
        id: 'tonalidad', title: 'La escala mayor y sus acordes', icon: 'fa-stairs',
        body: [
            'La <b>escala mayor</b> sigue siempre la misma receta de distancias: <b>tono, tono, semitono, tono, tono, tono, semitono</b>. Desde Do: Do, Re, Mi, Fa, Sol, La, Si.',
            'Si construyes una tríada sobre cada nota usando solo notas de esa escala, salen los <b>acordes de la tonalidad</b>. En Do: <b>Do, Rem, Mim, Fa, Sol, Lam y Si°</b>.',
            'Se numeran con números romanos: I, ii, iii, IV, V, vi, vii°. Las mayúsculas son mayores y las minúsculas, menores.',
            'Por eso Do, Fa y Sol (I, IV y V) suenan tan bien juntos: los tres salen de la misma escala. Y la numeración vale para cualquier tono: en Sol, el IV es Do.'
        ],
        board: { from: 0, to: 5, pcs: [0, 2, 4, 5, 7, 9, 11], root: 0 },
        listenScale: { root: 'C', steps: [0, 2, 4, 5, 7, 9, 11, 12] },
        quiz: { q: 'En la tonalidad de Sol mayor, ¿cuál es el acorde IV?', options: ['Do', 'Re', 'Mi menor'], answer: 0, explain: 'La escala de Sol es Sol, La, Si, Do, Re, Mi, Fa#. El cuarto grado es Do, y su acorde es mayor.' },
        mic: { type: 'chord', target: 'G', label: 'Toca el acorde I de Sol: Sol mayor' }
    },
    {
        id: 'progresiones', title: 'Progresiones que están en todas partes', icon: 'fa-route',
        body: [
            'Muchísimas canciones usan las mismas pocas combinaciones de grados. Si las reconoces, aprenderás canciones nuevas en minutos.',
            '<b>I – V – vi – IV</b>: la más usada en pop. En Do: Do, Sol, Lam, Fa.',
            '<b>I – IV – V</b>: la base del rock y del blues. En Do: Do, Fa, Sol.',
            '<b>ii – V – I</b>: el corazón del jazz y la bossa. En Do: Rem, Sol, Do.',
            'Piensa en números y no en nombres: así puedes llevar cualquier progresión a otro tono. Prueba también el Círculo de Quintas de Trasteo para verlo en acción.'
        ],
        progressions: [{ label: 'I–V–vi–IV', chords: ['C', 'G', 'Am', 'F'] }, { label: 'I–IV–V', chords: ['C', 'F', 'G', 'C'] }, { label: 'ii–V–I', chords: ['Dm7', 'G7', 'Cmaj7', 'Cmaj7'] }],
        quiz: { q: 'La progresión I – V – vi – IV en Sol mayor es…', options: ['Sol, Re, Mim, Do', 'Sol, Do, Re, Mim', 'Sol, Mim, Do, Re'], answer: 0, explain: 'En Sol: I = Sol, V = Re, vi = Mi menor, IV = Do.' },
        mic: { type: 'chord', target: 'Am', label: 'Toca el vi de Do: La menor' }
    },
    {
        id: 'cejilla', title: 'La cejilla y cambiar de tono', icon: 'fa-arrows-up-down',
        body: [
            'La <b>cejilla</b> (capo) acorta todas las cuerdas a la vez: cada traste que la subes, todo suena <b>medio tono más agudo</b>.',
            'Así separas dos cosas: la <b>forma</b> que hace tu mano y el <b>sonido</b> real. Con la cejilla en el 2, la forma de Sol suena La.',
            'Es el truco para tocar en el tono de un cantante sin aprender acordes difíciles. El botón <b>Fácil</b> de cada canción en Trasteo hace esta cuenta por ti y te dice dónde ponerla.',
            'La cuenta es sencilla: sonido = forma + traste de la cejilla.'
        ],
        board: { from: 0, to: 5, custom: [{ s: 0, f: 2, role: 'R' }, { s: 1, f: 2, role: 'R' }, { s: 2, f: 2, role: 'R' }, { s: 3, f: 2, role: 'R' }, { s: 4, f: 2, role: 'R' }, { s: 5, f: 2, role: 'R' }], capoAt: 2 },
        quiz: { q: 'Haces la forma de Re con la cejilla en el traste 2. ¿Qué acorde suena?', options: ['Mi', 'Re#', 'Fa#'], answer: 0, explain: 'Re + 2 semitonos = Mi.' },
        mic: { type: 'chord', target: 'D', label: 'Sin cejilla, toca un Re mayor' }
    },
    {
        id: 'barre', v3: true, title: 'La cejilla con el dedo: acordes con barra', icon: 'fa-hand-back-fist',
        body: [
            'Además de la cejilla de metal, el <b>dedo índice</b> puede hacer de cejilla: lo apoyas estirado sobre <b>todas las cuerdas</b> de un traste y el resto de dedos hace la forma del acorde. Son los <b>acordes con cejilla</b> (o con barra), como <b>F</b>, <b>Bm</b> o <b>F#m</b>.',
            '<b>Cómo colocar el índice:</b> justo detrás del traste (no encima ni en medio), recto y algo girado hacia el lado del <b>hueso</b>, que es más duro que la yema. La parte del dedo que cae sobre los pliegues de las falanges es la que más cuesta: muévelo un poco arriba o abajo hasta que suenen todas.',
            '<b>El pulgar</b>, detrás del mástil y a la altura del dedo medio, más o menos en el centro. Aprieta como una pinza entre pulgar e índice, pero la fuerza principal viene de <b>tirar del brazo hacia atrás</b>, no de estrujar la mano. Si la mano se cansa en un minuto, estás apretando de más.',
            '<b>Formas que se mueven:</b> la cejilla con forma de <b>Mi</b> (la nota base está en la 6ª cuerda) y con forma de <b>La</b> (base en la 5ª). F es la forma de Mi en el traste 1; Bm es la forma de Lam en el traste 2. Moviendo la misma forma por el mástil tienes todos los acordes mayores y menores.',
            '<b>Cómo practicarla:</b> pon la cejilla y toca <b>cuerda a cuerda</b>; si alguna suena apagada, ajusta el índice. Empieza en los trastes 5 al 7, donde cuesta menos, y baja poco a poco al traste 1. Descansa en cuanto notes dolor.',
            '<b>Media cejilla:</b> si aún no te sale, pisa solo las cuerdas agudas con el índice (por ejemplo F con el índice en las cuerdas 1 y 2 del traste 1). Y recuerda que el botón <b>Fácil</b> de cada canción busca una versión sin cejilla.'
        ],
        board: { from: 0, to: 5, custom: [{ s: 0, f: 1, role: 'R' }, { s: 1, f: 3, role: '5' }, { s: 2, f: 3, role: 'R' }, { s: 3, f: 2, role: '3' }, { s: 4, f: 1, role: '5' }, { s: 5, f: 1, role: 'R' }] },
        listenChords: [{ label: 'F (cejilla en el 1)', chord: 'F' }, { label: 'Bm (cejilla en el 2)', chord: 'Bm' }, { label: 'F#m (cejilla en el 2)', chord: 'F#m' }, { label: 'G (forma de Mi en el 3)', chord: 'G' }],
        quiz: { q: 'Con la forma de Mi mayor con cejilla en el traste 3, ¿qué acorde suena?', options: ['F', 'G', 'A'], answer: 1, explain: 'La forma de Mi tiene la nota base en la 6ª cuerda: en el traste 3 de la 6ª está Sol (G).' },
        mic: { type: 'chord', target: 'F', label: 'Toca un F con cejilla en el traste 1' }
    },
    {
        id: 'caged', v3: true, title: 'El sistema CAGED: un acorde en todo el mástil', icon: 'fa-layer-group',
        body: [
            'Con solo <b>cinco formas abiertas</b> que ya conoces, <b>C, A, G, E y D</b>, puedes tocar cualquier acorde mayor en <b>cinco sitios distintos</b> del mástil. Sus iniciales en ese orden forman la palabra <b>CAGED</b>, que es también el orden en que aparecen al subir por el mástil.',
            '<b>La idea:</b> cada forma abierta se convierte en una forma móvil si pones una cejilla (con el dedo) en el lugar de las cuerdas al aire. La <b>forma de La</b> con cejilla en el traste 3 ya no es La: es <b>Do</b>. La <b>forma de Mi</b> con cejilla en el traste 8 también es <b>Do</b>.',
            '<b>Las cinco formas de Do, en orden:</b> forma de <b>Do</b> abierta (trastes 0 a 3) → forma de <b>La</b> (cejilla en el 3) → forma de <b>Sol</b> (trastes 5 a 8) → forma de <b>Mi</b> (cejilla en el 8) → forma de <b>Re</b> (trastes 10 a 13). Después de la forma de Re vuelve a empezar la de Do, una octava más arriba (traste 12).',
            '<b>Se encadenan:</b> cada forma comparte notas con la siguiente, así que nunca hay huecos. En el mástil de abajo están todas las notas de Do mayor (Do, Mi y Sol) desde el traste 0 hasta el 12; cada grupo de notas juntas es una de las cinco formas.',
            '<b>Para cualquier acorde:</b> busca su nota base en la 6ª cuerda (forma de Mi), en la 5ª (forma de La) o en la 4ª (forma de Re). Para Re mayor: forma de Re abierta, forma de Do en el traste 2, forma de La en el 5, forma de Sol en el 7 y forma de Mi en el 10.',
            '<b>Cómo practicarlo:</b> elige un acorde (empieza por Do) y tócalo en las cinco formas subiendo por el mástil y luego bajando. Después haz lo mismo con Sol y con Re. Las formas de Sol y de Do móviles cuestan más: de momento basta con tocar sus 3 o 4 cuerdas agudas.'
        ],
        board: { from: 0, to: 12, pcs: [0, 4, 7], root: 0 },
        listenChords: [{ label: 'C (forma de Do)', chord: 'C' }, { label: 'A (forma de La)', chord: 'A' }, { label: 'G (forma de Sol)', chord: 'G' }, { label: 'E (forma de Mi)', chord: 'E' }, { label: 'D (forma de Re)', chord: 'D' }],
        quiz: { q: 'Tocas la forma de La con cejilla en el traste 3. ¿Qué acorde suena?', options: ['A', 'C', 'G'], answer: 1, explain: 'La forma de La tiene la nota base en la 5ª cuerda: en el traste 3 de la 5ª está Do (C).' },
        mic: { type: 'chord', target: 'C', label: 'Toca un C en cualquiera de sus cinco formas' }
    },
    {
        id: 'pentatonica', title: 'La pentatónica para improvisar', icon: 'fa-wand-magic-sparkles',
        body: [
            'La <b>pentatónica</b> es una escala de solo cinco notas que casi nunca suena mal: perfecta para tus primeros solos.',
            'La <b>pentatónica de La menor</b> son <b>La, Do, Re, Mi y Sol</b>. Su dibujo más famoso, la «caja 1», empieza en el traste 5 de la 6ª cuerda.',
            'Funciona sobre La menor y también sobre Do mayor, porque son <b>relativos</b>: comparten las mismas notas.',
            'Toca la caja de abajo arriba y luego abajo, despacio. En la herramienta Escalas puedes practicarla con una nota de fondo.'
        ],
        board: { from: 4, to: 9, pcs: [9, 0, 2, 4, 7], root: 9, onlyFrets: [5, 8] },
        listenScale: { root: 'A', steps: [0, 3, 5, 7, 10, 12], octave: 2 },
        quiz: { q: '¿Qué nota NO está en la pentatónica de La menor?', options: ['Re', 'Fa', 'Sol'], answer: 1, explain: 'La pentatónica de La menor es La, Do, Re, Mi y Sol. Fa se queda fuera.' },
        mic: { type: 'note', target: 'D', label: 'Toca un Re dentro de la caja (5ª cuerda, traste 5)' }
    }
    ,{
        id: 'tecnicas', v3: true, title: 'Técnicas de punteo: hammer-on, bending…', icon: 'fa-hand',
        body: [
            'Al puntear no todas las notas se tocan con la púa. Estas técnicas hacen que la guitarra «hable» y son la base de cualquier solo. Practícalas en la 3ª cuerda (Sol), en los trastes 5 y 7, y escucha cada una con los botones.',
            '<b>Hammer-on (ligado ascendente, «h»)</b>: pulsa el traste 5 y toca la cuerda; sin volver a tocarla, deja caer otro dedo con fuerza sobre el traste 7, como un martillo. La nota sube sin púa. En tablatura: <b>5h7</b>.',
            '<b>Pull-off (ligado descendente, «p»)</b>: con los dedos en los trastes 5 y 7, toca la cuerda y retira el dedo del 7 tirando un poco de la cuerda hacia abajo, como si la pellizcaras. Suena el 5 sin púa. En tablatura: <b>7p5</b>.',
            '<b>Slide (deslizamiento, «/» o «\\»)</b>: toca el traste 5 y, sin dejar de apretar, desliza el dedo hasta el 9. Se oyen todas las notas de en medio. En tablatura: <b>5/9</b> (subiendo) o <b>9\\5</b> (bajando).',
            '<b>Bending (estirar la cuerda, «b»)</b>: toca el traste 7 y empuja la cuerda hacia arriba con dos o tres dedos juntos hasta que suene <b>un tono más aguda</b> (como el traste 9); luego suéltala despacio (release). En tablatura: <b>7b9r7</b>. Compara con el traste 9 para comprobar que llegas a la nota.',
            '<b>Vibrato (~)</b>: toca una nota y mueve la cuerda arriba y abajo muy poco y de forma regular, con el giro de la muñeca. Hace que la nota respire y dure más.',
            'Consejo: empieza despacio y que cada nota ligada suene casi tan fuerte como la tocada con púa. Con cuerdas de nailon el bending apenas funciona: es una técnica de guitarra acústica de acero o eléctrica.'
        ],
        board: { from: 4, to: 10, custom: [{ s: 3, f: 5, role: 'R' }, { s: 3, f: 7, role: '5' }, { s: 3, f: 9, role: '3' }] },
        techniques: [{ label: 'Hammer-on 5h7', kind: 'hammer' }, { label: 'Pull-off 7p5', kind: 'pull' }, { label: 'Slide 5/9', kind: 'slide' }, { label: 'Bending 7b9r7', kind: 'bend' }, { label: 'Vibrato', kind: 'vibrato' }],
        quiz: { q: '¿Qué técnica sube la nota golpeando la cuerda con otro dedo, sin púa?', options: ['Pull-off', 'Hammer-on', 'Bending'], answer: 1, explain: 'El hammer-on «martillea» un traste más agudo; el pull-off baja tirando de la cuerda y el bending la estira.' },
        mic: { type: 'note', target: 'D', label: 'Haz un hammer-on 5h7 en la 3ª cuerda: debe sonar Re' }
    }
];
export const LESSONS_EN: Record<string, LessonEn> = {
    notas: {
        title: 'The 12 notes and the frets',
        body: [
            'Western music has only <b>12 notes</b>, and they repeat over and over, higher or lower.',
            'Seven have their own name: <b>C, D, E, F, G, A and B</b> (Do, Re, Mi, Fa, Sol, La, Si in Spanish). The other five sit in between and are written with a sharp (#, a semitone higher) or a flat (b, a semitone lower): C# is the same as Db.',
            'On the guitar, <b>each fret is a semitone</b>. Watch out for one trap: between <b>E and F</b> and between <b>B and C</b> there is no note in between; they sit right next to each other, one fret apart.',
            'Here are the natural notes on string 6 (the thickest). Tap any square to hear it.'
        ],
        quiz: { q: 'On string 6, which note sounds at fret 3?', options: ['F', 'G', 'A'], explain: 'The open string is E. Fret 1 = F, fret 2 = F#, fret 3 = G.' },
        mic: 'Play a G: string 6, fret 3'
    },
    cifrado: {
        title: 'Chord symbols: C, Am, G7…',
        body: [
            'Songbooks write chords with <b>letters</b>, not names: this is the <b>chord-symbol</b> system Trasteo uses.',
            'Each note has a letter: <b>C, D, E, F, G, A, B</b> (Do, Re, Mi, Fa, Sol, La, Si in Spanish).',
            'A letter alone is a <b>major</b> chord: <b>C</b> = C major, <b>F</b> = F major. An <b>m</b> after it makes it <b>minor</b>: <b>Cm</b> = C minor, <b>Am</b> = A minor.',
            'Sharps and flats go right after the letter: <b>F#</b> = F sharp major, <b>F#m</b> = F sharp minor, <b>Bb</b> = B flat major.',
            'What follows adds notes: <b>G7</b> = G seventh, <b>Cmaj7</b> = C major seventh, <b>Am7</b> = A minor seventh, <b>Dsus4</b> = D suspended fourth, <b>Cdim</b> = C diminished, <b>Caug</b> = C augmented.',
            'A slash, as in <b>C/G</b>, means a C chord with <b>G in the bass</b>.',
            'You can switch any song between «C D E» and «Do Re Mi». Listen to major, minor and seventh:'
        ],
        quiz: { q: 'Which chord is «Dm»?', options: ['D major', 'D minor', 'E minor'], explain: 'The «m» makes it minor: Dm = D minor.' },
        mic: 'Play a G (G major)',
        listenChords: ['C (major)', 'Cm (minor)', 'G7 (seventh)', 'Am (minor)']
    },
    cuerdas: {
        title: 'The six open strings',
        body: [
            'In standard tuning, the open guitar sounds, from thickest to thinnest: <b>E – A – D – G – B – E</b>.',
            'Strings are counted the opposite way you might expect: <b>string 1 is the thinnest</b> (high E) and <b>string 6 the thickest</b> (low E).',
            'A trick to remember them: <i>"Eddie Ate Dynamite, Good Bye Eddie"</i>. Each word starts like its string.',
            'Knowing the open strings is the starting point for finding any note: you just count frets from there.'
        ],
        quiz: { q: 'Which string number sounds D when open?', options: ['3rd', '4th', '5th'], explain: 'From 6 to 1: E (6), A (5), D (4), G (3), B (2), E (1).' },
        mic: 'Play string 5 open (A)'
    },
    octavas: {
        title: 'The same note on another string',
        body: [
            'When you go up <b>12 frets</b> on a string you get back to the same note, one <b>octave</b> higher.',
            'There is a handier shortcut: the <b>octave shape</b>. From a note on string 6 or 5, go <b>two strings</b> toward the floor and <b>two frets</b> up: the same note is there.',
            'If those two strings take you across string 2 (the B string), go up <b>three frets</b> instead of two, because that string is tuned a little differently.',
            'Below you can see every C between fret 0 and fret 12. Notice how the shape repeats.'
        ],
        quiz: { q: 'You play C on string 5, fret 3. Where is the same note an octave higher using the octave shape?', options: ['String 3, fret 5', 'String 4, fret 3', 'String 6, fret 5'], explain: 'Two strings down (from 5 to 3) and two frets up (from 3 to 5).' },
        mic: 'Play a C anywhere on the fretboard'
    },
    intervalos: {
        title: 'Distances between notes (intervals)',
        body: [
            'The distance between two notes is called an <b>interval</b> and is measured in semitones, that is, in frets.',
            '<b>Semitone</b> = 1 fret. <b>Whole tone</b> = 2 frets. From there, three distances you will use all the time: the <b>minor third</b> (3 frets), the <b>major third</b> (4 frets) and the <b>fifth</b> (7 frets).',
            'The fifth has a very easy shape on the guitar: the note on the next (thinner) string, <b>two frets higher</b>. That pair of notes is the famous rock <b>power chord</b>.',
            'Listen to each interval with the buttons and notice its color: the minor third sounds sadder and the major third happier.'
        ],
        listen: ['Minor 3rd', 'Major 3rd', 'Fifth'],
        quiz: { q: 'How many frets are in a fifth?', options: ['5', '7', '4'], explain: 'A fifth is 7 semitones: for example, from A (string 6, fret 5) to E (string 5, fret 7).' },
        mic: 'Play the fifth of A: an E (string 5, fret 7)'
    },
    acordes: {
        title: 'How a chord is built',
        body: [
            'A basic chord (a <b>triad</b>) is three notes: the <b>root</b>, which gives it its name, its <b>third</b> and its <b>fifth</b>.',
            '<b>Major chord</b>: root + 4 semitones + 3 semitones. C major = <b>C – E – G</b>.',
            '<b>Minor chord</b>: root + 3 semitones + 4 semitones. C minor = <b>C – Eb – G</b>. Only one note changes, the third, and that turns a happy sound into a sad one.',
            'Below is the open C major chord with each note colored by its role: root, third and fifth. Even though you play five strings, there are only those three notes repeated.'
        ],
        listenChords: ['C major', 'C minor'],
        quiz: { q: 'Which note changes between C major and C minor?', options: ['The root (C)', 'The third (E)', 'The fifth (G)'], explain: 'The third drops a semitone: E becomes Eb. The root and fifth don\'t move.' },
        mic: 'Play a C major chord'
    },
    tonalidad: {
        title: 'The major scale and its chords',
        body: [
            'The <b>major scale</b> always follows the same recipe of distances: <b>whole, whole, half, whole, whole, whole, half</b>. From C: C, D, E, F, G, A, B.',
            'If you build a triad on each note using only notes from that scale, you get the <b>chords of the key</b>. In C: <b>C, Dm, Em, F, G, Am and B°</b>.',
            'They are numbered with Roman numerals: I, ii, iii, IV, V, vi, vii°. Uppercase are major and lowercase minor.',
            'That is why C, F and G (I, IV and V) sound so good together: all three come from the same scale. And the numbering works in any key: in G, IV is C.'
        ],
        quiz: { q: 'In the key of G major, which chord is IV?', options: ['C', 'D', 'E minor'], explain: 'The G scale is G, A, B, C, D, E, F#. The fourth degree is C, and its chord is major.' },
        mic: 'Play the I chord in G: G major'
    },
    progresiones: {
        title: 'Progressions that are everywhere',
        body: [
            'Lots of songs use the same few combinations of degrees. If you recognize them, you\'ll learn new songs in minutes.',
            '<b>I – V – vi – IV</b>: the most used in pop. In C: C, G, Am, F.',
            '<b>I – IV – V</b>: the basis of rock and blues. In C: C, F, G.',
            '<b>ii – V – I</b>: the heart of jazz and bossa. In C: Dm, G, C.',
            'Think in numbers, not names: that way you can take any progression to another key. Also try Trasteo\'s Circle of Fifths to see it in action.'
        ],
        quiz: { q: 'The I – V – vi – IV progression in G major is…', options: ['G, D, Em, C', 'G, C, D, Em', 'G, Em, C, D'], explain: 'In G: I = G, V = D, vi = E minor, IV = C.' },
        mic: 'Play the vi of C: A minor'
    },
    cejilla: {
        title: 'The capo and changing key',
        body: [
            'The <b>capo</b> shortens all the strings at once: for every fret you move it up, everything sounds <b>a semitone higher</b>.',
            'That separates two things: the <b>shape</b> your hand makes and the real <b>sound</b>. With the capo on 2, the G shape sounds A.',
            'It\'s the trick for playing in a singer\'s key without learning hard chords. The <b>Easy</b> button on every song in Trasteo does this math for you and tells you where to put it.',
            'The math is simple: sound = shape + capo fret.'
        ],
        quiz: { q: 'You play the D shape with the capo at fret 2. Which chord sounds?', options: ['E', 'D#', 'F#'], explain: 'D + 2 semitones = E.' },
        mic: 'Without a capo, play a D major'
    },
    pentatonica: {
        title: 'The pentatonic for improvising',
        body: [
            'The <b>pentatonic</b> is a scale of only five notes that almost never sounds wrong: perfect for your first solos.',
            'The <b>A minor pentatonic</b> is <b>A, C, D, E and G</b>. Its most famous shape, "box 1", starts at fret 5 of string 6.',
            'It works over A minor and also over C major, because they are <b>relatives</b>: they share the same notes.',
            'Play the box from bottom to top and then back down, slowly. In the Scales tool you can practice it over a drone note.'
        ],
        quiz: { q: 'Which note is NOT in the A minor pentatonic?', options: ['D', 'F', 'G'], explain: 'The A minor pentatonic is A, C, D, E and G. F is left out.' },
        mic: 'Play a D inside the box (string 5, fret 5)'
    },
    caged: {
        title: 'The CAGED system: one chord all over the neck',
        body: [
            'With just <b>five open shapes</b> you already know, <b>C, A, G, E and D</b>, you can play any major chord in <b>five different places</b> on the neck. Their initials in that order spell <b>CAGED</b>, which is also the order they appear in as you move up the neck.',
            '<b>The idea:</b> each open shape becomes a movable shape when you put a barre (with your finger) where the open strings were. The <b>A shape</b> barred at fret 3 is no longer A: it is <b>C</b>. The <b>E shape</b> barred at fret 8 is also <b>C</b>.',
            '<b>The five shapes of C, in order:</b> open <b>C</b> shape (frets 0 to 3) → <b>A</b> shape (barre at 3) → <b>G</b> shape (frets 5 to 8) → <b>E</b> shape (barre at 8) → <b>D</b> shape (frets 10 to 13). After the D shape, the C shape starts again an octave higher (fret 12).',
            '<b>They link up:</b> each shape shares notes with the next one, so there are never any gaps. The neck below shows every note of C major (C, E and G) from fret 0 to 12; each cluster of notes is one of the five shapes.',
            '<b>For any chord:</b> find its root on the 6th string (E shape), the 5th (A shape) or the 4th (D shape). For D major: open D shape, C shape at fret 2, A shape at 5, G shape at 7 and E shape at 10.',
            '<b>How to practise:</b> pick a chord (start with C) and play it in all five shapes going up the neck and then back down. Then do the same with G and D. The movable G and C shapes are harder: for now, playing their top 3 or 4 strings is enough.'
        ],
        quiz: { q: 'You play the A shape with a barre at fret 3. Which chord sounds?', options: ['A', 'C', 'G'], explain: 'The A shape has its root on the 5th string: fret 3 of the 5th string is C.' },
        mic: 'Play a C in any of its five shapes',
        listenChords: ['C (C shape)', 'A (A shape)', 'G (G shape)', 'E (E shape)', 'D (D shape)']
    },
    barre: {
        title: 'Barre chords: the finger as a capo',
        body: [
            'Besides a metal capo, your <b>index finger</b> can act as one: lay it flat across <b>all the strings</b> of one fret while the other fingers make the chord shape. These are <b>barre chords</b>, like <b>F</b>, <b>Bm</b> or <b>F#m</b>.',
            '<b>Placing the index:</b> just behind the fret (not on top or in the middle), straight and rolled slightly onto its <b>bony side</b>, which is harder than the pad. The creases between the finger joints are the tricky part: move the finger a little up or down until every string rings.',
            '<b>The thumb</b> goes behind the neck, roughly opposite the middle finger. Squeeze like a clamp between thumb and index, but most of the force comes from <b>pulling the arm back</b>, not from crushing with the hand. If your hand tires within a minute, you are pressing too hard.',
            '<b>Movable shapes:</b> the <b>E-shape</b> barre (root on string 6) and the <b>A-shape</b> barre (root on string 5). F is the E shape at fret 1; Bm is the Am shape at fret 2. Sliding the same shape along the neck gives you every major and minor chord.',
            '<b>How to practise:</b> set the barre and play <b>string by string</b>; if one sounds muted, adjust the index. Start around frets 5 to 7, where it is easier, and work down to fret 1. Rest as soon as it hurts.',
            '<b>Half barre:</b> if it does not work yet, press only the high strings with the index (for example F with the index on strings 1 and 2 at fret 1). And remember the <b>Easy</b> button on every song looks for a version without barre chords.'
        ],
        quiz: { q: 'With the E-major shape barred at fret 3, which chord sounds?', options: ['F', 'G', 'A'], explain: 'The E shape has its root on string 6: fret 3 of string 6 is G.' },
        mic: 'Play an F with a barre at fret 1',
        listenChords: ['F (barre at fret 1)', 'Bm (barre at fret 2)', 'F#m (barre at fret 2)', 'G (E shape at fret 3)']
    },
    tecnicas: {
        title: 'Lead techniques: hammer-on, bending…',
        body: [
            'Not every note is picked. These techniques make the guitar «talk» and are the basis of any solo. Practise them on string 3 (G), frets 5 and 7, and listen with the buttons.',
            '<b>Hammer-on («h»)</b>: fret 5 and pick; without picking again, bring another finger down hard on fret 7. Tab: <b>5h7</b>.',
            '<b>Pull-off («p»)</b>: fingers on frets 5 and 7, pick, then pull the finger off fret 7 plucking the string slightly. Tab: <b>7p5</b>.',
            '<b>Slide («/» or «\\»)</b>: pick fret 5 and slide to 9 keeping pressure. Tab: <b>5/9</b> or <b>9\\5</b>.',
            '<b>Bending («b»)</b>: pick fret 7 and push the string up until it sounds <b>a whole tone higher</b> (like fret 9), then release slowly. Tab: <b>7b9r7</b>.',
            '<b>Vibrato (~)</b>: move the string slightly up and down at a steady pace with your wrist.',
            'Tip: go slow and make slurred notes almost as loud as picked ones. Bending barely works on nylon strings.'
        ],
        quiz: { q: 'Which technique raises the note by hammering another finger, without picking?', options: ['Pull-off', 'Hammer-on', 'Bending'], explain: 'A hammer-on hammers a higher fret; a pull-off plucks down and a bend stretches the string.' },
        mic: 'Do a hammer-on 5h7 on string 3: it should sound D',
        techniques: ['Hammer-on 5h7', 'Pull-off 7p5', 'Slide 5/9', 'Bend 7b9r7', 'Vibrato']
    }
};
export const LEARN_PATH: PathUnit[] = [
    { title: 'Primeros pasos', icon: 'fa-seedling', nodes: [
        { id: 'l-cuerdas', type: 'lesson', ref: 'cuerdas', label: 'Las cuerdas al aire' },
        { id: 'l-notas', type: 'lesson', ref: 'notas', label: 'Notas y trastes' },
        { id: 's-pulse', type: 'salto', ref: 'pulse', diff: 'easy', label: 'Llevar el pulso' },
        { id: 'eco-facil', type: 'eco', ref: 'facil', label: 'Eco rítmico: repite ritmos sencillos', v3: true },
        { id: 'g-ballad', type: 'mastil', ref: 'ballad', diff: 'easy', label: 'Tus primeros acordes' },
        { id: 'e-int', type: 'ear', ref: 'intervals', label: 'Oído: primeros intervalos' } ] },
    { title: 'Acordes y rasgueo', icon: 'fa-guitar', nodes: [
        { id: 'l-acordes', type: 'lesson', ref: 'acordes', label: 'Cómo se forma un acorde' },
        { id: 's-universal', type: 'salto', ref: 'universal', diff: 'easy', label: 'El rasgueo universal' },
        { id: 'dd-backbeat', type: 'dosmanos', ref: 'backbeat', label: 'Dos manos: bombo y caja', v3: true },
        { id: 'g-pop', type: 'mastil', ref: 'pop', diff: 'easy', label: 'Cambios de acorde pop' },
        { id: 'l-cejilla', type: 'lesson', ref: 'cejilla', label: 'La cejilla' },
        { id: 's-baladalenta', type: 'salto', ref: 'baladalenta', diff: 'normal', label: 'Balada lenta a tempo' } ] },
    { title: 'Ritmo y soltura', icon: 'fa-drum', nodes: [
        { id: 'l-intervalos', type: 'lesson', ref: 'intervalos', label: 'Intervalos' },
        { id: 's-rumba', type: 'salto', ref: 'rumba', diff: 'normal', label: 'Rumba' },
        { id: 'eco-medio', type: 'eco', ref: 'medio', label: 'Eco rítmico: corcheas y síncopas', v3: true },
        { id: 'dd-contra', type: 'dosmanos', ref: 'contra', label: 'Dos manos: pulso y contratiempo', v3: true },
        { id: 'g-rumba', type: 'mastil', ref: 'rumba', diff: 'normal', label: 'Rumba con la guitarra' },
        { id: 's-vals', type: 'salto', ref: 'vals34', diff: 'normal', label: 'Compás de 3' },
        { id: 'e-chords', type: 'ear', ref: 'chords', label: 'Oído: mayor o menor' } ] },
    { title: 'Entender la música', icon: 'fa-brain', nodes: [
        { id: 'l-tonalidad', type: 'lesson', ref: 'tonalidad', label: 'La escala mayor' },
        { id: 'l-progresiones', type: 'lesson', ref: 'progresiones', label: 'Progresiones' },
        { id: 'g-blues', type: 'mastil', ref: 'blues', diff: 'normal', label: 'Blues de 12 compases' },
        { id: 'e-degrees', type: 'ear', ref: 'degrees', label: 'Oído: notas en la tonalidad' } ] },
    { title: 'Estilos del mundo', icon: 'fa-earth-americas', nodes: [
        { id: 's-tangos', type: 'salto', ref: 'tangos', diff: 'normal', label: 'Tangos flamencos' },
        { id: 'g-bossa', type: 'mastil', ref: 'bossa', diff: 'normal', label: 'Bossa nova' },
        { id: 's-son', type: 'salto', ref: 'son', diff: 'normal', label: 'La clave del son' },
        { id: 'dd-clave', type: 'dosmanos', ref: 'clave', label: 'Dos manos: clave 3-2', v3: true },
        { id: 'g-funky', type: 'mastil', ref: 'funky', diff: 'normal', label: 'Funk en semicorcheas' },
        { id: 's-solea', type: 'salto', ref: 'solea', diff: 'normal', label: 'Compás de soleá' } ] },
    { title: 'Improvisar y crear', icon: 'fa-wand-magic-sparkles', nodes: [
        { id: 'l-pentatonica', type: 'lesson', ref: 'pentatonica', label: 'La pentatónica' },
        { id: 'l-octavas', type: 'lesson', ref: 'octavas', label: 'Todo el mástil' },
        { id: 's-buleria', type: 'salto', ref: 'buleria', diff: 'easy', label: 'Compás de bulería' },
        { id: 'eco-dificil', type: 'eco', ref: 'dificil', label: 'Eco rítmico: tresillos y clave', v3: true },
        { id: 'dd-3x2', type: 'dosmanos', ref: '3x2', label: 'Dos manos: polirritmo 3 contra 2', v3: true },
        { id: 'g-solea', type: 'mastil', ref: 'solea', diff: 'normal', label: 'Soleá con la guitarra' } ] }
];
export const LEVEL_OPTIONS: [string, number][] = [
    ['Nunca he tocado la guitarra', 0], ['Sé algunos acordes sueltos', 1], ['Toco canciones pero me falla el ritmo', 2], ['Toco con soltura y quiero ir más allá', 3]
];
export const EAR_INTERVALS: [number, string][] = [
    [1, '2ª menor (semitono)'], [2, '2ª mayor (tono)'], [3, '3ª menor'], [4, '3ª mayor'], [5, '4ª justa'], [6, 'Tritono'],
    [7, '5ª justa'], [8, '6ª menor'], [9, '6ª mayor'], [10, '7ª menor'], [11, '7ª mayor'], [12, 'Octava']
];
export const EAR_CHORDS: [string, string][] = [['', 'Mayor'], ['m', 'Menor'], ['7', 'Séptima (dominante)'], ['maj7', 'Séptima mayor'], ['m7', 'Menor séptima'], ['dim', 'Disminuido'], ['sus4', 'Suspendido 4ª']];
export const EAR_LEVELS: Record<EarMode, (number | string)[][]> = {
    intervals: [[3, 4, 7, 12], [2, 3, 4, 5, 7, 12], EAR_INTERVALS.map(x => x[0])],
    chords: [['', 'm'], ['', 'm', '7', 'sus4'], EAR_CHORDS.map(x => x[0])],
    degrees: [[0, 5, 7], [0, 2, 5, 7, 9], [0, 2, 4, 5, 7, 9, 11]]
};
