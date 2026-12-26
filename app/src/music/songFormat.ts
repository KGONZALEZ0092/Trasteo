// Formato de las canciones. El formato interno es «letra con acordes entre corchetes»: [Am]Hola [G]que tal.
// Traslado fiel de index.html (commit 2143231): rawContentToBracketed, convertChordsOverLyrics (importador),
// normalizeSongContent (notación unificada), importDetectKey y transposeTabLine.

// ---------- Catálogo importado (scraper): acordes en su propia línea → [Am] ----------
export function rawContentToBracketed(rawContent: unknown): string {
  const source = String(rawContent ?? '');
  if (/\[[A-G](?:#|b)?(?:m|maj|min|dim|aug|sus|add)?\d*(?:\/[A-G](?:#|b)?)?\]/i.test(source)) return source;
  const lines = source.replace(/\r/g, '').split('\n');
  const chordPattern = /^(?:[A-G](?:#|b)?(?:m|maj|min|dim|aug|sus|add)?\d*(?:\/[A-G](?:#|b)?)?|DO|RE|MI|FA|SOL|LA|SI)(?:#|b)?m?$/i;
  const roots: Record<string, string> = { DO: 'C', RE: 'D', MI: 'E', FA: 'F', SOL: 'G', LA: 'A', SI: 'B' };
  const toEnglishChord = (value: string) => {
    let chord = String(value || '').trim();
    const spanish = chord.match(/^(DO|RE|MI|FA|SOL|LA|SI)(#|b)?(m)?$/i);
    if (spanish) chord = roots[spanish[1]!.toUpperCase()]! + (spanish[2] ?? '') + (spanish[3] ?? '');
    return chord;
  };
  const output: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const trimmed = line.trim();
    if (trimmed && chordPattern.test(trimmed)) {
      let next = i + 1;
      while (next < lines.length && !lines[next]!.trim()) next++;
      if (next < lines.length && !chordPattern.test(lines[next]!.trim())) {
        const lyric = lines[next]!;
        const position = Math.min(line.indexOf(trimmed), lyric.length);
        output.push(lyric.slice(0, position) + `[${toEnglishChord(trimmed)}]` + lyric.slice(position));
        i = next;
      } else {
        output.push(`[${toEnglishChord(trimmed)}]`);
      }
    } else {
      output.push(line);
    }
  }
  return output.join('\n').replace(/\n{4,}/g, '\n\n\n');
}

// ---------- Importador: «acordes encima de la letra» → [Am] ----------
const IMPORT_CHORD_RE = /^[A-G][#b]?(?:(?:maj|min|dim|aug|sus|add|alt|m|M)|[°ø+\-]|\d{1,2}|[#b]\d{1,2}|\([^)]*\))*(?:\/[A-G][#b]?)?$/;
const IMPORT_LATIN_RE = /^(Do|Re|Mi|Fa|Sol|La|Si)([#b]?)((?:(?:maj|min|dim|aug|sus|add|alt|m|M)|[°ø+\-]|\d{1,2}|[#b]\d{1,2}|\([^)]*\))*)(?:\/(Do|Re|Mi|Fa|Sol|La|Si)([#b]?))?$/;
const IMPORT_LATIN_MAP: Record<string, string> = { Do: 'C', Re: 'D', Mi: 'E', Fa: 'F', Sol: 'G', La: 'A', Si: 'B' };
const IMPORT_FILLER_RE = /^(?:[|:\/\\\-–—·.]+|x\d+|\(x\d+\)|\d+x|N\.?C\.?|%)$/i;

interface PlacedChord {
  chord: string;
  col: number;
  latin: boolean;
  upper?: boolean;
}

function importCleanToken(tok: string): string {
  return tok.replace(/^[|:(]+/, '').replace(/[|:)]+$/, '');
}

/** Acorde normalizado (notación americana) o null si el texto no es un acorde. */
export function importNormalizeChord(tok: string): string | null {
  const raw = importCleanToken(tok);
  if (!raw) return null;
  if (IMPORT_CHORD_RE.test(raw)) return raw;
  const m = raw.match(IMPORT_LATIN_RE);
  if (m) {
    const bass = m[4] ? '/' + IMPORT_LATIN_MAP[m[4]] + (m[5] ?? '') : '';
    return IMPORT_LATIN_MAP[m[1]!] + (m[2] ?? '') + (m[3] ?? '') + bass;
  }
  // Cifrado latino en MAYÚSCULAS (habitual en cancioneros y en lo que lee una foto): SIm, MIm, LA, RE, FA#, SOL7, LAM (= La menor).
  const u = raw.match(/^(DO|RE|MI|FA|SOL|LA|SI)([#b]?)(.*?)(?:\/(DO|RE|MI|FA|SOL|LA|SI)([#b]?))?$/);
  if (u) {
    let suffix = u[3] ?? '';
    if (/^M(?!aj|AJ)/.test(suffix)) suffix = 'm' + suffix.slice(1); // en mayúsculas, «M» suele ser menor
    suffix = suffix.replace(/^MAJ/, 'maj').replace(/^DIM/, 'dim').replace(/^AUG/, 'aug').replace(/^SUS/, 'sus').replace(/^ADD/, 'add');
    const root = IMPORT_LATIN_MAP[u[1]![0] + u[1]!.slice(1).toLowerCase()]!;
    const bass = u[4] ? '/' + IMPORT_LATIN_MAP[u[4][0] + u[4].slice(1).toLowerCase()] + (u[5] ?? '') : '';
    const out = root + (u[2] ?? '') + suffix + bass;
    if (IMPORT_CHORD_RE.test(out)) return out;
  }
  return null;
}

/** Si TODA la línea son acordes, devuelve cada acorde con su columna; si no, null. */
function importParseChordLine(line: string | undefined): PlacedChord[] | null {
  if (!line || !line.trim()) return null;
  // Anotaciones entre paréntesis en una línea de acordes («SIm(golpe seco)», «(bis)», «(x2)»): se cambian por
  // espacios del mismo largo, así los acordes conservan su columna. Las digitaciones como (320001) o (add9) se quedan.
  line = line.replace(/\((?=[^)]*[a-záéíóúñ]{3,})(?![^)]*\b(?:add|sus|maj|dim|aug)\d*\))[^)]*\)/gi, (m) => ' '.repeat(m.length));
  if (!line.trim()) return null;
  const found: PlacedChord[] = [];
  const re = /\S+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line)) !== null) {
    const tok = m[0];
    const chord = importNormalizeChord(tok);
    if (chord) {
      const plain = importCleanToken(tok);
      found.push({ chord, col: m.index + (tok.length - tok.replace(/^[|:(]+/, '').length), latin: !IMPORT_CHORD_RE.test(plain), upper: plain.length > 1 && plain === plain.toUpperCase() });
    } else if (!IMPORT_FILLER_RE.test(tok)) {
      return null;
    }
  }
  if (!found.length) return null;
  // Do/Re/Mi/La/Si sueltos son palabras muy comunes en español: se exigen ≥2 acordes, una cualidad (Lam, Sol7...)
  // o que esté en MAYÚSCULAS (LA, RE: así se escriben los acordes en los cancioneros).
  const allLatin = found.every((f) => f.latin);
  if (allLatin && found.length === 1 && !found[0]!.upper && !/[a-z0-9#°ø+\-]/.test(found[0]!.chord.slice(1))) return null;
  return found;
}

function importMergeLine(chords: PlacedChord[], lyric: string): string {
  let out = lyric.replace(/\s+$/, '');
  const sorted = chords.slice().sort((a, b) => b.col - a.col);
  sorted.forEach((c) => {
    if (c.col >= out.length) return;
    out = out.slice(0, c.col) + '[' + c.chord + ']' + out.slice(c.col);
  });
  const trailing = chords.filter((c) => c.col >= lyric.replace(/\s+$/, '').length);
  if (trailing.length) out += ' ' + trailing.map((c) => '[' + c.chord + ']').join(' ');
  return out;
}

export interface ImportResult {
  text: string;
  converted: number;
  chords: string[];
}

export function convertChordsOverLyrics(text: unknown): ImportResult {
  const lines = String(text ?? '').replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n');
  const out: string[] = [];
  let converted = 0;
  const allChords: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const chords = importParseChordLine(line);
    if (chords) {
      chords.forEach((c) => allChords.push(c.chord));
      const next = lines[i + 1];
      const nextIsLyric = next !== undefined && next.trim() && !importParseChordLine(next) && !/^\s*\[[^\]]+\]\s*$/.test(next);
      if (nextIsLyric) {
        out.push(importMergeLine(chords, next));
        converted++;
        i++;
      } else {
        out.push(chords.map((c) => '[' + c.chord + ']').join(' '));
        converted++;
      }
      continue;
    }
    // Cabeceras tipo [Verse 1] o [Estribillo] (no acordes) → «Verse 1:» para que no se lean como acorde
    const header = line.match(/^\s*\[([^\]]+)\]\s*$/);
    if (header && !importNormalizeChord(header[1]!.trim())) {
      out.push(header[1]!.trim() + ':');
      continue;
    }
    out.push(line.replace(/\s+$/, ''));
  }
  return { text: out.join('\n').replace(/\n{3,}/g, '\n\n').trim(), converted, chords: allChords };
}

/** Tonalidad probable: el acorde (mayor o menor) más repetido. */
export function importDetectKey(chords: string[]): string | null {
  if (!chords.length) return null;
  const norm = (c: string) => {
    const m = c.split('/')[0]!.match(/^([A-G][#b]?)(.*)$/);
    if (!m) return null;
    return m[1]! + (/^(m(?!aj)|min)/.test(m[2] ?? '') ? 'm' : '');
  };
  const counts: Record<string, number> = {};
  let best: string | null = null;
  chords.forEach((c) => {
    const n = norm(c);
    if (!n) return;
    counts[n] = (counts[n] ?? 0) + 1;
    if (best === null || counts[n]! > counts[best]!) best = n;
  });
  return best;
}

// ---------- Notación unificada: [Lam], «SOL7», «Fa7(131211)» → [Am], [G7], [F7] ----------
const NORM_LATIN_RE = /^(do|re|mi|fa|sol|la|si)([#b]?)((?:(?:maj|min|dim|aug|sus|add|alt|m|M)|[°ø+\-]|\d{1,2}|[#b]\d{1,2}|\([^)]*\))*)(?:\/(do|re|mi|fa|sol|la|si)([#b]?))?$/i;
const NORM_LATIN_MAP: Record<string, string> = { do: 'C', re: 'D', mi: 'E', fa: 'F', sol: 'G', la: 'A', si: 'B' };

function normStripAnnotations(tok: string): string {
  // Quita anotaciones de posición o digitación: (5ºtraste), (3º:353433), (131211), (x02210)...
  return String(tok || '').replace(/\(([^)]*)\)/g, (m, inner: string) => (/traste|fret|cejilla|capo|º|ª|:|^[\dx\-]{4,7}$/i.test(inner.trim()) ? '' : m));
}

function normChordToken(tok: string): string | null {
  const raw = importCleanToken(normStripAnnotations(tok)).trim();
  if (!raw) return null;
  if (IMPORT_CHORD_RE.test(raw)) return raw;
  const m = raw.match(NORM_LATIN_RE);
  if (!m) return null;
  let suffix = m[3] ?? '';
  // «LAM» o «SOLM» todo en mayúsculas suele ser menor
  if (/^M$/.test(suffix) && m[1] === m[1]!.toUpperCase()) suffix = 'm';
  const bass = m[4] ? '/' + NORM_LATIN_MAP[m[4].toLowerCase()] + (m[5] ?? '') : '';
  return NORM_LATIN_MAP[m[1]!.toLowerCase()] + (m[2] ?? '') + suffix + bass;
}

function normParseChordLine(line: string | undefined): PlacedChord[] | null {
  if (!line || !line.trim() || /\[[^\]]*\]/.test(line)) return null;
  const found: PlacedChord[] = [];
  const re = /\S+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line)) !== null) {
    const tok = m[0];
    const chord = normChordToken(tok);
    if (chord) {
      const plain = importCleanToken(normStripAnnotations(tok));
      found.push({ chord, col: m.index + (tok.length - tok.replace(/^[|:(]+/, '').length), latin: !IMPORT_CHORD_RE.test(plain), upper: plain === plain.toUpperCase() });
    } else if (!IMPORT_FILLER_RE.test(tok)) {
      return null;
    }
  }
  if (!found.length) return null;
  // «Mi», «La», «Si» sueltos pueden ser palabras: uno solo cuenta si lleva cualidad o va en mayúsculas
  const f0 = found[0]!;
  if (found.length === 1 && f0.latin && !f0.upper && !/[a-z0-9#°ø+\-]/.test(f0.chord.slice(1))) return null;
  return found;
}

const normCache = new Map<string, string>();

export function normalizeSongContent(content: unknown): string {
  const src = String(content ?? '');
  const cached = normCache.get(src);
  if (cached !== undefined) return cached;
  const lines = src.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n');
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const chords = normParseChordLine(line);
    if (chords) {
      const next = lines[i + 1];
      const nextIsLyric = next !== undefined && next.trim() && !normParseChordLine(next) && !/\[[^\]]*\]/.test(next);
      if (nextIsLyric) {
        out.push(importMergeLine(chords, next));
        i++;
      } else out.push(chords.map((c) => '[' + c.chord + ']').join(' '));
      continue;
    }
    // Acordes ya entre corchetes: [Lam] → [Am], [SOL7] → [G7]; las cabeceras como [Estribillo] no se tocan
    out.push(
      line.replace(/\[([^\]]+)\]/g, (whole, inner: string) => {
        const c = normChordToken(inner.trim());
        return c ? '[' + c + ']' : whole;
      }),
    );
  }
  const result = out.join('\n');
  if (normCache.size > 300) normCache.clear();
  normCache.set(src, result);
  return result;
}

// ---------- Tablaturas: al transponer se mueven también los números de traste ----------
export function transposeTabLine(line: string, shift: number): string {
  const m = line.match(/^(\s*[eEbBgGdDaA][#b]?\s*[|:])(.*)$/);
  if (!m || !shift) return line;
  let out = '';
  const rest = m[2]!;
  for (let i = 0; i < rest.length; i++) {
    const d = rest.slice(i).match(/^\d+/);
    if (d) {
      const n = parseInt(d[0], 10) + shift;
      const s = n >= 0 ? String(n) : d[0];
      out += s;
      i += d[0].length - 1;
      let diff = s.length - d[0].length;
      while (diff > 0 && rest[i + 1] === '-') {
        i++;
        diff--;
      }
      while (diff < 0) {
        out += '-';
        diff++;
      }
    } else out += rest[i];
  }
  return m[1] + out;
}
