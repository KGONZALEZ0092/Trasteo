// Modo niños: interruptor guardado en el dispositivo, acordes de 1–2 dedos, lecciones, canciones infantiles de
// dominio público y álbum de pegatinas.
const KEY = 'trasteo_kids_v1';
interface KidsState { on: boolean; stickers: string[] }
const read = (): KidsState => { try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && typeof s.on === 'boolean') return { on: s.on, stickers: Array.isArray(s.stickers) ? s.stickers.filter((x: unknown) => typeof x === 'string') : [] }; } catch { /* nada */ } return { on: false, stickers: [] }; };
const write = (s: KidsState) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* sin espacio */ } window.dispatchEvent(new Event('trasteo:kids')); };

export const kidsOn = (): boolean => read().on;
export const setKidsOn = (on: boolean): void => write({ ...read(), on });
export const kidsStickers = (): string[] => read().stickers;
/** Da una pegatina; devuelve true si es nueva. */
export function giveSticker(id: string): boolean { const s = read(); if (s.stickers.includes(id)) return false; write({ ...s, stickers: [...s.stickers, id] }); return true; }

/** Suma sencilla para salir del modo niños (un adulto la resuelve en un segundo; un niño pequeño, no). */
export function exitQuestion(rand: () => number = Math.random): { a: number; b: number } {
  return { a: 12 + Math.floor(rand() * 30), b: 7 + Math.floor(rand() * 20) };
}

/** Colores de los dedos (1 índice, 2 corazón, 3 anular, 4 meñique). */
export const FINGER_COLORS = ['', '#ef4444', '#3b82f6', '#22c55e', '#eab308'];

/** Acordes fáciles: forma de la 6ª a la 1ª (−1 = no suena) y dedo de cada cuerda (0 = al aire). */
export interface KidsChord { id: string; name: string; label: string; shape: number[]; fingers: number[] }
export const KIDS_CHORDS: Record<string, KidsChord> = {
  Em: { id: 'Em', name: 'Em', label: 'Mi menor', shape: [0, 2, 2, 0, 0, 0], fingers: [0, 2, 3, 0, 0, 0] },
  C: { id: 'C', name: 'C', label: 'Do fácil', shape: [-1, -1, -1, 0, 1, 0], fingers: [0, 0, 0, 0, 1, 0] },
  G7: { id: 'G7', name: 'G7', label: 'Sol7 fácil', shape: [-1, -1, -1, 0, 0, 1], fingers: [0, 0, 0, 0, 0, 1] },
  G: { id: 'G', name: 'G', label: 'Sol fácil', shape: [-1, -1, -1, 0, 0, 3], fingers: [0, 0, 0, 0, 0, 3] },
};

export interface KidsLesson { id: string; emoji: string; title: string; text: string[]; art: 'guitar' | 'hold' | 'strings' | 'hand' | 'strum' | 'chord' | 'change' | 'song'; chord?: string; chords?: string[]; song?: string }
export const KIDS_LESSONS: KidsLesson[] = [
  { id: 'k1', emoji: '🎸', title: 'Conoce tu guitarra', art: 'guitar', text: ['La guitarra tiene cabeza, mástil y cuerpo, como una persona.', 'En la cabeza están las clavijas: sirven para afinar.', 'En el mástil hay unas rayitas de metal: son los trastes.', 'En el cuerpo hay un agujero redondo: la boca. ¡Por ahí sale el sonido!'] },
  { id: 'k2', emoji: '🪑', title: 'Cómo se coge', art: 'hold', text: ['Siéntate en una silla con la espalda recta.', 'Apoya la guitarra en tu pierna, con la boca mirando hacia delante.', 'El mástil va hacia tu mano izquierda, un poquito hacia arriba.', 'Abraza la guitarra con el brazo derecho, sin apretar.'] },
  { id: 'k3', emoji: '🎶', title: 'Las seis cuerdas', art: 'strings', text: ['La guitarra tiene 6 cuerdas.', 'La más gorda es la 6ª y suena grave, como un oso.', 'La más fina es la 1ª y suena aguda, como un pajarito.', 'Toca cada cuerda en el dibujo y escucha cómo suena.'] },
  { id: 'k4', emoji: '✋', title: 'Los dedos tienen número', art: 'hand', text: ['En la mano izquierda, cada dedo tiene un número y un color.', 'Índice = 1 (rojo), corazón = 2 (azul), anular = 3 (verde), meñique = 4 (amarillo).', 'El pulgar no tiene número: se queda detrás del mástil.', 'Cuando veas un puntito de color en un acorde, ¡ya sabes qué dedo poner!'] },
  { id: 'k5', emoji: '🧹', title: 'Rasguear', art: 'strum', text: ['Rasguear es pasar los dedos de la mano derecha por todas las cuerdas.', 'Hazlo hacia abajo, suave, como si barrieras migas de la mesa.', 'Prueba a contar 1, 2, 3, 4 y rasguear en cada número.', 'Escucha el ejemplo y hazlo tú igual.'] },
  { id: 'k6', emoji: '⭐', title: 'Tu primer acorde: Mi menor', art: 'chord', chord: 'Em', text: ['¡Solo necesitas 2 dedos!', 'Pon el dedo 2 (azul) y el dedo 3 (verde) en el segundo traste, como en el dibujo.', 'Aprieta con la punta de los dedos, cerca de la rayita de metal.', 'Rasguea todas las cuerdas. ¿Suena bonito? ¡Lo has conseguido!'] },
  { id: 'k7', emoji: '🌈', title: 'Do fácil', art: 'chord', chord: 'C', text: ['Este acorde se toca con un solo dedo.', 'Pon el dedo 1 (rojo) en la 2ª cuerda, primer traste.', 'Rasguea solo las tres cuerdas finitas.', '¡Es el acorde de muchísimas canciones!'] },
  { id: 'k8', emoji: '🚀', title: 'Sol7 fácil', art: 'chord', chord: 'G7', text: ['Otro acorde de un solo dedo.', 'Pon el dedo 1 (rojo) en la 1ª cuerda, primer traste.', 'Rasguea las tres cuerdas finitas.', 'Suena como si dijera: «¡y ahora vuelve a casa!»'] },
  { id: 'k9', emoji: '🔁', title: 'Cambiar de acorde', art: 'change', chords: ['C', 'G7'], text: ['Ahora vamos a pasar de Do fácil a Sol7 fácil.', 'Tu dedo 1 solo tiene que saltar de la 2ª cuerda a la 1ª.', 'Rasguea 4 veces cada acorde y cambia.', 'Al principio despacito. ¡Cada día te saldrá más rápido!'] },
  { id: 'k10', emoji: '🐣', title: '¡Tu primera canción!', art: 'song', song: 'pollitos', text: ['Ya sabes Do fácil y Sol7 fácil. ¡Con eso puedes tocar canciones!', 'Abre «Los pollitos dicen» y rasguea el acorde que sale encima de cada palabra.', 'Si te cuesta, canta y toca solo el primer acorde de cada línea.', '¡Enhorabuena, ya eres guitarrista!'] },
];

/** Canciones infantiles tradicionales o de dominio público, con acordes fáciles. */
export interface KidsSong { id: string; emoji: string; title: string; origin: string; body: string }
export const KIDS_SONGS: KidsSong[] = [
  { id: 'pollitos', emoji: '🐣', title: 'Los pollitos dicen', origin: 'Canción tradicional', body: '[C]Los pollitos dicen [G7]pío, pío, [C]pío,\n[C]cuando tienen hambre, [G7]cuando tienen [C]frío.\n[C]La gallina busca [G7]el maíz y el [C]trigo,\n[C]les da la comida [G7]y les presta [C]abrigo.' },
  { id: 'martinillo', emoji: '🔔', title: 'Martinillo', origin: 'Canción tradicional', body: '[C]Martinillo, Martinillo,\n[C]¿dónde estás? ¿Dónde estás?\n[C]Toca la campana, toca la campana,\n[C]din, don, dan. Din, don, dan.' },
  { id: 'boton', emoji: '🐭', title: 'Debajo un botón', origin: 'Canción tradicional', body: '[C]Debajo un botón, ton, ton,\n[G7]que encontró Martín, tin, tin,\n[G7]había un ratón, ton, ton,\n[C]¡ay, qué chiquitín, tin, tin!' },
  { id: 'corro', emoji: '🥔', title: 'Al corro de la patata', origin: 'Canción tradicional', body: '[C]Al corro de la patata,\n[G7]comeremos ensalada,\n[G7]como comen los señores,\n[C]naranjitas y limones.\n[C]¡Achupé, achupé, [G7]sentadito me [C]quedé!' },
  { id: 'cucaracha', emoji: '🐞', title: 'La cucaracha', origin: 'Canción tradicional', body: '[C]La cucaracha, la cucaracha,\n[C]ya no puede [G7]caminar,\n[G7]porque no tiene, porque le falta\n[G7]una patita [C]para andar.' },
  { id: 'rema', emoji: '🚣', title: 'Rema, rema', origin: 'Melodía tradicional · letra de Trasteo', body: '[C]Rema, rema, rema el bote,\n[C]despacito por el mar,\n[C]alegre, alegre, alegre, alegre,\n[C]¡qué bonito es remar!' },
];

export const STICKERS: Record<string, string> = Object.fromEntries([...KIDS_LESSONS.map((l) => [l.id, l.emoji]), ...KIDS_SONGS.map((s) => ['s-' + s.id, s.emoji])]);

/** Partes de una línea «[C]texto [G7]texto»: pares acorde/sílabas para pintarlos con letra grande. */
export function kidsLineParts(line: string): { chord: string | null; text: string }[] {
  const out: { chord: string | null; text: string }[] = [];
  const re = /\[([^\]]+)\]/g; let last = 0, chord: string | null = null, m: RegExpExecArray | null;
  while ((m = re.exec(line))) { if (m.index > last || chord) out.push({ chord, text: line.slice(last, m.index) }); chord = m[1]!; last = re.lastIndex; }
  out.push({ chord, text: line.slice(last) });
  return out.filter((p) => p.chord || p.text);
}
