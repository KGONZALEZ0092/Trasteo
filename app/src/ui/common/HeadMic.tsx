// Micrófono de una página: el mismo interruptor en todas, al final de la cabecera, con el nivel debajo. La cabecera se
// queda fija al desplazarse para tenerlo siempre a mano.
import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MicSwitch } from '../controls';
import { MicLevelMeter } from './MicLevelMeter';

export function HeadMic({ on, onChange, label, id, disabled, tx, selfStart }: {
  selfStart?: boolean; on: boolean; onChange(): void; /** Ya traducido. */ label: string; id?: string; disabled?: boolean; tx(s: string): string;
}) {
  const here = useRef<HTMLSpanElement>(null);
  const [head, setHead] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const h = here.current?.closest('.lt-layer, #view-tuner, #view-scales')?.querySelector<HTMLElement>('.lt-head:not(.lt-mob)') ?? null;
    h?.classList.add('mic');
    setHead(h);
    return () => h?.classList.remove('mic');
  }, []);
  return (
    <>
      <span ref={here} hidden></span>
      {head && createPortal(<>
        <MicSwitch id={id} on={on} onChange={onChange} label={label} disabled={disabled} selfStart={selfStart} />
        {on && <MicLevelMeter tx={tx} className="lt-ml" />}
      </>, head)}
    </>
  );
}
