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
    for (let k = 0; k < d.length; k += 4) { // escala de grises con algo de contraste
      let g = 0.299 * d[k]! + 0.587 * d[k + 1]! + 0.114 * d[k + 2]!;
      g = Math.max(0, Math.min(255, (g - 128) * 1.35 + 128));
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
  return ocrRebuildLayout(ocrLinesFromData(data)) || (data.text || '');
}
