// Ritmos de «Aprende» y parejas de «Cambios en un minuto», copiados literalmente de index.html con
// scripts/extract-learn.cjs (no se reescriben a mano).
export type RhythmCatId = 'flamenco' | 'latino' | 'pop' | 'groove' | 'jazz' | 'tecnica';
export interface RhythmCat { id: RhythmCatId; name: string; icon: string }
export interface Rhythm {
  id: string; cat: RhythmCatId; name: string; compas: string; bpm: number; beats: number; sub: number; strum: string; accents: number[];
  bars?: string[]; harm?: [number, string][]; labels?: string[]; fingers?: string[]; desc: string; tip: string; salto: string | null; mastil: string | null;
  /** Progresiones que suenan a este ritmo (nombre y un acorde por compás). Nuevas en la v3. */
  progs?: [string, string[]][];
  /** Ritmo nuevo de la v3 (la app clásica no lo tiene). */
  v3?: boolean;
}

export const RHYTHM_CATS: RhythmCat[] = [
    { id: 'flamenco', name: 'Flamenco', icon: 'fa-fan' },
    { id: 'latino', name: 'Latino y Sudamérica', icon: 'fa-sun' },
    { id: 'pop', name: 'Pop, rock y balada', icon: 'fa-guitar' },
    { id: 'groove', name: 'Funk, reggae y groove', icon: 'fa-record-vinyl' },
    { id: 'jazz', name: 'Jazz y bossa', icon: 'fa-champagne-glasses' },
    { id: 'tecnica', name: 'Técnicas de mano', icon: 'fa-hand' }
];
export const RHYTHM_LIBRARY: Rhythm[] = [
    // ---- Flamenco ----
    { id: 'rumba', cat: 'flamenco', name: 'Rumba flamenca', compas: '4/4', bpm: 100, beats: 4, sub: 2, strum: 'DUXUDUXU', accents: [2, 6], bars: ['Am', 'G', 'F', 'E'],
      desc: 'Compás de cuatro tiempos con el golpe (✕) en el 2 y en el 4. La mano derecha no para: abajo, arriba, golpe, arriba.', tip: 'Empieza lento y deja que la muñeca suelte; el golpe es con los dedos estirados sobre las cuerdas.', salto: 'rumba', mastil: 'rumba', progs: [['Cadencia andaluza', ['Am', 'G', 'F', 'E']], ['Rumba en Mi', ['E', 'F', 'G', 'F']], ['Menor con cuarto', ['Am', 'Dm', 'E', 'Am']]] },
    { id: 'tangos', cat: 'flamenco', name: 'Tangos', compas: '4/4', bpm: 105, beats: 4, sub: 2, strum: 'R-D-X-D-', accents: [2, 4, 6], bars: ['Am', 'G', 'F', 'E'],
      desc: 'Cuatro tiempos con un detalle clave: las palmas suenan en el 2, el 3 y el 4, y el 1 se deja en silencio. La guitarra abre el compás con un rasgueo.', tip: 'Cuenta en voz alta «(1) 2 3 4» y da palmas solo en los números que suenan.', salto: 'tangos', mastil: 'tangos', progs: [['Cadencia andaluza', ['Am', 'G', 'F', 'E']], ['Por medio (Mi)', ['E', 'F', 'E', 'F']]] },
    { id: 'sevillanas', cat: 'flamenco', name: 'Sevillanas', compas: '3/4', bpm: 120, beats: 3, sub: 2, strum: 'R-D-D-', accents: [0], bars: ['A', 'D', 'E7', 'A'],
      desc: 'Ritmo ternario, de tres en tres, con el peso en el primer tiempo. Las palmas marcan los tres tiempos con el primero más fuerte.', tip: 'Piensa «UN-dos-tres». El rasgueo del 1 abre cada compás.', salto: 'sevillanas', mastil: 'sevillanas', progs: [['Mayor (I-IV-V)', ['A', 'D', 'E7', 'A']], ['En Mi', ['E', 'A', 'B7', 'E']]] },
    { id: 'solea', cat: 'flamenco', name: 'Soleá', compas: '12 tiempos', bpm: 100, beats: 12, sub: 1, strum: 'DDRDDRDRDRDR', accents: [2, 5, 7, 9, 11],
      labels: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'], harm: [[0, 'E'], [3, 'F'], [6, 'E'], [8, 'F'], [10, 'E']],
      desc: 'El compás de doce tiempos más pausado y solemne. Los acentos caen en el 3, 6, 8, 10 y 12: dos grupos de tres y tres de dos.', tip: 'Dibuja un reloj de 12 y marca los acentos. Muchos palos usan esta misma rueda.', salto: 'solea', mastil: 'solea', progs: [['Por arriba (Mi)', ['E', 'F', 'G', 'F']]] },
    { id: 'alegrias', cat: 'flamenco', name: 'Alegrías', compas: '12 tiempos', bpm: 130, beats: 12, sub: 1, strum: 'DDRDDRDRDRDR', accents: [2, 5, 7, 9, 11],
      labels: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'], harm: [[0, 'E'], [2, 'B7'], [9, 'E']],
      desc: 'Mismo reloj de 12 tiempos que la soleá pero en tono mayor y más vivo. Es de la familia de las cantiñas.', tip: 'Fíjate en el cambio de acorde que llega justo en el acento del 3 y vuelve en el 10.', salto: 'alegrias', mastil: 'alegrias', progs: [['En La mayor', ['A', 'E7', 'A', 'E7']], ['En Mi mayor', ['E', 'B7', 'E', 'B7']]] },
    { id: 'buleria', cat: 'flamenco', name: 'Bulería', compas: '12 tiempos', bpm: 160, beats: 12, sub: 1, strum: 'RDDRDDRDRDRD', accents: [0, 3, 6, 8, 10],
      labels: ['12', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'], harm: [[0, 'A7'], [3, 'A#'], [6, 'A7'], [8, 'A#'], [10, 'A7']],
      desc: 'El palo más festivo. Usa el reloj de 12 pero se cuenta empezando en el 12, con acentos en 12, 3, 6, 8 y 10. Aquí va despacio para aprenderlo.', tip: 'Cuando lo domines, sube el tempo poco a poco: la bulería real va mucho más rápida.', salto: 'buleria', mastil: 'buleria', progs: [['Por medio (La)', ['A', 'Bb', 'A', 'Bb']], ['Cadencia andaluza', ['Am', 'G', 'F', 'E']]] },
    { id: 'seguiriya', cat: 'flamenco', name: 'Seguiriya', compas: '12 corcheas (2+2+3+3+2)', bpm: 140, beats: 12, sub: 1, strum: 'R-D-R--D--R-', accents: [0, 2, 4, 7, 10],
      labels: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'], harm: [[0, 'A7'], [4, 'A#'], [7, 'A7']],
      desc: 'Cinco apoyos desiguales: corto, corto, largo, largo, corto (2+2+3+3+2). Es uno de los palos más hondos y dramáticos.', tip: 'Cuenta «UN-dos, TRES-cuatro, CIN-co-seis, SIE-te-ocho-nueve, DIEZ-once-doce».', salto: 'seguiriya', mastil: null },
    { id: 'guajira', cat: 'flamenco', name: 'Guajira', compas: '12 tiempos (6/8 + 3/4)', bpm: 110, beats: 12, sub: 1, strum: 'RDDRDDRDRDRD', accents: [0, 3, 6, 8, 10],
      labels: ['12', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'], harm: [[0, 'A'], [3, 'E7'], [6, 'A'], [8, 'E7'], [10, 'A']],
      desc: 'Palo de ida y vuelta, con aire caribeño y tono mayor. Alterna un compás de 6/8 con uno de 3/4.', tip: 'Es una buena puerta a la bulería: mismos acentos, tempo más tranquilo.', salto: 'guajira', mastil: null, progs: [['Mayor', ['A', 'D', 'E7', 'A']]] },
    // ---- Latino y Sudamérica ----
    { id: 'son', cat: 'latino', name: 'Son cubano / Salsa (clave 3-2)', compas: '2 × 4/4', bpm: 100, beats: 8, sub: 2, strum: 'D--D--D---D-D---', accents: [0, 3, 6, 10, 12], harm: [[0, 'C'], [8, 'G7']],
      desc: 'La clave es el esqueleto de la música cubana: tres golpes en el primer compás y dos en el segundo. Todo lo demás se ordena alrededor de ella.', tip: 'Da palmas solo en la clave mientras alguien toca; luego tócala tú en la guitarra.', salto: 'son', mastil: 'son', progs: [['Montuno II-V-I', ['Dm7', 'G7', 'C', 'C']], ['Menor', ['Am', 'E7', 'Am', 'E7']]] },
    { id: 'bolero', cat: 'latino', name: 'Bolero', compas: '4/4', bpm: 72, beats: 4, sub: 2, strum: 'P-DUP-DU', accents: [0, 4], bars: ['Am', 'Dm', 'E7', 'Am'],
      desc: 'Romántico y cadencioso: bajo con el pulgar en el 1 y el 3, y acordes suaves entre medias.', tip: 'El bajo manda: que suene claro y el resto, más suave.', salto: 'bolero', mastil: 'bolero', progs: [['Romántico menor', ['Am', 'Dm', 'E7', 'Am']], ['Con séptimas', ['Cmaj7', 'Am7', 'Dm7', 'G7']]] },
    { id: 'bachata', cat: 'latino', name: 'Bachata', compas: '4/4', bpm: 128, beats: 4, sub: 2, strum: 'P-DUD-X-', accents: [6], bars: ['Am', 'Dm', 'E7', 'Am'],
      desc: 'Ritmo dominicano de cuatro tiempos con un golpe característico en el 4, el mismo tiempo en el que se marca el paso de baile.', tip: 'Siente el «golpecito» del 4 como el final de cada frase.', salto: 'bachata', mastil: 'bachata', progs: [['Clásica', ['Am', 'Dm', 'E7', 'Am']], ['Mayor', ['C', 'G', 'Am', 'F']]] },
    { id: 'merengue', cat: 'latino', name: 'Merengue', compas: '2/4', bpm: 120, beats: 4, sub: 2, strum: 'D-DUD-DU', accents: [0, 4], bars: ['C', 'G7'],
      desc: 'Rápido y alegre, en compás de dos. La guitarra rellena con rasgueos cortos y muy pegados al tempo.', tip: 'Rasgueos cortos y apagados; no dejes sonar los acordes.', salto: 'merengue', mastil: 'merengue', progs: [['Dos acordes', ['C', 'G7']], ['I-IV-V', ['G', 'C', 'D7', 'G']]] },
    { id: 'cumbia', cat: 'latino', name: 'Cumbia', compas: '4/4', bpm: 92, beats: 4, sub: 2, strum: 'XUXUXUXU', accents: [1, 3, 5, 7], bars: ['C', 'C', 'G7', 'G7'],
      desc: 'De Colombia a todo el continente. El güiro hace «chi-chi-chic» y la guitarra responde en el contratiempo.', tip: 'Golpe abajo apagado y acorde arriba en el «y» de cada tiempo.', salto: 'cumbia', mastil: 'cumbia', progs: [['Típica', ['Am', 'G', 'C', 'E7']], ['Dos acordes', ['D', 'A7']]] },
    { id: 'chacarera', cat: 'latino', name: 'Chacarera', compas: '6/8 (sesquiáltera)', bpm: 66, beats: 2, sub: 3, strum: 'D-UD-X', accents: [0, 5], bars: ['Am', 'E7', 'Am', 'E7'],
      desc: 'Folclore argentino en 6/8 que juega a la vez con el 3/4: se siente en dos y en tres. Ese doble pulso se llama sesquiáltera.', tip: 'Marca el pie en 1 y 4 y nota cómo el golpe del 6 empuja hacia el siguiente compás.', salto: 'chacarera', mastil: 'chacarera', progs: [['Menor', ['Am', 'E7', 'Am', 'E7']], ['Con cuarto', ['Dm', 'A7', 'Dm', 'Gm']]] },
    { id: 'zamba', cat: 'latino', name: 'Zamba', compas: '6/8 lento', bpm: 52, beats: 2, sub: 3, strum: 'D--DU-', accents: [0, 3], bars: ['Am', 'Dm', 'E7', 'Am'],
      desc: 'Pariente lento de la chacarera, elegante y melancólica. Se baila con pañuelo.', tip: 'Deja respirar cada rasgueo: aquí el silencio también es parte del ritmo.', salto: 'zamba', mastil: null, progs: [['Menor', ['Em', 'B7', 'Em', 'Am']]] },
    { id: 'huayno', cat: 'latino', name: 'Huayno', compas: '2/4', bpm: 70, beats: 2, sub: 4, strum: 'D--DD-D-', accents: [0, 4], bars: ['Am', 'C', 'G', 'Am'],
      desc: 'Ritmo andino de Perú y Bolivia: una nota larga seguida de dos cortas que le dan un aire saltarín.', tip: 'Piensa «laaar-go cor-to cor-to».', salto: 'huayno', mastil: 'huayno', progs: [['Andino', ['Am', 'C', 'G', 'Am']]] },
    { id: 'samba', cat: 'latino', name: 'Samba', compas: '2/4', bpm: 70, beats: 2, sub: 4, strum: 'P-UUP-UU', accents: [3, 7], bars: ['Am', 'E7'],
      desc: 'Brasil en estado puro: bajo en cada tiempo y acordes en semicorcheas sincopadas.', tip: 'El bajo es el surdo de la batucada; los dedos, el tamborim.', salto: 'samba', mastil: null, progs: [['II-V', ['Dm7', 'G7', 'Cmaj7', 'A7']]] },
    { id: 'milonga', cat: 'latino', name: 'Milonga', compas: '2/4 (3+3+2)', bpm: 80, beats: 2, sub: 4, strum: 'P--D--D-', accents: [0, 3, 6], bars: ['E7', 'Am'],
      desc: 'Rioplatense y anterior al tango. Agrupa las corcheas en 3+3+2, el mismo esqueleto que la rumba.', tip: 'Acentúa los tres golpes y deja que el bajo marque el paso.', salto: 'milonga', mastil: null, progs: [['Menor', ['Em', 'B7', 'Em', 'B7']]] },
    { id: 'tango', cat: 'latino', name: 'Tango / Habanera', compas: '2/4', bpm: 70, beats: 4, sub: 2, strum: 'D--DD-D-', accents: [0, 3, 4], bars: ['Dm', 'A7'],
      desc: 'La habanera es la célula rítmica que viajó de Cuba al Río de la Plata y dio forma al tango.', tip: 'Marca bien el puntillo del primer tiempo.', salto: 'habanera', mastil: null, progs: [['Menor', ['Am', 'E7', 'Am', 'Dm']]] },
    { id: 'dembow', cat: 'latino', name: 'Reggaetón (dembow)', compas: '4/4', bpm: 92, beats: 2, sub: 4, strum: 'X--XX-X-', accents: [3, 6], bars: ['Am', 'F', 'C', 'G'],
      desc: 'El patrón del dembow: bombo en cada tiempo y la caja en el «3+3+2». Con guitarra se toca con golpes apagados.', tip: 'Es la misma familia rítmica que la rumba y la milonga: ¡fíjate!', salto: 'dembow', mastil: null, progs: [['Urbano', ['Am', 'F', 'C', 'G']], ['Menor', ['Em', 'C', 'G', 'D']]] },
    // ---- Pop, rock y balada ----
    { id: 'universal', cat: 'pop', name: 'El rasgueo universal', compas: '4/4', bpm: 90, beats: 4, sub: 2, strum: 'D-DU-UDU', accents: [0, 4], bars: ['C', 'G', 'Am', 'F'],
      desc: 'Abajo, abajo-arriba, arriba-abajo-arriba. Sirve para miles de canciones pop y de fogata.', tip: 'La mano baja y sube siempre al ritmo, aunque a veces no toque las cuerdas.', salto: 'universal', mastil: 'pop', progs: [['La de mil canciones', ['G', 'D', 'Em', 'C']], ['Pop clásico', ['C', 'Am', 'F', 'G']], ['En Re', ['D', 'A', 'Bm', 'G']]] },
    { id: 'baladalenta', cat: 'pop', name: 'Balada lenta', compas: '4/4', bpm: 66, beats: 4, sub: 2, strum: 'D---D-U-', accents: [0, 4], bars: ['C', 'Am', 'F', 'G'],
      desc: 'Pocas notas y mucho espacio. Ideal para canciones lentas y para acompañar la voz.', tip: 'Deja sonar el primer rasgueo entero antes de seguir.', salto: 'baladalenta', mastil: 'ballad', progs: [['Balada', ['C', 'Am', 'F', 'G']], ['Descendente', ['G', 'D', 'Em', 'C']]] },
    { id: 'balada68', cat: 'pop', name: 'Balada 6/8', compas: '6/8', bpm: 60, beats: 2, sub: 3, strum: 'D-UDUU', accents: [0, 3], bars: ['C', 'Am', 'F', 'G'],
      desc: 'Se cuenta en dos tiempos de tres corcheas: «UN-dos-tres, DOS-dos-tres». Muy usada en baladas soul y rock lento.', tip: 'Balancea el cuerpo en dos, no en seis.', salto: 'balada68', mastil: 'balada68', progs: [['Años 50', ['C', 'Am', 'F', 'G']], ['Menor', ['Am', 'F', 'C', 'G']]] },
    { id: 'rock', cat: 'pop', name: 'Rock (corcheas abajo)', compas: '4/4', bpm: 120, beats: 4, sub: 2, strum: 'DDDDDDDD', accents: [0, 2, 4, 6], bars: ['C', 'F', 'G', 'F'],
      desc: 'Todo hacia abajo y constante, como un motor. Con acordes de quinta suena a rock clásico.', tip: 'Apaga un poco con la palma derecha para un sonido más compacto.', salto: 'eighths', mastil: 'rock', progs: [['Rock en Mi', ['E', 'G', 'A', 'E']], ['I-IV-V', ['A', 'D', 'E', 'A']]] },
    { id: 'country', cat: 'pop', name: 'Country / Folk (bajo-acorde)', compas: '4/4', bpm: 104, beats: 4, sub: 2, strum: 'P-DUP-DU', accents: [0, 4], bars: ['C', 'F', 'C', 'G'],
      desc: 'Bajo con el pulgar en el 1 y el 3 y rasgueo en medio. El sello de la música folk y country.', tip: 'Alterna el bajo entre la raíz y otra nota del acorde.', salto: 'country', mastil: 'folk', progs: [['I-IV-V', ['G', 'C', 'D', 'G']], ['Con dominante', ['C', 'Am', 'D7', 'G']]] },
    { id: 'vals', cat: 'pop', name: 'Vals (3/4)', compas: '3/4', bpm: 96, beats: 3, sub: 2, strum: 'P-D-D-', accents: [0], bars: ['C', 'G7', 'G7', 'C'],
      desc: 'Bajo fuerte en el 1 y dos acordes suaves en el 2 y el 3: «bum-chas-chas».', tip: 'Que el bajo sea claramente más fuerte que los acordes.', salto: 'vals34', mastil: 'waltz', progs: [['Mayor', ['G', 'D7', 'G', 'C']]] },
    { id: 'shuffle', cat: 'pop', name: 'Blues shuffle', compas: '12/8', bpm: 80, beats: 4, sub: 3, strum: 'D-UD-UD-UD-U', accents: [0, 3, 6, 9], bars: ['A7', 'D7', 'A7', 'E7'],
      desc: 'Corcheas «de galope»: largas y cortas. Es la base del blues y del rock and roll.', tip: 'Di «chá-ca chá-ca» y toca con ese balanceo.', salto: 'blues', mastil: 'blues', progs: [['Blues en Mi', ['E7', 'A7', 'E7', 'B7']], ['Blues en La', ['A7', 'D7', 'A7', 'E7']]] },
    { id: 'powerballad', cat: 'pop', name: 'Balada rock (power ballad)', compas: '4/4', bpm: 72, beats: 4, sub: 2, strum: 'D---D-DU', accents: [0, 4], bars: ['C', 'G', 'Am', 'F'],
      desc: 'Empieza sobria y crece en el estribillo: acordes largos que se dejan sonar y un pequeño empujón al final del compás.', tip: 'Toca la estrofa suave y el estribillo con más fuerza: la dinámica es la clave.', salto: 'powerballad', mastil: 'ballad', progs: [['Épica', ['D', 'A', 'Bm', 'G']]] },
    { id: 'baladasoul', cat: 'pop', name: 'Balada soul (12/8)', compas: '12/8', bpm: 56, beats: 4, sub: 3, strum: 'D-UD-UD-UD-U', accents: [0, 6], bars: ['C', 'Am', 'F', 'G'],
      desc: 'Cuatro tiempos lentos, cada uno dividido en tres. Es el balanceo de las baladas soul y del doo-wop.', tip: 'Siente el «uno-dos-tres» dentro de cada tiempo, muy relajado.', salto: 'baladasoul', mastil: 'balada68', progs: [['Soul', ['C', 'Am', 'Dm', 'G7']]] },
    { id: 'baladalatina', cat: 'pop', name: 'Balada latina', compas: '4/4', bpm: 76, beats: 4, sub: 2, strum: 'P-DUP-UD', accents: [0, 4], bars: ['Am', 'F', 'C', 'G'],
      desc: 'Mezcla el bajo del bolero con un rasgueo pop. Muy usada en la canción romántica en español.', tip: 'Que el bajo y el rasgueo se oigan como dos instrumentos distintos.', salto: 'baladalatina', mastil: 'bolero', progs: [['Latina', ['Am', 'F', 'C', 'G']]] },
    { id: 'balada16', cat: 'pop', name: 'Balada en semicorcheas', compas: '4/4', bpm: 64, beats: 2, sub: 4, strum: 'D--UD-UD', accents: [0, 4], bars: ['C', 'G', 'Am', 'F'],
      desc: 'Más movida por dentro sin perder la calma: el rasgueo rellena las semicorcheas con algunas pausas.', tip: 'Mano en movimiento constante; solo cambia cuándo tocas las cuerdas.', salto: 'balada16', mastil: 'ballad', progs: [['Moderna', ['Em', 'C', 'G', 'D']]] },
    { id: 'galope', cat: 'pop', name: 'Galope rockero', compas: '4/4', bpm: 110, beats: 2, sub: 4, strum: 'D-DDD-DD', accents: [0, 4], bars: ['Em', 'C', 'G', 'D'],
      desc: 'Larga-corta-corta, como un caballo al galope. Muy del rock y del metal clásico.', tip: 'Apaga con la palma derecha y toca solo las cuerdas graves.', salto: 'galope', mastil: 'rock', progs: [['Galope', ['Em', 'D', 'C', 'D']]] },
    { id: 'poppunk', cat: 'pop', name: 'Pop punk', compas: '4/4', bpm: 165, beats: 4, sub: 2, strum: 'DDDDDDDD', accents: [0, 2, 4, 6], bars: ['C', 'G', 'Am', 'F'],
      desc: 'Corcheas hacia abajo, rápidas y con energía. Mismo patrón que el rock pero al doble de velocidad.', tip: 'Relaja el brazo: la velocidad sale de la muñeca, no del hombro.', salto: 'poppunk', mastil: 'rock', progs: [['Pop punk', ['C', 'G', 'Am', 'F']], ['En Re', ['D', 'A', 'Bm', 'G']]] },
    // ---- Técnicas de mano derecha ----
    { id: 'abanico', cat: 'tecnica', name: 'Abanico', compas: 'Tresillos', bpm: 60, beats: 2, sub: 3, strum: 'apuapu', accents: [0, 3], bars: ['E', 'F'],
      fingers: ['dedos ↓', 'p ↓', 'p ↑', 'dedos ↓', 'p ↓', 'p ↑'],
      desc: 'Rasgueo flamenco de tres golpes encadenados en tresillo, con un movimiento circular de la mano. Una forma común: dedos hacia abajo, pulgar hacia abajo y pulgar hacia arriba (hay variantes según la escuela).', tip: 'Empieza muy lento y busca que los tres golpes suenen igual de fuertes y separados por el mismo tiempo.', salto: 'abanico', mastil: null },
    { id: 'rasgueo4', cat: 'tecnica', name: 'Rasgueo continuo de cuatro', compas: 'Semicorcheas', bpm: 60, beats: 2, sub: 4, strum: 'DDDDDDDD', accents: [0, 4], bars: ['E', 'F'],
      fingers: ['e', 'a', 'm', 'i', 'e', 'a', 'm', 'i'],
      desc: 'Los dedos salen uno detrás de otro desde el puño cerrado: meñique (e), anular, medio e índice. Suena como un redoble continuo.', tip: 'Abre cada dedo por separado; si salen juntos suena a un solo golpe.', salto: 'rasgueo4', mastil: null },
    { id: 'alzapua', cat: 'tecnica', name: 'Alzapúa', compas: 'Tresillos', bpm: 70, beats: 2, sub: 3, strum: 'PuPPuP', accents: [0, 3], bars: ['E', 'F'],
      fingers: ['p ↓ bajo', 'p ↑', 'p ↓', 'p ↓ bajo', 'p ↑', 'p ↓'],
      desc: 'Técnica de pulgar: una nota grave, las cuerdas hacia arriba y otra vez abajo, como un martillo que sube y baja.', tip: 'El pulgar va rígido como una púa; apoya la muñeca para controlar el golpe.', salto: 'alzapua', mastil: null },
    { id: 'golpe', cat: 'tecnica', name: 'Golpe de rumba', compas: '4/4', bpm: 90, beats: 4, sub: 2, strum: 'DUXUDUXU', accents: [2, 6], bars: ['Am', 'E'],
      fingers: ['i/m ↓', 'i ↑', 'golpe', 'i ↑', 'i/m ↓', 'i ↑', 'golpe', 'i ↑'],
      desc: 'El golpe se da apoyando los dedos estirados sobre las cuerdas a la vez que suenan, para que quede un «chas» seco. Es el motor de la rumba.', tip: 'El golpe no es fuerte, es seco: apaga a la vez que golpeas.', salto: 'rumba', mastil: 'rumba' },
    // ---- Funk, reggae y groove ----
    { id: 'funk', cat: 'groove', name: 'Funk (semicorcheas)', compas: '4/4', bpm: 92, beats: 4, sub: 4, strum: 'DXUXXUDUXUDXDXUX', accents: [0, 6, 10, 12], bars: ['Em7', 'A7'],
      desc: 'La mano derecha va en semicorcheas sin parar; los golpes apagados (✕) dan el «chuk» funky.', tip: 'Afloja la mano izquierda para apagar y aprieta solo en los acentos.', salto: 'funk', mastil: 'funky', progs: [['Menor dórico', ['Em7', 'A7']], ['En La menor', ['Am7', 'D7']]] },
    { id: 'reggae', cat: 'groove', name: 'Reggae (skank)', compas: '4/4', bpm: 76, beats: 4, sub: 2, strum: '-U-U-U-U', accents: [1, 3, 5, 7], bars: ['C', 'F', 'G', 'F'],
      desc: 'La guitarra solo toca en el contratiempo, cortito y hacia arriba. El tiempo fuerte se lo deja al bajo.', tip: 'Acorde corto: suelta la presión justo después de tocar.', salto: 'reggae', mastil: 'reggae', progs: [['I-IV-V', ['C', 'F', 'G', 'F']], ['Roots menor', ['Am', 'Dm', 'Em', 'Am']], ['Lovers rock', ['G', 'Em', 'C', 'D']]] },
    { id: 'ska', cat: 'groove', name: 'Ska', compas: '4/4', bpm: 150, beats: 4, sub: 2, strum: '-U-U-U-U', accents: [1, 3, 5, 7], bars: ['C', 'Am', 'F', 'G'],
      desc: 'El hermano rápido del reggae: mismos contratiempos pero con mucha más energía.', tip: 'Muñeca suelta; si te tensas no llegarás al tempo.', salto: 'ska', mastil: null, progs: [['Rápido', ['C', 'Am', 'F', 'G']], ['I-IV-V', ['G', 'C', 'D', 'C']]] },
    { id: 'funkscratch', cat: 'groove', name: 'Funk «chicken scratch»', compas: '4/4', bpm: 96, beats: 4, sub: 4, strum: 'XXXXDXXXXXXXDXXU', accents: [4, 12], bars: ['E7'],
      desc: 'Semicorcheas apagadas sin parar (el «rasca-rasca») y el acorde suena solo en el 2 y en el 4, muy corto.', tip: 'Toca cerca del puente y con poca presión en la mano izquierda: lo apagado debe sonar seco, sin notas.', salto: null, mastil: 'funky', progs: [['Un acorde en Mi', ['E7']], ['Un acorde en La', ['A7']]], v3: true },
    { id: 'funkdisco', cat: 'groove', name: 'Funk disco', compas: '4/4', bpm: 112, beats: 4, sub: 4, strum: 'DUDUDUDUDUDUDUDU', accents: [2, 6, 10, 14], bars: ['Am7', 'D7'],
      desc: 'Semicorcheas continuas con el acento en el contratiempo de cada tiempo: la guitarra rítmica de la música disco y del funk bailable.', tip: 'La muñeca no para nunca; el acento se consigue apretando un poco más justo en las casillas doradas.', salto: null, mastil: 'funky', progs: [['Disco menor', ['Am7', 'D7']], ['Disco descendente', ['Fmaj7', 'Em7', 'Dm7', 'Cmaj7']]], v3: true },
    { id: 'funkminor', cat: 'groove', name: 'Funk menor (dos acordes)', compas: '4/4', bpm: 94, beats: 4, sub: 4, strum: 'D-XUX-DUX-XUD-XU', accents: [0, 7, 12], bars: ['Em7', 'A7'],
      desc: 'Un acorde menor y uno dominante que se alternan cada compás; las síncopas caen entre los tiempos y los apagados rellenan.', tip: 'Cuenta «1 e y a» en voz alta y marca fuerte solo las casillas doradas.', salto: null, mastil: 'funky', progs: [['Menor dórico', ['Em7', 'A7']], ['En Re menor', ['Dm7', 'G7']]], v3: true },
    { id: 'funkonechord', cat: 'groove', name: 'Funk de un acorde', compas: '4/4', bpm: 104, beats: 4, sub: 4, strum: 'D-X-XUX-D-XUX-DU', accents: [0, 8, 14], bars: ['E7'],
      desc: 'Todo sobre un solo acorde: el interés está en el ritmo. Muy típico del funk de los años 60 y 70.', tip: 'Grábate con el móvil: si cada compás suena igual que el anterior, vas bien.', salto: null, mastil: 'funky', progs: [['En Mi', ['E7']], ['En Re', ['D7']]], v3: true },
    { id: 'onedrop', cat: 'groove', name: 'Reggae «one drop»', compas: '4/4', bpm: 70, beats: 4, sub: 2, strum: '--D---D-', accents: [2, 6], bars: ['Am', 'Dm'],
      desc: 'La guitarra solo suena en el 2 y en el 4, muy corta, y la batería deja vacío el 1. Es el reggae más relajado.', tip: 'Corta el acorde enseguida levantando un poco los dedos de la mano izquierda.', salto: null, mastil: 'reggae', progs: [['Roots menor', ['Am', 'Dm']], ['Mayor', ['G', 'C', 'D', 'C']]], v3: true },
    { id: 'doubleskank', cat: 'groove', name: 'Reggae doble skank', compas: '4/4', bpm: 80, beats: 4, sub: 4, strum: '--DU--DU--DU--DU', accents: [2, 6, 10, 14], bars: ['C', 'G', 'Am', 'F'],
      desc: 'En cada contratiempo, dos golpes muy rápidos (abajo y arriba): «chk-chk». Empuja más que el skank sencillo.', tip: 'Los dos golpes son un solo gesto de muñeca, como sacudir agua de la mano.', salto: null, mastil: 'reggae', progs: [['Pop reggae', ['C', 'G', 'Am', 'F']], ['Menor', ['Em', 'D', 'C', 'D']]], v3: true },
    { id: 'rocksteady', cat: 'groove', name: 'Rocksteady', compas: '4/4 (shuffle)', bpm: 84, beats: 4, sub: 3, strum: '--U--U--U--U', accents: [2, 5, 8, 11], bars: ['G', 'Em', 'C', 'D'],
      desc: 'El antecesor del reggae: el contratiempo llega con aire de shuffle, un poco tarde, y suena más a soul.', tip: 'Piensa en tresillos «1-y-a» y toca solo en la «a».', salto: null, mastil: 'reggae', progs: [['Soul jamaicano', ['G', 'Em', 'C', 'D']], ['Con séptimas', ['C', 'Am', 'Dm7', 'G7']]], v3: true },
    { id: 'soul', cat: 'groove', name: 'Soul / Motown', compas: '4/4', bpm: 100, beats: 4, sub: 4, strum: 'D--UX--UD--UX-UU', accents: [4, 12], bars: ['C', 'Am', 'F', 'G'],
      desc: 'Rasgueo con el golpe en el 2 y en el 4 y pequeñas anticipaciones: la base de muchas canciones soul.', tip: 'El golpe del 2 y del 4 hace de caja de batería: que se oiga claro.', salto: null, mastil: 'funky', progs: [['Motown', ['C', 'Am', 'F', 'G']], ['II-V con séptimas', ['Dm7', 'G7', 'Cmaj7', 'Am7']]], v3: true },
    // ---- Jazz y bossa ----
    { id: 'bossa', cat: 'jazz', name: 'Bossa nova', compas: '4/4', bpm: 110, beats: 4, sub: 2, strum: 'P-UP-UPU', accents: [0, 3, 6], bars: ['Dm7', 'G7', 'Cmaj7', 'A7'],
      desc: 'El pulgar marca el bajo de forma constante y los dedos pellizcan los acordes en síncopa.', tip: 'Pulgar y dedos son dos músicos distintos: practícalos por separado primero.', salto: 'bossa', mastil: 'bossa', progs: [['II-V-I', ['Dm7', 'G7', 'Cmaj7', 'A7']], ['Menor', ['Am7', 'D7', 'Gmaj7', 'Cmaj7']]] },
    { id: 'charleston', cat: 'jazz', name: 'Swing (charleston)', compas: '4/4 swing', bpm: 120, beats: 2, sub: 3, strum: 'D----D', accents: [0, 5], bars: ['Dm7', 'G7', 'Cmaj7', 'Cmaj7'],
      desc: 'En jazz se acompaña con acordes cortos y con swing. El charleston pone uno en el 1 y otro justo antes del 2.', tip: 'Acordes cortos y secos; el swing está en el segundo golpe, que llega tarde.', salto: 'charleston', mastil: null, progs: [['II-V-I', ['Dm7', 'G7', 'Cmaj7', 'Cmaj7']], ['Turnaround', ['C', 'A7', 'Dm7', 'G7']]] }
];
export const CHANGE_PAIRS: [string, string][] = [
    ['Am', 'E'], ['C', 'G'], ['G', 'D'], ['D', 'A'], ['Em', 'C'], ['Am', 'Dm'], ['C', 'Am'], ['G', 'Em'],
    ['A', 'E'], ['D', 'Em'], ['G', 'C'], ['C', 'F'], ['F', 'G'], ['Am', 'F'], ['Bm', 'G'], ['E', 'B7']
];
