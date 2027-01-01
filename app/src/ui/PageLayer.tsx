import { useEffect, useRef, type ReactNode, type Ref } from 'react';

/** Páginas abiertas: solo la de encima atiende a Escape y el fondo no se desplaza hasta cerrarlas todas. */
const stack: symbol[] = [];

/** Página que se abre encima de lo que haya (Aprende, Ajustes) dejando a la vista los menús, sin perder el estado de
 *  la pantalla de debajo. Se cierra con Escape y devuelve el foco. */
export function PageLayer({ open, onClose, labelledBy, id, scrollRef, className = '', children }: {
  open: boolean; onClose(): void; labelledBy: string; id?: string; scrollRef?: Ref<HTMLDivElement>; className?: string; children: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    root.current?.focus({ preventScroll: true });
    const me = Symbol('página');
    stack.push(me);
    document.body.classList.add('lt-locked');
    // Con una ventana abierta encima, Escape cierra solo esa ventana.
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented && stack[stack.length - 1] === me && !document.querySelector('[role=dialog][aria-modal=true]')) closeRef.current(); };
    document.addEventListener('keydown', onKey, true);
    return () => { document.removeEventListener('keydown', onKey, true); stack.splice(stack.indexOf(me), 1); if (!stack.length) document.body.classList.remove('lt-locked'); previous?.focus?.({ preventScroll: true }); };
  }, [open]);
  if (!open) return null;
  return (
    <div ref={(el) => { root.current = el; if (typeof scrollRef === 'function') scrollRef(el); else if (scrollRef) scrollRef.current = el; }} id={id} tabIndex={-1} role="dialog" aria-labelledby={labelledBy} className={`lt-layer ${className}`}>
      {children}
    </div>
  );
}
