import { importNormalizeChord } from '../../music/songFormat';
// Leer acordes desde una foto (importChordsFromPhoto de la app actual): la foto se prepara en un canvas y
// se lee con Tesseract.js, que se descarga bajo demanda solo la primera vez, igual que en la app actual.
interface OcrBox { x0: number; x1: number; y0: number; y1: number }
interface OcrWord { text: string; bbox: OcrBox }
interface OcrLine { words?: OcrWord[]; bbox: OcrBox }
interface OcrData { text?: string; lines?: OcrLine[]; blocks?: { paragraphs?: { lines?: OcrLine[] }[] }[] }
interface TesseractApi { recognize(img: HTMLCanvasElement, lang: string, opts: { logger(m: { status?: string; progress?: number }): void }): Promise<{ data: OcrData }> }

const TESSERACT_URL = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
let loading: Promise<TesseractApi> | null = null;

function loadTesseract(): Promise<TesseractApi> {
  const w = window as unknown as { Tesseract?: TesseractApi };
  if (w.Tesseract) return Promise.resolve(w.Tesseract);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = TESSERACT_URL;
    s.onload = () => (w.Tesseract ? resolve(w.Tesseract) : reject(new Error('Tesseract no disponible')));
    s.onerror = () => { loading = null; reject(new Error('No se pudo descargar el lector de texto')); };
    document.head.appendChild(s);
  });
  return loading;
}

async function preparePhotoForOcr(file: File): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = url; });
    const scale = Math.min(1, 2200 / Math.max(img.width, img.height));
    const cv = document.createElement('canvas');
    cv.width = Math.round(img.width * scale);
    cv.height = Math.round(img.height * scale);
    const ctx = cv.getContext('2d');
    if (!ctx) throw new Error('Canvas no disponible');
    ctx.drawImage(img, 0, 0, cv.width, cv.height);
    const id = ctx.getImageData(0, 0, cv.width, cv.height);
    const d = id.data;
    // 1) Escala de grises. Se usa el canal más claro del píxel para que los acordes de color (naranja, azul…)
    //    no se pierdan contra el fondo.
    const hist = new Array<number>(256).fill(0);
    for (let k = 0; k < d.length; k += 4) {
      const g = Math.round(0.5 * (0.299 * d[k]! + 0.587 * d[k + 1]! + 0.114 * d[k + 2]!) + 0.5 * Math.max(d[k]!, d[k + 1]!, d[k + 2]!));
      d[k] = d[k + 1] = d[k + 2] = g; hist[g]!++;
    }
    // 2) Capturas en modo oscuro (letra clara sobre fondo negro): el lector solo lee bien letra oscura sobre
    //    fondo claro, así que se invierte cuando el fondo (el tono más frecuente) es oscuro.
    let bgTone = 0; for (let v = 1; v < 256; v++) if (hist[v]! > hist[bgTone]!) bgTone = v;
    const invert = bgTone < 128;
    // 3) Contraste: estira del 2 % más oscuro al 2 % más claro.
    const total = d.length / 4; let lo = 0, hi = 255, acc = 0;
    for (let v = 0; v < 256; v++) { acc += hist[v]!; if (acc >= total * 0.02) { lo = v; break; } }
    acc = 0; for (let v = 255; v >= 0; v--) { acc += hist[v]!; if (acc >= total * 0.02) { hi = v; break; } }
    const span = Math.max(1, hi - lo);
    for (let k = 0; k < d.length; k += 4) {
      let g = Math.max(0, Math.min(255, ((d[k]! - lo) * 255) / span));
      if (invert) g = 255 - g;
      d[k] = d[k + 1] = d[k + 2] = g;
    }
    ctx.putImageData(id, 0, 0);
    return cv;
  } finally { URL.revokeObjectURL(url); }
}

export function ocrLinesFromData(data: OcrData): OcrLine[] {
  if (Array.isArray(data.lines) && data.lines.length) return data.lines;
  const lines: OcrLine[] = [];
  (data.blocks || []).forEach((b) => (b.paragraphs || []).forEach((p) => (p.lines || []).forEach((l) => lines.push(l))));
  return lines;
}

/** ocrRebuildLayout: coloca cada palabra en su columna según su posición horizontal en la foto. */
export function ocrRebuildLayout(lines: OcrLine[]): string {
  const words: OcrWord[] = [];
  lines.forEach((l) => (l.words || []).forEach((w) => { if (w.text && w.text.trim()) words.push(w); }));
  if (!words.length) return '';
  const widths = words.filter((w) => w.text.length >= 3).map((w) => (w.bbox.x1 - w.bbox.x0) / w.text.length).sort((a, b) => a - b);
  const charW = widths.length ? widths[Math.floor(widths.length / 2)]! : 12;
  const minX = Math.min(...words.map((w) => w.bbox.x0));
  const heights = lines.map((l) => l.bbox.y1 - l.bbox.y0).sort((a, b) => a - b);
  const lineH = heights[Math.floor(heights.length / 2)] || 20;
  const sorted = lines.slice().sort((a, b) => a.bbox.y0 - b.bbox.y0);
  const out: string[] = [];
  let prevBottom: number | null = null;
  sorted.forEach((l) => {
    if (prevBottom !== null && l.bbox.y0 - prevBottom > lineH * 1.1) out.push('');
    prevBottom = l.bbox.y1;
    let s = '';
    (l.words || []).slice().sort((a, b) => a.bbox.x0 - b.bbox.x0).forEach((w) => {
      const txt = w.text.trim();
      if (!txt) return;
      const col = Math.max(0, Math.round((w.bbox.x0 - minX) / charW));
      if (s.length && col <= s.length) s += ' ';
      else s += ' '.repeat(Math.max(0, col - s.length));
      s += txt;
    });
    out.push(s.replace(/\s+$/, ''));
  });
  return out.join('\n');
}

/** Lee el texto de la foto; `onHint` recibe los mensajes de progreso que muestra la app actual. */
export async function readChordsFromPhoto(file: File, onHint: (msg: string) => void): Promise<string> {
  onHint('Preparando la foto…');
  const canvas = await preparePhotoForOcr(file);
  onHint('Descargando el lector de texto (solo la primera vez)…');
  const T = await loadTesseract();
  const { data } = await T.recognize(canvas, 'spa+eng', {
    logger: (m) => { if (m && m.status === 'recognizing text') onHint(`Leyendo la foto… ${Math.round((m.progress || 0) * 100)}%`); },
  });
  return ocrFixChordLines(ocrRebuildLayout(ocrLinesFromData(data)) || (data.text || ''));
}

/** Corrige lo que el lector suele confundir en un acorde: «Arn»→Am, «6»→G, «0»/«O»→D, «(»→C, «l»/«|»→I… */
export function ocrFixChordToken(tok: string): string | null {
  if (importNormalizeChord(tok)) return tok;
  // Letra en negrita leída dos veces: «Cc», «CC», «Gg G»… → C, G
  let t = tok.replace(/[.,;:'"`´]+$/, '').replace(/^([A-Ga-g])\1(?=$|[m7#b\/]|sus|maj|dim|add)/i, (_m, c: string) => c.toUpperCase()).replace(/rn/g, 'm').replace(/^\(\s*$/, 'C').replace(/^[({]/, 'C');
  t = t.replace(/^6/, 'G').replace(/^0/, 'D').replace(/^8/, 'B').replace(/^O(?=$|[m7#b\/])/, 'D');
  t = t.replace(/(?<=^[A-G][#b]?)[Il|1](?=$)/, '7').replace(/(?<=^[A-G][#b]?)rn/, 'm').replace(/(?<=^[A-G][#b]?)M(?=$)/, 'm');
  t = t.replace(/^([A-G])\$/, '$1#').replace(/^([A-G])(?:\u266f)/, '$1#').replace(/^([A-G])(?:\u266d)/, '$1b');
  t = t.charAt(0).toUpperCase() + t.slice(1);
  return importNormalizeChord(t) ? t : null;
}

const lyricish = (l: string) => /[a-záéíóúñü]{3,}/i.test(l) && l.trim().split(/\s+/).some((w) => w.length >= 3 && !ocrFixChordToken(w));

/**
 * Casi siempre una línea de acordes va encima de una de letra. Si una línea corta tiene la mayoría de sus palabras
 * con forma de acorde (tras corregir confusiones típicas del lector) y la siguiente es letra, se toma como línea de
 * acordes: se corrigen los acordes y se quitan los restos sueltos, sin mover las columnas.
 */
export function ocrFixChordLines(text: string): string {
  const lines = text.split('\n');
  return lines.map((line, i) => {
    const toks = [...line.matchAll(/\S+/g)];
    if (!toks.length || toks.length > 10) return line;
    const fixed = toks.map((m) => ocrFixChordToken(m[0]));
    const good = fixed.filter(Boolean).length;
    const next = lines.slice(i + 1).find((l) => l.trim()) ?? '';
    const looksChord = good >= Math.max(1, Math.ceil(toks.length * 0.6)) && (lyricish(next) || good === toks.length);
    if (!looksChord || good === toks.length && fixed.every((f, k) => f === toks[k]![0])) return line;
    const out = line.split('');
    toks.forEach((m, k) => {
      const f = fixed[k]; const at = m.index ?? 0;
      for (let c = 0; c < m[0].length; c++) out[at + c] = ' ';
      if (f) for (let c = 0; c < f.length; c++) out[at + c] = f[c]!;
    });
    return out.join('').replace(/\s+$/, '');
  }).join('\n');
}
