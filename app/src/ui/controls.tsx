// Controles comunes: fila de opciones, interruptor y selector de − / +.
import type { ReactNode } from 'react';

export function Switch({ on, onChange, label }: { on: boolean; onChange(): void; label: string }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={onChange} className="lt-sw"><span></span></button>;
}

/** Interruptor del micrófono: el icono va en el botón que se desliza y, encendido, brilla. */
export function MicSwitch({ on, onChange, label, id, disabled }: { on: boolean; onChange(): void; label: string; id?: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} title={label} id={id} disabled={disabled} onClick={onChange} className="lt-msw">
      <span className="tr"><i className={`fa-solid ${on ? 'fa-microphone' : 'fa-microphone-slash'}`} aria-hidden="true"></i></span>
    </button>
  );
}

/** Fila con título, detalle y su control a la derecha. Con onClick, toda la fila es un botón. */
export function Row({ id, icon, label, sub, htmlFor, onClick, children }: {
  id?: string; icon?: string; label: ReactNode; sub?: ReactNode; htmlFor?: string; onClick?(): void; children?: ReactNode;
}) {
  const body = (
    <>
      {icon && <i className={`ic fa-solid ${icon}`} aria-hidden="true"></i>}
      <span className="lt-g"><b>{htmlFor ? <label htmlFor={htmlFor}>{label}</label> : label}</b>{sub && <small>{sub}</small>}</span>
      {children}
    </>
  );
  return onClick
    ? <button type="button" id={id} onClick={onClick} className="lt-rw">{body}<i className="ch fa-solid fa-chevron-right" aria-hidden="true"></i></button>
    : <div id={id} className="lt-rw">{body}</div>;
}

export function Stepper({ label, hideLabel = false, value, less = '−', more = '+', lessLabel, moreLabel, onLess, onMore }: {
  label: string; hideLabel?: boolean; value: ReactNode; less?: string; more?: string; lessLabel: string; moreLabel: string; onLess(): void; onMore(): void;
}) {
  return (
    <div className="lt-stp" role="group" aria-label={label}>
      {!hideLabel && <span className="lb">{label}</span>}
      <div className="bx">
        <button type="button" onClick={onLess} title={lessLabel} aria-label={lessLabel}><span dir="ltr">{less}</span></button>
        <output aria-live="polite">{value}</output>
        <button type="button" onClick={onMore} title={moreLabel} aria-label={moreLabel}><span dir="ltr">{more}</span></button>
      </div>
    </div>
  );
}
