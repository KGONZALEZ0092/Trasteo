// Recortar la foto antes de leerla: se arrastra el recuadro (o sus esquinas) para quedarse solo con la letra
// y los acordes. Devuelve la imagen recortada como archivo, la original con «Usar toda», o null si se cancela.
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';

interface Box { x: number; y: number; w: number; h: number } // en fracciones (0–1) de la imagen

export function PhotoCropper({ file, index, total, tx, onDone }: {
  file: File; index: number; total: number; tx(s: string): string; onDone(f: File | null): void;
}) {
  const [url] = useState(() => URL.createObjectURL(file));
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  const img = useRef<HTMLImageElement>(null);
  const [box, setBox] = useState<Box>({ x: 0.05, y: 0.05, w: 0.9, h: 0.9 });
  const drag = useRef<{ mode: string; sx: number; sy: number; b: Box } | null>(null);

  const start = (mode: string) => (e: RPointerEvent) => {
    e.preventDefault(); e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    drag.current = { mode, sx: e.clientX, sy: e.clientY, b: box };
  };
  const move = (e: RPointerEvent) => {
    const d = drag.current; const el = img.current; if (!d || !el) return;
    const r = el.getBoundingClientRect();
    const dx = (e.clientX - d.sx) / r.width, dy = (e.clientY - d.sy) / r.height;
    const min = 0.08; let { x, y, w, h } = d.b;
    if (d.mode === 'move') { x = Math.min(1 - w, Math.max(0, x + dx)); y = Math.min(1 - h, Math.max(0, y + dy)); }
    else {
      if (d.mode.includes('l')) { const nx = Math.min(x + w - min, Math.max(0, x + dx)); w += x - nx; x = nx; }
      if (d.mode.includes('r')) w = Math.min(1 - x, Math.max(min, w + dx));
      if (d.mode.includes('t')) { const ny = Math.min(y + h - min, Math.max(0, y + dy)); h += y - ny; y = ny; }
      if (d.mode.includes('b')) h = Math.min(1 - y, Math.max(min, h + dy));
    }
    setBox({ x, y, w, h });
  };
  const end = () => { drag.current = null; };

  const crop = async () => {
    const el = img.current; if (!el) return onDone(file);
    const W = el.naturalWidth, H = el.naturalHeight;
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(box.w * W)); cv.height = Math.max(1, Math.round(box.h * H));
    const ctx = cv.getContext('2d'); if (!ctx) return onDone(file);
    ctx.drawImage(el, box.x * W, box.y * H, cv.width, cv.height, 0, 0, cv.width, cv.height);
    const blob = await new Promise<Blob | null>((res) => cv.toBlob(res, 'image/jpeg', 0.92));
    onDone(blob ? new File([blob], 'recorte.jpg', { type: 'image/jpeg' }) : file);
  };

  const pct = (v: number) => `${v * 100}%`;
  const handle = (mode: string, pos: string) => (
    <div onPointerDown={start(mode)} className={`absolute ${pos} w-7 h-7 -m-3.5 rounded-full bg-white border-4 border-sky-500 shadow`} style={{ touchAction: 'none' }} />
  );
  return (
    <div id="photo-cropper" className="fixed inset-0 z-[80] bg-zinc-950 flex flex-col p-3 gap-2 select-none" onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
      <div className="text-white text-sm font-extrabold text-center">
        {tx('Recorta la foto: deja solo la letra y los acordes')}{total > 1 ? ` · ${tx('Foto')} ${index + 1}/${total}` : ''}
      </div>
      <div className="flex-1 min-h-0 flex items-center justify-center">
        <div className="relative inline-block max-h-full" style={{ touchAction: 'none' }}>
          <img ref={img} src={url} alt="" className="block max-h-[70vh] max-w-full object-contain" draggable={false} />
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute bg-black/55 left-0 right-0 top-0" style={{ height: pct(box.y) }} />
            <div className="absolute bg-black/55 left-0 right-0 bottom-0" style={{ height: pct(1 - box.y - box.h) }} />
            <div className="absolute bg-black/55 left-0" style={{ top: pct(box.y), height: pct(box.h), width: pct(box.x) }} />
            <div className="absolute bg-black/55 right-0" style={{ top: pct(box.y), height: pct(box.h), width: pct(1 - box.x - box.w) }} />
          </div>
          <div id="photo-crop-box" onPointerDown={start('move')} className="absolute border-2 border-sky-400 cursor-move"
            style={{ left: pct(box.x), top: pct(box.y), width: pct(box.w), height: pct(box.h), touchAction: 'none' }}>
            {handle('tl', 'left-0 top-0')}{handle('tr', 'right-0 top-0 -mr-3.5')}{handle('bl', 'left-0 bottom-0 -mb-3.5')}{handle('br', 'right-0 bottom-0 -mr-3.5 -mb-3.5')}
          </div>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 pb-[env(safe-area-inset-bottom)]">
        <button type="button" onClick={() => onDone(null)} className="py-2.5 rounded-xl bg-white/10 text-white text-xs font-bold">{tx('Cancelar')}</button>
        <button type="button" id="photo-crop-all" onClick={() => onDone(file)} className="py-2.5 rounded-xl bg-white/15 text-white text-xs font-bold">{tx('Usar toda')}</button>
        <button type="button" id="photo-crop-ok" onClick={() => void crop()} className="py-2.5 rounded-xl bg-sky-500 text-white text-xs font-extrabold">{tx('Recortar y leer')}</button>
      </div>
    </div>
  );
}
