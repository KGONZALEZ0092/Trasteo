// Editor de acordes «arrastrar»: pasa la canción entre el formato con corchetes ([Am]letra) y líneas con la letra y
// los acordes por posición, y valida lo que se escribe como acorde.

export interface ChordMark { pos: number; chord: string }
export interface EditorLine { text: string; chords: ChordMark[] }

const ES_ROOTS: Record<string, string> = { do: 'C', re: 'D', mi: 'E', fa: 'F', sol: 'G', la: 'A', si: 'B' };
const ROOT = '[A-G](?:#|b)?';
const SUFFIX = '(?:maj|min|m|M|dim|aug|sus|add|°|ø|\\+)?(?:\\d{1,2})?(?:(?:sus|add|maj|no|b|#)\\d{1,2}|\\([#b]?\\d{1,2}(?:[,\\s]?[#b]?\\d{1,2})*\\))*';
const CHORD_RE = new RegExp(`^${ROOT}${SUFFIX}(?:/${ROOT})?$`);

/** Devuelve el acorde escrito en cifrado americano (acepta Do, Re, Mi… y la raíz en minúscula) o null si no es un acorde. */
export function normalizeChordInput(raw: string): string | null {
  let s = String(raw ?? '').trim().replace(/\s+/g, '').replace(/♯/g, '#').replace(/♭/g, 'b');
  if (!s || s.length > 14) return null;
  const toEn = (part: string) => {
    const m = part.match(/^(do|re|mi|fa|sol|la|si)(.*)$/i);
    if (m) return ES_ROOTS[m[1]!.toLowerCase()]! + m[2]!;
    return part.charAt(0).toUpperCase() + part.slice(1);
  };
  s = s.split('/').map(toEn).join('/');
  return CHORD_RE.test(s) ? s : null;
}

/** [Am]Letra con [G]acordes → líneas con la letra limpia y la posición de cada acorde. */
export function parseBracketLines(content: string): EditorLine[] {
  return String(content ?? '').replace(/\r/g, '').split('\n').map((line) => {
    const chords: ChordMark[] = [];
    let text = '';
    const re = /\[([^\]\n]{1,20})\]/g;
    let last = 0, m: RegExpExecArray | null;
    while ((m = re.exec(line))) {
      text += line.slice(last, m.index);
      chords.push({ pos: text.length, chord: m[1]! });
      last = m.index + m[0].length;
    }
    text += line.slice(last);
    return { text, chords };
  });
}

/** Al revés: cada acorde vuelve a su sitio entre corchetes (si cae más allá del final de la letra, se rellena con espacios). */
export function serializeBracketLines(lines: EditorLine[]): string {
  return lines.map(({ text, chords }) => {
    const sorted = [...chords].sort((a, b) => a.pos - b.pos);
    let out = '', i = 0;
    for (const c of sorted) {
      const pos = Math.max(0, Math.round(c.pos));
      if (pos > text.length) { out += text.slice(i) + ' '.repeat(pos - Math.max(i, text.length)); i = text.length; }
      else { out += text.slice(i, pos); i = pos; }
      out += `[${c.chord}]`;
    }
    return out + text.slice(i);
  }).join('\n');
}

/** Coloca (o mueve) un acorde en una línea; si ya había otro en esa misma posición, lo sustituye. */
export function placeChord(lines: EditorLine[], li: number, pos: number, chord: string, from?: { li: number; ci: number }): EditorLine[] {
  const next = lines.map((l) => ({ text: l.text, chords: [...l.chords] }));
  if (from && next[from.li]) next[from.li]!.chords.splice(from.ci, 1);
  const line = next[li];
  if (!line) return next;
  line.chords = line.chords.filter((c) => c.pos !== pos);
  line.chords.push({ pos, chord });
  line.chords.sort((a, b) => a.pos - b.pos);
  return next;
}

export function removeChord(lines: EditorLine[], li: number, ci: number): EditorLine[] {
  return lines.map((l, i) => (i === li ? { text: l.text, chords: l.chords.filter((_, j) => j !== ci) } : l));
}

/** Acordes distintos de la canción, en orden de aparición (para la paleta). */
export function songChordPalette(lines: EditorLine[]): string[] {
  const seen: string[] = [];
  for (const l of lines) for (const c of l.chords) if (!seen.includes(c.chord)) seen.push(c.chord);
  return seen;
}
