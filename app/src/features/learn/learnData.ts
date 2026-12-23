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
        id: 'menores', v3: true, title: 'Tonos menores y relativos', icon: 'fa-moon',
        body: [
            'Cada tono mayor tiene un <b>relativo menor</b> que usa exactamente las mismas notas, pero empieza en el 6º grado. El relativo de <b>Do mayor es La menor</b> (A B C D E F G); el de Sol es Mi menor y el de Re, Si menor. Por eso tienen la misma armadura.',
            '<b>Cómo encontrarlo en la guitarra:</b> el relativo menor está <b>3 trastes por debajo</b> del mayor. De C (traste 3 de la 5ª cuerda) bajas a A (al aire). De G (traste 3 de la 6ª) bajas a E (al aire).',
            '<b>Menor natural:</b> la escala menor tal cual, con los acordes <b>i, ii°, III, iv, v, VI y VII</b>. En La menor: Am, Bdim, C, Dm, Em, F y G.',
            '<b>Menor armónica:</b> se sube la 7ª nota medio tono (G → G#). Así el v se vuelve <b>mayor (E o E7)</b> y empuja con fuerza hacia Am. Por eso en casi todas las canciones en La menor aparece E o E7 en lugar de Em. Es también el sonido «árabe» o flamenco de la escala.',
            '<b>Menor melódica:</b> se suben la 6ª y la 7ª al subir (F# y G#). Es más de jazz y de música clásica; para acompañar canciones basta con la natural y la armónica.',
            '<b>Cómo saber si una canción es mayor o menor:</b> mira con qué acorde empieza y, sobre todo, en cuál termina y descansa. Si termina en Am y usa E o E7, está en La menor; si termina en C, en Do mayor.'
        ],
        board: { from: 4, to: 8, pcs: [9, 11, 0, 2, 4, 5, 7], root: 9 },
        listenScale: { root: 'A', steps: [0, 2, 3, 5, 7, 8, 11, 12], octave: 2 },
        listenChords: [{ label: 'C', chord: 'C' }, { label: 'Am', chord: 'Am' }, { label: 'Em', chord: 'Em' }, { label: 'E7', chord: 'E7' }],
        progressions: [{ label: 'i–iv–V7–i', chords: ['Am', 'Dm', 'E7', 'Am'] }, { label: 'i–VI–VII–i', chords: ['Am', 'F', 'G', 'Am'] }],
        quiz: { q: '¿Cuál es el relativo menor de Sol mayor?', options: ['Mi menor', 'Re menor', 'La menor'], answer: 0, explain: 'Contando 3 trastes hacia abajo desde Sol llegas a Mi: Mi menor usa las mismas notas que Sol mayor.' },
        mic: { type: 'chord', target: 'Am', label: 'Toca un Am, el relativo menor de Do' }
    },
    {
        id: 'quintas', v3: true, title: 'El círculo de quintas', icon: 'fa-circle-notch',
        body: [
            'El <b>círculo de quintas</b> coloca los 12 tonos como las horas de un reloj. Arriba está <b>C</b>; hacia la derecha cada tono está una <b>quinta más arriba</b>: C → G → D → A → E → B → F# … y hacia la izquierda, una quinta más abajo: C → F → Bb → Eb …',
            '<b>Sostenidos y bemoles:</b> cada paso a la derecha añade un sostenido (G tiene 1, D tiene 2, A tiene 3…) y cada paso a la izquierda un bemol (F tiene 1, Bb tiene 2…). Los tonos de la derecha son los más cómodos en guitarra.',
            '<b>Los acordes que van juntos están al lado:</b> en cualquier tono, el I está en el centro, el IV a su izquierda y el V a su derecha. En Do: F – <b>C</b> – G. Los relativos menores (Am, Em, Dm) están en el círculo de dentro, pegados a ellos. Esos seis acordes son los de la tonalidad.',
            '<b>Progresiones por el círculo:</b> recorrerlo hacia la izquierda suena a «volver a casa». E7 → A7 → D7 → G7 → C es una progresión clásica del jazz, del swing y de muchas canciones antiguas; vi–ii–V–I (Am–Dm–G–C) es la versión corta.',
            '<b>Para qué te sirve:</b> para saber qué acordes probar en una canción, para transponer y para componer. En <b>Útiles › Escalas y quintas</b> tienes el círculo interactivo: toca un tono y verás sus acordes y podrás tocarlos con la Banda.'
        ],
        listenChords: [{ label: 'F (IV)', chord: 'F' }, { label: 'C (I)', chord: 'C' }, { label: 'G (V)', chord: 'G' }, { label: 'Am (vi)', chord: 'Am' }],
        progressions: [{ label: 'vi–ii–V–I', chords: ['Am', 'Dm', 'G', 'C'] }, { label: 'III7–VI7–II7–V7', chords: ['E7', 'A7', 'D7', 'G7'] }],
        quiz: { q: 'En el círculo de quintas, ¿qué tono está a la derecha de D?', options: ['G', 'A', 'E'], answer: 1, explain: 'A la derecha se sube una quinta: de Re (D) a La (A), que tiene un sostenido más.' },
        mic: { type: 'chord', target: 'D', label: 'Toca el V de Sol en el círculo: D' }
    },
    {
        id: 'cadencias', v3: true, title: 'Cadencias: cómo acaban las frases', icon: 'fa-flag-checkered',
        body: [
            'Una <b>cadencia</b> son los dos o tres acordes con los que termina una frase musical. Igual que en una frase hablada hay puntos, comas y preguntas, en la música hay cadencias que cierran, que dejan en suspenso o que sorprenden.',
            '<b>Perfecta (V → I):</b> G → C, o G7 → C. Es el punto final: suena a «terminado». Casi todas las canciones acaban así.',
            '<b>Plagal (IV → I):</b> F → C. Un final más suave, el «amén» de los himnos; también muy del rock y del gospel.',
            '<b>Semicadencia (… → V):</b> la frase se para en el V (C → G). Suena a pregunta o a coma: pide que la canción siga. Es típica al final de una estrofa antes del estribillo.',
            '<b>Rota o de engaño (V → vi):</b> esperas que G vaya a C y va a Am. Sorprende y sirve para alargar la canción antes del final de verdad.',
            '<b>Andaluza (i – VII – VI – V):</b> Am – G – F – E, bajando por pasos. Es el sonido del flamenco y de mucha música española y latina; termina en un E mayor que suena a final abierto.'
        ],
        progressions: [{ label: 'V7 → I', chords: ['G7', 'C'] }, { label: 'IV → I', chords: ['F', 'C'] }, { label: 'I → V', chords: ['C', 'G'] }, { label: 'V → vi', chords: ['G', 'Am'] }, { label: 'i–VII–VI–V', chords: ['Am', 'G', 'F', 'E'] }],
        quiz: { q: 'Una canción en Do hace G → Am justo cuando esperabas el final. ¿Qué cadencia es?', options: ['Perfecta', 'Rota o de engaño', 'Plagal'], answer: 1, explain: 'El V (G) va al vi (Am) en lugar de al I (C): es la cadencia rota, que engaña al oído.' },
        mic: { type: 'chord', target: 'C', label: 'Termina la cadencia perfecta G7 → C tocando el C' }
    },
    {
        id: 'compas', v3: true, title: 'Ritmo y compás: contar para tocar', icon: 'fa-drum',
        body: [
            'La música se mide en <b>pulsos</b> (los golpes que marcarías con el pie) y los pulsos se agrupan en <b>compases</b>. El número de arriba del compás dice cuántos pulsos tiene: <b>4/4</b> son cuatro pulsos (casi todo el pop y el rock), <b>3/4</b> son tres (el vals) y <b>6/8</b> son dos pulsos que se dividen en tres (muchas baladas y las sevillanas se sienten así).',
            '<b>Las figuras dicen cuánto dura cada golpe:</b> una <b>negra</b> dura un pulso, una <b>corchea</b> medio pulso (dos por pulso), una <b>semicorchea</b> un cuarto (cuatro por pulso) y un <b>tresillo</b> son tres notas iguales en un pulso. Los <b>silencios</b> duran lo mismo pero sin tocar.',
            '<b>Cómo contar:</b> en 4/4 con negras cuentas «<b>1, 2, 3, 4</b>». Con corcheas, «<b>1 y 2 y 3 y 4 y</b>»: los números caen con el pie y las «y» justo en medio. Con semicorcheas, «<b>1 i y a 2 i y a</b>». Con tresillos, «<b>1 ta ta 2 ta ta</b>».',
            '<b>Y en la guitarra:</b> la mano derecha no para nunca. Baja en los números y sube en las «y», aunque no toques las cuerdas (rasgueo «fantasma»). Así el ritmo «abajo, abajo-arriba, arriba-abajo-arriba» sale solo y siempre a tiempo.',
            '<b>Acento:</b> en 4/4 el pulso 1 es el más fuerte; en el rock se marcan el 2 y el 4 (donde suena la caja), y en el reggae el contratiempo. Cambiar dónde va el acento cambia el estilo aunque los golpes sean los mismos.',
            '<b>Practícalo:</b> pon el metrónomo lento, cuenta en voz alta y toca un acorde en cada pulso; luego dos por pulso (abajo-arriba). En <b>Ritmos</b> tienes cada patrón dibujado con sus tiempos, y en los juegos <b>Eco rítmico</b> y <b>Dos manos</b> puedes entrenar la precisión.'
        ],
        progressions: [{ label: '4/4 · 1 2 3 4', chords: ['G', 'G', 'C', 'D'] }, { label: '3/4 · 1 2 3', chords: ['C', 'G', 'G'] }],
        quiz: { q: 'En un compás de 4/4 tocado en corcheas, ¿cuántos golpes de mano derecha hay?', options: ['4', '8', '16'], answer: 1, explain: 'Cuatro pulsos y dos corcheas por pulso: «1 y 2 y 3 y 4 y» son 8 golpes.' },
        mic: { type: 'chord', target: 'G', label: 'Toca un G contando 1 y 2 y 3 y 4 y' }
    },
    {
        id: 'septimas', v3: true, title: 'Acordes de séptima: 7, maj7, m7 y m7b5', icon: 'fa-7',
        body: [
            'Un acorde normal tiene tres notas: raíz, tercera y quinta. Si le añades una <b>cuarta nota, la séptima</b>, tienes una <b>cuatriada</b>. Es el sonido del blues, el jazz, el soul y de muchas canciones pop.',
            '<b>7 (séptima de dominante), como G7:</b> acorde mayor más una séptima menor (G B D <b>F</b>). Suena tenso y <b>pide resolver</b>: G7 quiere ir a C. Es el acorde del grado V de cada tono, y el del blues (E7, A7, B7).',
            '<b>maj7 (séptima mayor), como Cmaj7:</b> acorde mayor más una séptima mayor (C E G <b>B</b>). Suena suave, soñador y relajado: muy de bossa nova, jazz y baladas.',
            '<b>m7 (menor séptima), como Am7:</b> acorde menor más una séptima menor (A C E <b>G</b>). Más blando que el menor normal; es el sonido del funk, del soul y de los II–V–I de jazz.',
            '<b>m7b5 (semidisminuido), como Bm7b5:</b> menor con la quinta rebajada y séptima menor. Suena inestable; aparece en el II de los tonos menores (Bm7b5 → E7 → Am).',
            '<b>El truco en la guitarra:</b> a muchos acordes abiertos les añades la séptima con un dedo menos o un dedo más. C → C7 añadiendo el meñique en la 3ª cuerda, traste 3. E → E7 levantando el dedo de la 4ª cuerda. Am → Am7 levantando el dedo de la 3ª cuerda. En el mástil tienes el G7 con la séptima (F) en morado.'
        ],
        board: { from: 0, to: 4, custom: [{ s: 0, f: 3, role: 'R' }, { s: 1, f: 2, role: '3' }, { s: 2, f: 0, role: '5' }, { s: 3, f: 0, role: 'R' }, { s: 4, f: 0, role: '3' }, { s: 5, f: 1, role: '7' }] },
        listenChords: [{ label: 'C', chord: 'C' }, { label: 'C7', chord: 'C7' }, { label: 'Cmaj7', chord: 'Cmaj7' }, { label: 'Am', chord: 'Am' }, { label: 'Am7', chord: 'Am7' }, { label: 'Bm7b5', chord: 'Bm7b5' }],
        progressions: [{ label: 'V7 → I', chords: ['G7', 'C'] }, { label: 'ii7–V7–Imaj7', chords: ['Dm7', 'G7', 'Cmaj7', 'Cmaj7'] }, { label: 'iiø–V7–i', chords: ['Bm7b5', 'E7', 'Am', 'Am'] }],
        quiz: { q: '¿Qué acorde suena tenso y «pide» ir a C?', options: ['Cmaj7', 'G7', 'Am7'], answer: 1, explain: 'G7 es el acorde de dominante (V7) de Do: su tensión se resuelve en C.' },
        mic: { type: 'chord', target: 'G7', label: 'Toca un G7 (como G, con el índice en la 1ª cuerda, traste 1)' }
    },
    {
        id: 'colores', v3: true, title: 'Acordes sus, add9 y con barra (C/G)', icon: 'fa-palette',
        body: [
            'Hay acordes que no son ni mayores ni menores, o que llevan una nota de más. Salen mucho en los cancioneros y son fáciles de tocar: solo cambian uno o dos dedos.',
            '<b>sus4 y sus2 (suspendidos):</b> la tercera se cambia por la <b>cuarta</b> (sus4) o por la <b>segunda</b> (sus2). Como no hay tercera, no son ni alegres ni tristes: suenan abiertos y «en el aire». Dsus4 pone el meñique en la 1ª cuerda, traste 3; Dsus2 deja la 1ª cuerda al aire.',
            '<b>Para qué sirven:</b> se usan como adorno, yendo y volviendo al acorde normal: <b>D → Dsus4 → D → Dsus2 → D</b>. Es el sonido de muchas canciones folk y pop. 7sus4 (como A7sus4) suele resolver al acorde de séptima.',
            '<b>add9:</b> el acorde mayor (o menor) de siempre <b>más la novena</b> (la segunda, una octava arriba), sin quitar la tercera. Cadd9 (x32030) suena más brillante y moderno que C.',
            '<b>Acordes con barra, como C/G o D/F#:</b> la letra de la izquierda es el acorde y la de la derecha <b>la nota que va en el bajo</b>. C/G es un Do con Sol como nota más grave. Sirven para que el bajo baje o suba por pasos: <b>G → D/F# → Em</b> (Sol, Fa#, Mi).',
            '<b>Cómo tocar D/F#:</b> haz el D y pisa con el pulgar (o con el dedo medio) la 6ª cuerda en el traste 2, que es Fa#. Lo tienes en el mástil, con el Fa# en el bajo.'
        ],
        board: { from: 0, to: 4, custom: [{ s: 0, f: 2, role: '3' }, { s: 2, f: 0, role: 'R' }, { s: 3, f: 2, role: '5' }, { s: 4, f: 3, role: 'R' }, { s: 5, f: 2, role: '3' }] },
        listenChords: [{ label: 'D', chord: 'D' }, { label: 'Dsus4', chord: 'Dsus4' }, { label: 'Dsus2', chord: 'Dsus2' }, { label: 'C', chord: 'C' }, { label: 'Cadd9', chord: 'Cadd9' }],
        progressions: [{ label: 'D–Dsus4–D–Dsus2', chords: ['D', 'Dsus4', 'D', 'Dsus2'] }, { label: 'G–Cadd9', chords: ['G', 'Cadd9', 'G', 'Cadd9'] }],
        quiz: { q: 'En el acorde C/G, ¿qué nota va en el bajo?', options: ['Do (C)', 'Sol (G)', 'Mi (E)'], answer: 1, explain: 'Lo que va después de la barra es la nota más grave: C/G es un Do con Sol en el bajo.' },
        mic: { type: 'chord', target: 'Dsus4', label: 'Toca un Dsus4 (D con el meñique en la 1ª cuerda, traste 3)' }
    },
    {
        id: 'grados', v3: true, title: 'Grados y transponer: la misma canción en otro tono', icon: 'fa-right-left',
        body: [
            'Los músicos no siempre hablan de acordes por su nombre, sino por su <b>número dentro del tono</b>, en números romanos: <b>I, II, III, IV, V, VI y VII</b>. En mayúscula los mayores y en minúscula los menores: en Do, <b>I = C, ii = Dm, iii = Em, IV = F, V = G, vi = Am</b> y vii° = Bdim.',
            '<b>Por qué es útil:</b> «I–V–vi–IV» describe la misma progresión en cualquier tono. En Do es C–G–Am–F; en Sol, G–D–Em–C; en Re, D–A–Bm–G. Si aprendes las canciones por grados, las puedes tocar en cualquier tono.',
            '<b>Transponer</b> es mover todos los acordes la misma distancia. Para subir un tono entero, cada acorde sube dos trastes: C → D, Am → Bm, F → G. Para bajar medio tono, uno: C → B, G → F#. El tipo de acorde (m, 7, sus4…) no cambia.',
            '<b>Para qué transponer:</b> para que la canción se ajuste a tu voz, o para tocarla con acordes más fáciles. Si está en Fa (F, Bb, C) y te cuesta la cejilla, súbela a Sol (G, C, D).',
            '<b>Transponer o poner cejilla:</b> con la cejilla de metal en el traste 2 tocas las formas de Do y suena en Re. Es lo mismo que transponer, pero sin cambiar los dedos. En cada canción tienes los botones de tono y de cejilla, y el botón <b>Fácil</b> busca el tono con los acordes más sencillos.',
            '<b>Los tonos más cómodos para guitarra</b> son Sol, Re, Do, La y Mi (y Mim, Lam y Rem), porque casi todos sus acordes se tocan al aire. En el mástil tienes la escala de Sol mayor: sus 7 notas son las raíces de sus 7 acordes.'
        ],
        board: { from: 0, to: 5, pcs: [7, 9, 11, 0, 2, 4, 6], root: 7 },
        progressions: [{ label: 'I–IV–V · C', chords: ['C', 'F', 'G', 'C'] }, { label: 'I–IV–V · G', chords: ['G', 'C', 'D', 'G'] }, { label: 'I–V–vi–IV · D', chords: ['D', 'A', 'Bm', 'G'] }],
        quiz: { q: 'En el tono de Sol, ¿cuáles son los acordes I, IV y V?', options: ['G, C, D', 'G, D, Em', 'C, F, G'], answer: 0, explain: 'Contando desde Sol: I = G, IV = C (cuarta nota) y V = D (quinta nota).' },
        mic: { type: 'chord', target: 'D', label: 'Toca el V del tono de Sol (D)' }
    },
    {
        id: 'tablatura', v3: true, title: 'Leer tablaturas y sus símbolos', icon: 'fa-list-ol',
        body: [
            'Una <b>tablatura</b> (tab) dibuja las <b>6 cuerdas</b> como 6 líneas. La línea de <b>arriba es la 1ª cuerda</b> (Mi aguda, la más fina) y la de abajo la 6ª (Mi grave): está al revés de como miras la guitarra. Los <b>números</b> son el traste que pisas; <b>0</b> es la cuerda al aire.',
            '<b>Se lee de izquierda a derecha.</b> Los números que están en la misma columna se tocan a la vez (un acorde); los que van uno detrás de otro, por separado (una melodía o un arpegio). La tab no suele decir cuánto dura cada nota: escucha la canción para el ritmo.',
            '<b>Símbolos de técnicas:</b> <b>h</b> = hammer-on (5h7: tocas el 5 y golpeas el 7 sin púa), <b>p</b> = pull-off (7p5), <b>/</b> y <b>\\</b> = slide hacia arriba o abajo (5/7), <b>b</b> = bending (7b9: estiras la cuerda hasta que suene como el traste 9), <b>r</b> = soltar el bending, <b>~</b> = vibrato.',
            '<b>Otros símbolos:</b> <b>x</b> = nota apagada (golpe percutido), <b>PM</b> = palm mute (apagar con el canto de la mano), <b>( )</b> = nota fantasma o ligada, <b>&lt;12&gt;</b> = armónico natural en el traste 12, y <b>|</b> separa los compases.',
            '<b>Ejemplo:</b> en la línea de la 2ª cuerda pone <b>1</b> y luego <b>3</b>: tocas Do (traste 1) y luego Re (traste 3) en la 2ª cuerda. Si en una misma columna pone 0 en la 1ª, 1 en la 2ª, 0 en la 3ª, 2 en la 4ª y 3 en la 5ª, es un acorde de C. En el mástil tienes marcadas las dos notas del ejemplo.',
            '<b>Tab frente a partitura:</b> la partitura dice qué nota y cuánto dura, pero no dónde tocarla; la tab dice dónde tocarla, pero no siempre el ritmo. Muchas tabs traen las dos. En la app, los arpegios del diccionario y de «Cómo tocarla» vienen en tab.'
        ],
        board: { from: 0, to: 4, custom: [{ s: 4, f: 1, role: 'R' }, { s: 4, f: 3, role: '3' }] },
        techniques: [{ label: '5h7 · hammer-on', kind: 'hammer' }, { label: '7p5 · pull-off', kind: 'pull' }, { label: '5/7 · slide', kind: 'slide' }, { label: '7b9 · bending', kind: 'bend' }, { label: '7~ · vibrato', kind: 'vibrato' }],
        quiz: { q: 'En una tab, la línea de arriba del todo con un 3 significa…', options: ['6ª cuerda, traste 3', '1ª cuerda, traste 3', '3ª cuerda al aire'], answer: 1, explain: 'La línea de arriba es la 1ª cuerda (la Mi aguda), y el número es el traste: 1ª cuerda, traste 3 (Sol).' },
        mic: { type: 'note', target: 'C', label: 'Toca lo que pone la tab: 2ª cuerda, traste 1 (Do)' }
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
    ,
    {
        id: 'modos', v3: true, title: 'Los modos: dórico, mixolidio y compañía', icon: 'fa-shapes',
        body: [
            'Los <b>modos</b> son la escala mayor empezando en otra de sus notas. Con las notas de Do mayor (las teclas blancas), si empiezas en <b>Re</b> tienes el modo <b>dórico</b>; en Mi, el <b>frigio</b>; en Fa, el <b>lidio</b>; en Sol, el <b>mixolidio</b>; en La, el <b>eólico</b> (la menor natural) y en Si, el <b>locrio</b>.',
            '<b>Lo que importa es su sonido</b>, que sale de una o dos notas distintas a la escala mayor o menor normal. En el mástil tienes las notas de Do mayor: tocadas sobre un acorde de Dm suenan a Re dórico.',
            '<b>Dórico (menor con 6ª mayor):</b> menor pero luminoso. Suena sobre progresiones como Dm – G o Am – D. Es el sonido de mucho funk, rock latino y música celta.',
            '<b>Mixolidio (mayor con 7ª menor):</b> mayor pero con un punto bluesero. Suena sobre G – F – C o D – C – G (el acorde bVII). Es muy de rock clásico y de canciones folk.',
            '<b>Lidio (mayor con 4ª aumentada):</b> mayor y «flotante», de banda sonora; sobre C – D. <b>Frigio (menor con 2ª menor):</b> oscuro y flamenco; sobre E – F, como el final de la cadencia andaluza.',
            '<b>Cómo usarlos:</b> no hace falta aprender escalas nuevas. Si sabes la escala mayor, solo cambias sobre qué acorde la tocas. Empieza por el dórico y el mixolidio, que son los más usados en canciones.'
        ],
        board: { from: 0, to: 5, pcs: [0, 2, 4, 5, 7, 9, 11], root: 2 },
        listenScale: { root: 'D', steps: [0, 2, 3, 5, 7, 9, 10, 12] },
        progressions: [{ label: 'Dórico · i–IV', chords: ['Dm', 'G', 'Dm', 'G'] }, { label: 'Mixolidio · I–bVII–IV', chords: ['G', 'F', 'C', 'G'] }, { label: 'Lidio · I–II', chords: ['C', 'D', 'C', 'D'] }, { label: 'Frigio · I–bII', chords: ['E', 'F', 'E', 'F'] }],
        quiz: { q: 'Una canción alterna G y F (el acorde bVII). ¿Qué modo suena?', options: ['Dórico', 'Mixolidio', 'Lidio'], answer: 1, explain: 'El F sobre G aporta la 7ª menor (Fa natural): es el sonido mayor «bluesero» del mixolidio.' },
        mic: { type: 'note', target: 'D', label: 'Toca la nota base del modo dórico de Do: Re (4ª cuerda al aire)' }
    },
    {
        id: 'blues', v3: true, title: 'La escala de blues y la nota «blue»', icon: 'fa-guitar',
        body: [
            'La <b>escala de blues</b> es la pentatónica menor con <b>una nota más</b>: la quinta disminuida, la famosa <b>blue note</b>. En La: <b>A, C, D, Eb, E y G</b>. Esa nota de paso le da el sonido sucio y quejumbroso del blues.',
            '<b>En la caja 1 (traste 5):</b> es la misma posición de la pentatónica, añadiendo el Eb en el traste 6 de la 5ª cuerda y en el traste 8 de la 3ª. En el mástil tienes la escala completa.',
            '<b>Cómo usar la blue note:</b> no te pares en ella. Úsala de paso entre D y E (D – Eb – E), o estírala un poco con un bending pequeño. Si te quedas sobre ella, suena desafinada; si pasas por ella, suena a blues.',
            '<b>El blues de 12 compases:</b> la forma más común. En La: A7 (4 compases) – D7 (2) – A7 (2) – E7 (1) – D7 (1) – A7 (1) – E7 (1). Sobre toda esa progresión funciona la misma escala de blues de La.',
            '<b>Practícalo:</b> en <b>Ritmos</b> pon el shuffle o el blues de 12 compases y toca la escala encima, primero subiendo y bajando, y luego haciendo frases cortas que terminen en la nota A.'
        ],
        board: { from: 4, to: 8, pcs: [9, 0, 2, 3, 4, 7], root: 9 },
        listenScale: { root: 'A', steps: [0, 3, 5, 6, 7, 10, 12], octave: 2 },
        progressions: [{ label: 'I7–IV7–I7–V7', chords: ['A7', 'D7', 'A7', 'E7'] }],
        quiz: { q: '¿Qué nota añade la escala de blues de La a la pentatónica menor de La?', options: ['F', 'Eb (Re#)', 'B'], answer: 1, explain: 'La blue note es la quinta disminuida: en La es Eb (Mib), entre el D y el E.' },
        mic: { type: 'note', target: 'D#', label: 'Toca la blue note: 5ª cuerda, traste 6 (Mib)' }
    },
    {
        id: 'notasguia', v3: true, title: 'Notas guía: improvisar siguiendo los acordes', icon: 'fa-location-crosshairs',
        body: [
            'Con la pentatónica puedes tocar sobre toda la canción sin pensar en los acordes. El siguiente paso es <b>apuntar a las notas de cada acorde</b> cuando cambia: así tus frases «dibujan» la armonía y suenan con intención.',
            '<b>Las notas guía</b> son la <b>3ª y la 7ª</b> de cada acorde, porque son las que dicen si es mayor o menor y si es de séptima. La raíz y la quinta las está tocando ya el bajo o el acompañamiento.',
            '<b>Se mueven muy poco:</b> en G7 → C, la 3ª de G7 (<b>B</b>) sube medio tono a la raíz de C, y la 7ª de G7 (<b>F</b>) baja medio tono a la 3ª de C (<b>E</b>). Esas resoluciones de medio tono son las que hacen que una frase «encaje».',
            '<b>En el mástil</b> tienes esas notas del ejemplo: B (en azul, la 3ª) y F (en morado, la 7ª) de G7 en las cuerdas 2 y 1, muy cerca de C (raíz) y E (3ª) del acorde de C.',
            '<b>Cómo practicarlo:</b> toca una progresión lenta (Dm7 – G7 – Cmaj7) y, en cada cambio de acorde, haz que tu primera nota sea su 3ª. Luego prueba a terminar las frases en la 3ª del acorde siguiente.'
        ],
        board: { from: 0, to: 4, custom: [{ s: 4, f: 0, role: '3' }, { s: 4, f: 1, role: 'R' }, { s: 5, f: 1, role: '7' }, { s: 5, f: 0, role: '3' }] },
        listenChords: [{ label: 'G7', chord: 'G7' }, { label: 'C', chord: 'C' }, { label: 'Dm7', chord: 'Dm7' }, { label: 'Cmaj7', chord: 'Cmaj7' }],
        progressions: [{ label: 'ii7–V7–Imaj7', chords: ['Dm7', 'G7', 'Cmaj7', 'Cmaj7'] }, { label: 'V7 → I', chords: ['G7', 'C'] }],
        quiz: { q: 'En G7 → C, ¿a qué nota de C resuelve la 7ª de G7 (F)?', options: ['A C (la raíz)', 'A E (la 3ª)', 'A G (la 5ª)'], answer: 1, explain: 'F baja medio tono a E, la 3ª de C. Es la resolución de nota guía más típica.' },
        mic: { type: 'note', target: 'B', label: 'Toca la 3ª de G7: Si (2ª cuerda al aire)' }
    },
    {
        id: 'afinacion', v3: true, title: 'Afinar de oído y los armónicos', icon: 'fa-sliders',
        body: [
            'El afinador de Trasteo es lo más cómodo, pero saber <b>afinar de oído</b> te salva cuando no lo tienes y entrena mucho el oído. Solo hace falta que una cuerda esté bien (por ejemplo, la 6ª en Mi) y afinar las demás respecto a ella.',
            '<b>Método del traste 5:</b> pisa la 6ª cuerda en el traste 5 (La) y afina la 5ª al aire hasta que suene igual. Luego la 5ª en el 5 para afinar la 4ª, y la 4ª en el 5 para la 3ª. <b>Excepción:</b> para la 2ª, pisa la 3ª en el <b>traste 4</b>. Y la 2ª en el 5 para la 1ª. En el mástil tienes marcados esos trastes.',
            '<b>Cómo saber si suena igual:</b> cuando dos notas casi iguales suenan juntas se oye una <b>vibración u ondulación</b> («batido»). Cuanto más lenta, más cerca estás; cuando desaparece, están afinadas. Escucha el unísono y la octava abajo.',
            '<b>Armónicos naturales:</b> apoya el dedo sobre la cuerda, sin pisar, justo encima del alambre del traste 12, 7 o 5, y toca: sale una nota limpia como una campana. El del <b>traste 5 de una cuerda</b> es la misma nota que el del <b>traste 7 de la cuerda siguiente</b>, y es muy fácil comparar el batido entre los dos.',
            '<b>Comprobación final:</b> el armónico del traste 12 debe sonar igual que la nota pisada en el traste 12. Si la pisada suena más aguda o más grave, la guitarra necesita ajustar la «octavación» en el puente.'
        ],
        board: { from: 0, to: 6, custom: [{ s: 0, f: 5, role: 'R' }, { s: 1, f: 5, role: 'R' }, { s: 2, f: 5, role: 'R' }, { s: 3, f: 4, role: '3' }, { s: 4, f: 5, role: 'R' }] },
        listen: [{ label: 'Unísono', interval: 0 }, { label: 'Casi unísono', interval: 0.3 }, { label: 'Octava', interval: 12 }],
        quiz: { q: 'Con el método del traste 5, ¿en qué traste de la 3ª cuerda afinas la 2ª?', options: ['Traste 5', 'Traste 4', 'Traste 7'], answer: 1, explain: 'Entre la 3ª (Sol) y la 2ª (Si) hay solo 4 semitonos, así que se usa el traste 4.' },
        mic: { type: 'note', target: 'A', label: 'Toca la 5ª cuerda al aire (La) y comprueba que está afinada' }
    },
    {
        id: 'dinamica', v3: true, title: 'Dinámica y articulación: tocar con expresión', icon: 'fa-wave-square',
        body: [
            'Dos guitarristas pueden tocar los mismos acordes y sonar muy distinto. La diferencia está en la <b>dinámica</b> (fuerte o suave) y la <b>articulación</b> (notas largas, cortas o apagadas).',
            '<b>Dinámica:</b> <i>p</i> (piano) es suave y <i>f</i> (forte) fuerte; <i>crescendo</i> es ir subiendo y <i>diminuendo</i> ir bajando. Un truco sencillo: estrofa suave con el pulgar o rasgueo ligero, estribillo fuerte. Así la canción crece sin cambiar ni un acorde.',
            '<b>Acentos (&gt;):</b> un golpe más fuerte que los demás. Marcan el estilo: en el rock, los tiempos 2 y 4; en el reggae, el contratiempo. En <b>Ritmos</b>, los golpes acentuados aparecen resaltados.',
            '<b>Staccato y legato:</b> staccato son notas cortas y separadas (en la guitarra, aflojas la mano izquierda justo después del golpe, como en el funk y el reggae); legato son notas unidas, dejándolas sonar o con hammer-ons y pull-offs.',
            '<b>Palm mute (PM):</b> apoya el canto de la mano derecha sobre las cuerdas, justo al lado del puente, y toca: suena apagado y con pegada. Es la base del rock y del punk. Si te pones muy lejos del puente las notas se ahogan del todo.',
            '<b>Practícalo:</b> toca la misma progresión cuatro veces: suave, fuerte, con palm mute y en staccato. Grábate con el Looper y escucha cómo cambia la canción.'
        ],
        quiz: { q: '¿Qué técnica consiste en apoyar el canto de la mano derecha junto al puente?', options: ['Staccato', 'Palm mute', 'Legato'], answer: 1, explain: 'El palm mute apaga parcialmente las cuerdas con la mano derecha apoyada junto al puente.' },
        mic: { type: 'chord', target: 'E', label: 'Toca un E, primero suave y luego fuerte' }
    },
    {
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
    compas: {
        title: 'Rhythm and time signature: counting to play',
        body: [
            'Music is measured in <b>beats</b> (the pulses you would tap with your foot), and beats are grouped into <b>bars</b>. The top number of the time signature tells you how many beats a bar has: <b>4/4</b> is four beats (almost all pop and rock), <b>3/4</b> is three (the waltz) and <b>6/8</b> is two beats each split into three (many ballads and sevillanas feel like this).',
            '<b>Note values tell you how long each stroke lasts:</b> a <b>quarter note</b> lasts one beat, an <b>eighth note</b> half a beat (two per beat), a <b>sixteenth note</b> a quarter (four per beat) and a <b>triplet</b> is three equal notes in one beat. <b>Rests</b> last the same but without playing.',
            '<b>How to count:</b> in 4/4 with quarter notes you count "<b>1, 2, 3, 4</b>". With eighth notes, "<b>1 and 2 and 3 and 4 and</b>": the numbers fall with your foot and the "ands" right in between. With sixteenths, "<b>1 e and a 2 e and a</b>". With triplets, "<b>1 trip let 2 trip let</b>".',
            '<b>On the guitar:</b> your strumming hand never stops. It goes down on the numbers and up on the "ands", even when it does not hit the strings (a "ghost" strum). That way "down, down-up, up-down-up" comes out by itself and always in time.',
            '<b>Accent:</b> in 4/4 beat 1 is the strongest; rock accents 2 and 4 (where the snare is), and reggae the offbeat. Moving the accent changes the style even if the strokes are the same.',
            '<b>Practise it:</b> set the metronome slow, count out loud and play one chord on each beat; then two per beat (down-up). In <b>Rhythms</b> every pattern is drawn with its beats, and the <b>Rhythm echo</b> and <b>Two hands</b> games train your precision.'
        ],
        quiz: { q: 'In a 4/4 bar played in eighth notes, how many strumming strokes are there?', options: ['4', '8', '16'], explain: 'Four beats and two eighth notes per beat: "1 and 2 and 3 and 4 and" is 8 strokes.' },
        mic: 'Play a G counting 1 and 2 and 3 and 4 and'
    },
    septimas: {
        title: 'Seventh chords: 7, maj7, m7 and m7b5',
        body: [
            'A normal chord has three notes: root, third and fifth. Add a <b>fourth note, the seventh</b>, and you have a <b>seventh chord</b>. It is the sound of blues, jazz, soul and many pop songs.',
            '<b>7 (dominant seventh), like G7:</b> a major chord plus a minor seventh (G B D <b>F</b>). It sounds tense and <b>wants to resolve</b>: G7 wants to go to C. It is the V chord of every key, and the blues chord (E7, A7, B7).',
            '<b>maj7 (major seventh), like Cmaj7:</b> a major chord plus a major seventh (C E G <b>B</b>). It sounds soft, dreamy and relaxed: very bossa nova, jazz and ballad.',
            '<b>m7 (minor seventh), like Am7:</b> a minor chord plus a minor seventh (A C E <b>G</b>). Softer than a plain minor; it is the sound of funk, soul and jazz II–V–I progressions.',
            '<b>m7b5 (half-diminished), like Bm7b5:</b> minor with a flattened fifth and a minor seventh. It sounds unstable; it appears as the II of minor keys (Bm7b5 → E7 → Am).',
            '<b>The guitar trick:</b> many open chords get their seventh with one finger more or one finger less. C → C7 by adding your pinky on string 3, fret 3. E → E7 by lifting the finger off string 4. Am → Am7 by lifting the finger off string 3. The neck shows G7 with its seventh (F) in purple.'
        ],
        quiz: { q: 'Which chord sounds tense and "wants" to go to C?', options: ['Cmaj7', 'G7', 'Am7'], explain: 'G7 is the dominant chord (V7) of C: its tension resolves to C.' },
        mic: 'Play a G7 (like G, with your index finger on string 1, fret 1)',
        listenChords: ['C', 'C7', 'Cmaj7', 'Am', 'Am7', 'Bm7b5']
    },
    colores: {
        title: 'Sus, add9 and slash chords (C/G)',
        body: [
            'Some chords are neither major nor minor, or carry an extra note. They come up a lot in songbooks and are easy to play: only one or two fingers change.',
            '<b>sus4 and sus2 (suspended):</b> the third is replaced by the <b>fourth</b> (sus4) or by the <b>second</b> (sus2). With no third they are neither happy nor sad: they sound open and "up in the air". Dsus4 puts your pinky on string 1, fret 3; Dsus2 leaves string 1 open.',
            '<b>What they are for:</b> they are used as decoration, going back and forth to the normal chord: <b>D → Dsus4 → D → Dsus2 → D</b>. It is the sound of many folk and pop songs. 7sus4 (like A7sus4) usually resolves to the seventh chord.',
            '<b>add9:</b> the usual major (or minor) chord <b>plus the ninth</b> (the second, an octave up), keeping the third. Cadd9 (x32030) sounds brighter and more modern than C.',
            '<b>Slash chords, like C/G or D/F#:</b> the letter on the left is the chord and the one on the right is <b>the note in the bass</b>. C/G is a C chord with G as its lowest note. They make the bass move step by step: <b>G → D/F# → Em</b> (G, F#, E).',
            '<b>How to play D/F#:</b> play D and press string 6 at fret 2 (F#) with your thumb (or middle finger). The neck shows it, with the F# in the bass.'
        ],
        quiz: { q: 'In the chord C/G, which note is in the bass?', options: ['C', 'G', 'E'], explain: 'Whatever comes after the slash is the lowest note: C/G is a C chord with G in the bass.' },
        mic: 'Play a Dsus4 (D with your pinky on string 1, fret 3)',
        listenChords: ['D', 'Dsus4', 'Dsus2', 'C', 'Cadd9']
    },
    grados: {
        title: 'Degrees and transposing: the same song in another key',
        body: [
            'Musicians do not always call chords by name, but by their <b>number within the key</b>, in Roman numerals: <b>I, II, III, IV, V, VI and VII</b>. Uppercase for major and lowercase for minor: in C, <b>I = C, ii = Dm, iii = Em, IV = F, V = G, vi = Am</b> and vii° = Bdim.',
            '<b>Why it is useful:</b> "I–V–vi–IV" describes the same progression in any key. In C it is C–G–Am–F; in G, G–D–Em–C; in D, D–A–Bm–G. If you learn songs by degrees, you can play them in any key.',
            '<b>Transposing</b> means moving every chord the same distance. To go up a whole tone, each chord moves up two frets: C → D, Am → Bm, F → G. To go down a semitone, one fret: C → B, G → F#. The chord type (m, 7, sus4…) does not change.',
            '<b>Why transpose:</b> to fit the song to your voice, or to play it with easier chords. If it is in F (F, Bb, C) and barre chords are hard for you, move it up to G (G, C, D).',
            '<b>Transposing or using a capo:</b> with a capo on fret 2 you play C shapes and it sounds in D. It is the same as transposing, but without changing fingerings. Every song has key and capo buttons, and the <b>Easy</b> button finds the key with the simplest chords.',
            '<b>The most comfortable keys on guitar</b> are G, D, C, A and E (and Em, Am and Dm), because almost all their chords are open. The neck shows the G major scale: its 7 notes are the roots of its 7 chords.'
        ],
        quiz: { q: 'In the key of G, what are the I, IV and V chords?', options: ['G, C, D', 'G, D, Em', 'C, F, G'], explain: 'Counting from G: I = G, IV = C (fourth note) and V = D (fifth note).' },
        mic: 'Play the V chord of the key of G (D)'
    },
    tablatura: {
        title: 'Reading tabs and their symbols',
        body: [
            'A <b>tablature</b> (tab) draws the <b>6 strings</b> as 6 lines. The <b>top line is string 1</b> (high E, the thinnest) and the bottom one is string 6 (low E): upside down compared with how you look at the guitar. The <b>numbers</b> are the fret you press; <b>0</b> is the open string.',
            '<b>Read it from left to right.</b> Numbers in the same column are played together (a chord); numbers one after another are played separately (a melody or an arpeggio). Tabs usually do not say how long each note lasts: listen to the song for the rhythm.',
            '<b>Technique symbols:</b> <b>h</b> = hammer-on (5h7: pick 5 and hammer 7 without picking), <b>p</b> = pull-off (7p5), <b>/</b> and <b>\\</b> = slide up or down (5/7), <b>b</b> = bend (7b9: push the string until it sounds like fret 9), <b>r</b> = release the bend, <b>~</b> = vibrato.',
            '<b>Other symbols:</b> <b>x</b> = muted note (a percussive hit), <b>PM</b> = palm mute (mute with the edge of your hand), <b>( )</b> = ghost or tied note, <b>&lt;12&gt;</b> = natural harmonic at fret 12, and <b>|</b> separates bars.',
            '<b>Example:</b> the string 2 line shows <b>1</b> and then <b>3</b>: you play C (fret 1) and then D (fret 3) on string 2. If one column shows 0 on string 1, 1 on string 2, 0 on string 3, 2 on string 4 and 3 on string 5, it is a C chord. The neck marks the two notes of the example.',
            '<b>Tab vs. sheet music:</b> sheet music says which note and how long, but not where to play it; tab says where to play it, but not always the rhythm. Many tabs include both. In the app, the arpeggios in the dictionary and in "How to play it" are shown as tab.'
        ],
        quiz: { q: 'In a tab, a 3 on the very top line means…', options: ['String 6, fret 3', 'String 1, fret 3', 'Open string 3'], explain: 'The top line is string 1 (high E), and the number is the fret: string 1, fret 3 (G).' },
        mic: 'Play what the tab says: string 2, fret 1 (C)',
        techniques: ['5h7 · hammer-on', '7p5 · pull-off', '5/7 · slide', '7b9 · bend', '7~ · vibrato']
    },
    menores: {
        title: 'Minor keys and relative keys',
        body: [
            'Every major key has a <b>relative minor</b> that uses exactly the same notes but starts on the 6th degree. The relative of <b>C major is A minor</b> (A B C D E F G); G major\'s is E minor and D major\'s is B minor. That is why they share a key signature.',
            '<b>Finding it on the guitar:</b> the relative minor is <b>3 frets below</b> the major. From C (string 5, fret 3) go down to A (open). From G (string 6, fret 3) go down to E (open).',
            '<b>Natural minor:</b> the minor scale as it is, with the chords <b>i, ii°, III, iv, v, VI and VII</b>. In A minor: Am, Bdim, C, Dm, Em, F and G.',
            '<b>Harmonic minor:</b> the 7th note is raised a semitone (G → G#). That turns the v chord <b>major (E or E7)</b>, which pulls strongly back to Am. That is why almost every song in A minor uses E or E7 instead of Em. It is also the "Arabic" or flamenco sound of the scale.',
            '<b>Melodic minor:</b> the 6th and 7th are raised going up (F# and G#). It belongs more to jazz and classical music; for accompanying songs, natural and harmonic minor are enough.',
            '<b>How to tell if a song is major or minor:</b> look at the chord it starts on and, above all, the one it ends and rests on. If it ends on Am and uses E or E7, it is in A minor; if it ends on C, in C major.'
        ],
        quiz: { q: 'What is the relative minor of G major?', options: ['E minor', 'D minor', 'A minor'], explain: 'Counting 3 frets down from G you reach E: E minor uses the same notes as G major.' },
        mic: 'Play an Am, the relative minor of C',
        listenChords: ['C', 'Am', 'Em', 'E7']
    },
    quintas: {
        title: 'The circle of fifths',
        body: [
            'The <b>circle of fifths</b> places the 12 keys like the hours on a clock. <b>C</b> is at the top; going clockwise each key is <b>a fifth higher</b>: C → G → D → A → E → B → F# … and anticlockwise, a fifth lower: C → F → Bb → Eb …',
            '<b>Sharps and flats:</b> each step clockwise adds a sharp (G has 1, D has 2, A has 3…) and each step anticlockwise a flat (F has 1, Bb has 2…). The keys on the right are the most comfortable on guitar.',
            '<b>Chords that go together sit side by side:</b> in any key, I is in the middle, IV to its left and V to its right. In C: F – <b>C</b> – G. The relative minors (Am, Em, Dm) sit on the inner ring, right next to them. Those six chords are the chords of the key.',
            '<b>Progressions around the circle:</b> moving anticlockwise sounds like "coming home". E7 → A7 → D7 → G7 → C is a classic jazz, swing and old-song progression; vi–ii–V–I (Am–Dm–G–C) is the short version.',
            '<b>What it is for:</b> knowing which chords to try in a song, transposing and songwriting. In <b>Tools › Scales and fifths</b> you have the interactive circle: tap a key to see its chords and play them with the Band.'
        ],
        quiz: { q: 'On the circle of fifths, which key is to the right of D?', options: ['G', 'A', 'E'], explain: 'Going right means up a fifth: from D to A, which has one more sharp.' },
        mic: 'Play the V of G on the circle: D',
        listenChords: ['F (IV)', 'C (I)', 'G (V)', 'Am (vi)']
    },
    cadencias: {
        title: 'Cadences: how phrases end',
        body: [
            'A <b>cadence</b> is the two or three chords that end a musical phrase. Just as spoken sentences have full stops, commas and questions, music has cadences that close, leave you hanging or surprise you.',
            '<b>Perfect (V → I):</b> G → C, or G7 → C. The full stop: it sounds "finished". Almost every song ends like this.',
            '<b>Plagal (IV → I):</b> F → C. A softer ending, the "amen" of hymns; also very common in rock and gospel.',
            '<b>Half cadence (… → V):</b> the phrase stops on V (C → G). It sounds like a question or a comma: it asks the song to continue. Typical at the end of a verse before the chorus.',
            '<b>Deceptive (V → vi):</b> you expect G to go to C and it goes to Am. It surprises and stretches the song before the real ending.',
            '<b>Andalusian (i – VII – VI – V):</b> Am – G – F – E, stepping down. It is the sound of flamenco and of much Spanish and Latin music; it ends on an E major that sounds like an open ending.'
        ],
        quiz: { q: 'A song in C plays G → Am just when you expected the ending. Which cadence is it?', options: ['Perfect', 'Deceptive', 'Plagal'], explain: 'V (G) goes to vi (Am) instead of I (C): the deceptive cadence fools the ear.' },
        mic: 'Finish the perfect cadence G7 → C by playing C'
    },
    modos: {
        title: 'The modes: Dorian, Mixolydian and friends',
        body: [
            'The <b>modes</b> are the major scale started on another of its notes. With the notes of C major (the white keys), starting on <b>D</b> gives the <b>Dorian</b> mode; on E, <b>Phrygian</b>; on F, <b>Lydian</b>; on G, <b>Mixolydian</b>; on A, <b>Aeolian</b> (natural minor) and on B, <b>Locrian</b>.',
            '<b>What matters is their sound</b>, which comes from one or two notes that differ from the normal major or minor scale. The neck shows the notes of C major: played over a Dm chord they sound like D Dorian.',
            '<b>Dorian (minor with a major 6th):</b> minor but bright. It fits progressions like Dm – G or Am – D. It is the sound of a lot of funk, Latin rock and Celtic music.',
            '<b>Mixolydian (major with a minor 7th):</b> major with a bluesy edge. It fits G – F – C or D – C – G (the bVII chord). Very classic rock and folk.',
            '<b>Lydian (major with a raised 4th):</b> major and "floating", soundtrack-like; over C – D. <b>Phrygian (minor with a minor 2nd):</b> dark and flamenco; over E – F, like the end of the Andalusian cadence.',
            '<b>How to use them:</b> you do not need new scales. If you know the major scale, you just change the chord you play it over. Start with Dorian and Mixolydian, the most common in songs.'
        ],
        quiz: { q: 'A song alternates G and F (the bVII chord). Which mode is it?', options: ['Dorian', 'Mixolydian', 'Lydian'], explain: 'F over G brings the minor 7th (F natural): the "bluesy" major sound of Mixolydian.' },
        mic: 'Play the root of the Dorian mode of C: D (open string 4)'
    },
    blues: {
        title: 'The blues scale and the "blue" note',
        body: [
            'The <b>blues scale</b> is the minor pentatonic plus <b>one extra note</b>: the flattened fifth, the famous <b>blue note</b>. In A: <b>A, C, D, Eb, E and G</b>. That passing note gives blues its gritty, crying sound.',
            '<b>In box 1 (fret 5):</b> it is the same position as the pentatonic, adding Eb at fret 6 of string 5 and fret 8 of string 3. The neck shows the whole scale.',
            '<b>How to use the blue note:</b> do not stop on it. Use it to pass between D and E (D – Eb – E), or push it slightly with a small bend. If you sit on it, it sounds out of tune; if you pass through it, it sounds like the blues.',
            '<b>The 12-bar blues:</b> the most common form. In A: A7 (4 bars) – D7 (2) – A7 (2) – E7 (1) – D7 (1) – A7 (1) – E7 (1). The same A blues scale works over the whole progression.',
            '<b>Practise it:</b> in <b>Rhythms</b> play the shuffle or the 12-bar blues and play the scale over it, first up and down, then short phrases that end on A.'
        ],
        quiz: { q: 'Which note does the A blues scale add to the A minor pentatonic?', options: ['F', 'Eb (D#)', 'B'], explain: 'The blue note is the flattened fifth: in A it is Eb, between D and E.' },
        mic: 'Play the blue note: string 5, fret 6 (Eb)'
    },
    notasguia: {
        title: 'Guide tones: improvising that follows the chords',
        body: [
            'With the pentatonic you can play over a whole song without thinking about the chords. The next step is <b>aiming for the notes of each chord</b> when it changes: your phrases then "draw" the harmony and sound intentional.',
            '<b>Guide tones</b> are the <b>3rd and 7th</b> of each chord, because they say whether it is major or minor and whether it is a seventh chord. The bass and the accompaniment are already playing the root and fifth.',
            '<b>They barely move:</b> in G7 → C, the 3rd of G7 (<b>B</b>) rises a semitone to the root of C, and the 7th of G7 (<b>F</b>) falls a semitone to the 3rd of C (<b>E</b>). Those semitone resolutions are what make a phrase "fit".',
            '<b>The neck</b> shows those notes: B (blue, the 3rd) and F (purple, the 7th) of G7 on strings 2 and 1, right next to C (root) and E (3rd) of the C chord.',
            '<b>How to practise:</b> play a slow progression (Dm7 – G7 – Cmaj7) and, on each chord change, make your first note its 3rd. Then try ending phrases on the 3rd of the next chord.'
        ],
        quiz: { q: 'In G7 → C, which note of C does the 7th of G7 (F) resolve to?', options: ['C (the root)', 'E (the 3rd)', 'G (the 5th)'], explain: 'F falls a semitone to E, the 3rd of C. It is the most typical guide-tone resolution.' },
        mic: 'Play the 3rd of G7: B (open string 2)',
        listenChords: ['G7', 'C', 'Dm7', 'Cmaj7']
    },
    afinacion: {
        title: 'Tuning by ear and harmonics',
        body: [
            'The Trasteo tuner is the easiest option, but knowing how to <b>tune by ear</b> saves you when you have no tuner and trains your ear a lot. You only need one string in tune (for example string 6 on E) and tune the others to it.',
            '<b>Fifth-fret method:</b> press string 6 at fret 5 (A) and tune open string 5 until they sound the same. Then string 5 at fret 5 to tune string 4, and string 4 at fret 5 for string 3. <b>Exception:</b> for string 2, press string 3 at <b>fret 4</b>. Then string 2 at fret 5 for string 1. The neck marks those frets.',
            '<b>How to tell they match:</b> when two almost identical notes sound together you hear a <b>wobble or pulsing</b> ("beating"). The slower it is, the closer you are; when it disappears, they are in tune. Listen to the unison and the near-unison below.',
            '<b>Natural harmonics:</b> rest your finger on the string, without pressing, right above the fret wire at fret 12, 7 or 5, and pick: a clean bell-like note comes out. The harmonic at <b>fret 5 of one string</b> is the same note as the one at <b>fret 7 of the next string</b>, which makes the beating easy to compare.',
            '<b>Final check:</b> the fret-12 harmonic should sound the same as the note pressed at fret 12. If the pressed note is sharper or flatter, the guitar needs its intonation adjusted at the bridge.'
        ],
        quiz: { q: 'With the fifth-fret method, which fret of string 3 do you use to tune string 2?', options: ['Fret 5', 'Fret 4', 'Fret 7'], explain: 'Between string 3 (G) and string 2 (B) there are only 4 semitones, so you use fret 4.' },
        mic: 'Play open string 5 (A) and check it is in tune',
        listen: ['Unison', 'Almost unison', 'Octave']
    },
    dinamica: {
        title: 'Dynamics and articulation: playing with expression',
        body: [
            'Two guitarists can play the same chords and sound very different. The difference is <b>dynamics</b> (loud or soft) and <b>articulation</b> (long, short or muted notes).',
            '<b>Dynamics:</b> <i>p</i> (piano) is soft and <i>f</i> (forte) loud; <i>crescendo</i> means getting louder and <i>diminuendo</i> softer. A simple trick: soft verse with the thumb or a light strum, loud chorus. The song grows without changing a single chord.',
            '<b>Accents (&gt;):</b> one stroke louder than the rest. They define the style: in rock, beats 2 and 4; in reggae, the offbeat. In <b>Rhythms</b>, accented strokes are highlighted.',
            '<b>Staccato and legato:</b> staccato means short, separated notes (on guitar, relax your fretting hand right after the stroke, as in funk and reggae); legato means connected notes, letting them ring or using hammer-ons and pull-offs.',
            '<b>Palm mute (PM):</b> rest the edge of your picking hand on the strings, right next to the bridge, and play: it sounds muted and punchy. It is the basis of rock and punk. Too far from the bridge and the notes choke completely.',
            '<b>Practise it:</b> play the same progression four times: soft, loud, palm-muted and staccato. Record yourself with the Looper and hear how the song changes.'
        ],
        quiz: { q: 'Which technique means resting the edge of your picking hand next to the bridge?', options: ['Staccato', 'Palm mute', 'Legato'], explain: 'Palm mute partly mutes the strings with the picking hand resting next to the bridge.' },
        mic: 'Play an E, first soft and then loud'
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
