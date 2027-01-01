import { useEffect, useRef, type ReactNode } from 'react';

// Ventana con el mismo fondo y panel que los modales de la app actual. Se cierra al pulsar fuera o con Escape,
// y devuelve el foco al botón que la abrió.
export function Modal({ open, onClose, labelledBy, children, panelClassName, backdropClassName = 'p-4' }: {
  open: boolean; onClose(): void; labelledBy: string; children: ReactNode; panelClassName: string; backdropClassName?: string;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  const downOnBackdrop = useRef(false);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeRef.current(); };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); previous?.focus?.(); };
  }, [open]);
  if (!open) return null;
  return (
    <div className={`fixed inset-0 z-50 bg-black/60 flex items-center justify-center ${backdropClassName}`} onPointerDown={(e) => { downOnBackdrop.current = e.target === e.currentTarget; }} onClick={(e) => { if (e.target === e.currentTarget && downOnBackdrop.current) onClose(); downOnBackdrop.current = false; }}>
      <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={labelledBy} className={`lt-win lt-dlg ${panelClassName} outline-none`}>
        {children}
      </div>
    </div>
  );
}
