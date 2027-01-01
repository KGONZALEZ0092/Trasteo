// Controles comunes: fila de opciones, interruptor y selector de − / +.
import { useEffect, useRef, type ReactNode } from 'react';

/** Se recuerda si dejaste el micro encendido o apagado: al entrar en otra pantalla con micro, queda igual. */
const MIC_PREF_KEY = 'trasteo_mic_pref';
export const micPref = (): boolean => { try { return localStorage.getItem(MIC_PREF_KEY) === '1'; } catch { return false; } };
/** true si lo apagaste a propósito la última vez. */
export const micPrefOff = (): boolean => { try { return localStorage.getItem(MIC_PREF_KEY) === '0'; } catch { return false; } };
const setMicPref = (on: boolean) => { try { localStorage.setItem(MIC_PREF_KEY, on ? '1' : '0'); } catch { /* sin espacio */ } };

export function Switch({ on, onChange, label }: { on: boolean; onChange(): void; label: string }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={onChange} className="lt-sw"><span></span></button>;
}

/** Interruptor del micrófono: el icono va en el botón que se desliza y, encendido, brilla. */
export function MicSwitch({ on, onChange, label, id, disabled, remember = true, selfStart = false }: { on: boolean; onChange(): void; label: string; id?: string; disabled?: boolean; /** false: no se enciende solo (p. ej. medir la voz). */ remember?: boolean; /** La pantalla ya lo enciende sola al entrar (afinador, Héroe): aquí no se enciende. */ selfStart?: boolean }) {
  const latest = useRef({ on, onChange, disabled }); latest.current = { on, onChange, disabled };
  useEffect(() => {
    if (selfStart || !remember || !micPref()) return;
    const t = window.setTimeout(() => { const l = latest.current; if (!l.on && !l.disabled) l.onChange(); }, 250);
    return () => window.clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const click = () => { if (remember) setMicPref(!on); onChange(); };
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} title={label} id={id} disabled={disabled} onClick={click} className="lt-msw">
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
