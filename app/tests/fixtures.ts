// Entradas de prueba: acordes y canciones sintéticas (sin letras con derechos de autor).

const ROOTS = ['C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'Fb', 'E#', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B', 'Cb', 'c', 'f#', 'bb'];
const SUFFIXES = ['', 'm', '7', 'm7', 'maj7', 'M7', 'Maj7', 'ma7', 'Δ7', '△', 'dim', 'dim7', '°', '°7', 'ø', 'm7b5', 'aug', '+', 'sus', 'sus2', 'sus4',
  '7sus4', 'add9', 'add2', '9', 'm9', '6', 'm6', '6/9', '11', '13', 'min', 'min7', '-', '-7', 'mmaj7', '7(b9)', 'm(b5)', '5', '7#9', 'M9'];
const BASSES = ['', '/E', '/F#', '/Bb', '/G#', '/c'];

export const CHORDS: string[] = [];
for (const r of ROOTS) for (const s of SUFFIXES) CHORDS.push(r + s);
for (const r of ['C', 'D', 'F#', 'Bb', 'Ab']) for (const s of ['', 'm', '7', 'maj7']) for (const b of BASSES) CHORDS.push(r + s + b);
CHORDS.push('', 'H', 'X7', 'N.C.', 'Do', 'Lam', '[Am]', ' G ', 'Am ', 'G//B', '/A', 'C/', 'Cmaj7/', 'A#m7b5/D#');

export const SHIFTS = [-13, -12, -7, -5, -1, 0, 1, 2, 3, 5, 6, 7, 11, 12, 13, 25];

export const SONGS: string[] = [
  // Acordes encima de la letra (formato de cancionero clásico)
  'Am        F\nCamino por la calle mojada\nC              G\nmirando el cielo gris\n\nEstribillo:\nDm   E7      Am\nY vuelvo a casa',
  // Notación latina y en mayúsculas
  'LAM      SOL\nla primera línea aquí\nFA  MI7\nsegunda línea\n\nDo  Re  Mi\nRe7 Lam/Sol\nSol7(320001)\ntexto final',
  // Ya con corchetes, mezclando notaciones
  '[Intro]\n[Am] [G] [F] [E7]\n\n[Verso 1]\n[Lam]Primera [SOL7]frase con [Fa]acordes\n[Mi]y otra [La]más\n[Estribillo]\n[C]Coro [G/B]que se [Am7]repite',
  // Palabras que parecen acordes («La», «Mi», «Si») y relleno
  'La casa\nMi casa es tu casa\nSi\nLa  Mi\nla vida sigue\n| Am | G | x2\nN.C.  %\n(x2)',
  // Tablatura y acordes complejos
  'e|-----0---3---|\nB|---1-----0---|\nG|-2-------0---|\nD|-------------|\nA|-0-----2-----|\nE|-------3--12-|\nBm7b5  E7(b9)  Am(add9)\nfrase con acordes raros\nC°  F#m7(b5)  G13 Dsus4  A7sus4',
  // Acordes en una sola línea, finales y espacios
  'G\n\n\nC\nvarios saltos\n\n\n\n\nD/F#   Em\npalabra    \nAm\n',
  // Anotaciones de posición
  'Fa7(131211)    Do(5ºtraste)\nletra uno\nRe(x00232)  Mi(3º:353433)\nletra dos',
  // Formato del catálogo importado (acordes en su propia línea)
  'Am\nPrimera línea del verso\nG\n\nSegunda línea\nRE\nTercera\nSOLm\nCuarta\nC  G\nlínea con dos acordes juntos',
  '',
  'solo letra sin acordes\nen dos líneas',
  '\t[Am]Tabulador\r\nY retorno\r\n[Dm]  con [E]acordes',
];

export const TITLES: { title: string; artist: string }[] = [
  { title: 'Paseo Estopa', artist: 'Estopa' }, { title: 'Demonios - Estopa', artist: 'Estopa' }, { title: 'Estopa', artist: 'Estopa' },
  { title: 'La raja de tu falda', artist: 'Estopa' }, { title: 'Canción (versión) · Grupo X', artist: 'Grupo X' }, { title: 'A', artist: 'A' },
  { title: 'Ab Cd', artist: 'Cd' }, { title: '', artist: '' }, { title: 'Título', artist: 'Artista (con) [raros] *' },
];

export const TEXTS = ['Canción de Ñandú', '  ÁÉÍÓÚ  áéíóú ü ', 'Rock & Roll', 'AC/DC – Back in Black!', '¿Qué tal?', '', 'ß straße', '123 ---'];
