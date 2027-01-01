// Tirador entre la letra y el panel derecho de la canción (escritorio): se arrastra para cambiar el ancho.
// El ancho se guarda en el dispositivo; doble clic vuelve al ancho de siempre. También funciona con las flechas.
import { useEffect, useRef } from 'react';

const KEY = 'trasteo_song_side_w';
const MIN = 280;
const maxW = () => Math.max(MIN, Math.min(900, Math.round(window.innerWidth * 0.6)));
const clamp = (w: number) => Math.round(Math.max(MIN, Math.min(maxW(), w)));

function apply(host: HTMLElement | null, w: number | null) {
  if (!host) return;
  if (w == null) host.style.removeProperty('--sv-side'); else host.style.setProperty('--sv-side', `${w}px`);
}

export function SideResizer({ tx }: { tx: (s: string) => string }) {
  const ref = useRef<HTMLDivElement>(null);
  const host = () => ref.current?.closest('.lt-sv') as HTMLElement | null;
  const side = () => ref.current?.parentElement as HTMLElement | null;
  useEffect(() => {
    let saved: number | null = null;
    try { const v = Number(localStorage.getItem(KEY)); saved = v > 0 ? clamp(v) : null; } catch { /* sin almacenamiento */ }
    apply(host(), saved);
  }, []);
  const save = (w: number | null) => { apply(host(), w); try { if (w == null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, String(w)); } catch { /* sin espacio */ } };
  const onDown = (e: React.PointerEvent) => {
    const s = side(); if (!s) return;
    e.preventDefault();
    const rtl = getComputedStyle(s).direction === 'rtl';
    const rect = s.getBoundingClientRect();
    const move = (ev: PointerEvent) => save(clamp(rtl ? ev.clientX - rect.left : rect.right - ev.clientX));
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); document.body.classList.remove('lt-resizing'); };
    document.body.classList.add('lt-resizing');
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
  };
  const onKey = (e: React.KeyboardEvent) => {
    const s = side(); if (!s) return;
    const w = s.getBoundingClientRect().width;
    if (e.key === 'ArrowLeft') { e.preventDefault(); save(clamp(w + 24)); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); save(clamp(w - 24)); }
  };
  return (
    <div ref={ref} className="lt-sv-rs" role="separator" aria-orientation="vertical" tabIndex={0}
      aria-label={tx('Arrastra para cambiar el ancho del panel')} title={tx('Arrastra para cambiar el ancho del panel')}
      onPointerDown={onDown} onKeyDown={onKey} onDoubleClick={() => save(null)}>
      <span aria-hidden="true"></span>
    </div>
  );
}
