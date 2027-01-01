// Medidor del nivel de entrada del micrófono. Se muestra solo mientras hay un micrófono abierto (lo registra
// micSource) y se mueve con lo que llega ya amplificado por la «Sensibilidad del micrófono» de Ajustes, que es lo
// que oyen las detecciones. Si durante unos segundos casi no llega señal, sugiere subir la sensibilidad; si satura,
// sugiere bajarla.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { activeMic, levelFromSamples, micLive, subscribeMic } from '../../audio/micInput';

/** Luces del medidor: se encienden de izquierda a derecha según el nivel. */
const LEDS = Array.from({ length: 24 }, (_, i) => i);

export function MicLevelMeter({ tx, dark = false, bare = false, className = '' }: { tx: (s: string) => string; dark?: boolean; /** Solo las luces, sin rótulo. */ bare?: boolean; className?: string }) {
  const mic = useSyncExternalStore(subscribeMic, activeMic, activeMic);
  const [live, setLive] = useState(() => micLive(mic));
  const [hint, setHint] = useState<'' | 'low' | 'clip'>('');
  const bar = useRef<HTMLDivElement>(null);
  const pct = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!mic) { setLive(false); return; }
    const buf = new Float32Array(mic.analyser.fftSize);
    let raf = 0, shown = 0, lowSince = performance.now(), lastClip = 0, wasLive = false;
    const loop = () => {
      const isLive = micLive(mic);
      if (isLive !== wasLive) { wasLive = isLive; setLive(isLive); }
      if (isLive) {
        mic.analyser.getFloatTimeDomainData(buf);
        const { level, clip } = levelFromSamples(buf);
        // Sube rápido y baja despacio, como un vúmetro.
        shown = level > shown ? level : Math.max(level, shown - 0.02);
        const now = performance.now();
        if (level > 0.35) lowSince = now;
        if (clip) lastClip = now;
        if (bar.current) {
          const lit = Math.round(shown * LEDS.length);
          bar.current.dataset.tone = clip || shown > 0.93 ? 'clip' : shown > 0.35 ? 'ok' : 'low';
          Array.from(bar.current.children).forEach((e, i) => e.classList.toggle('on', i < lit));
        }
        if (pct.current) pct.current.textContent = `${Math.round(shown * 100)}%`;
        const h = now - lastClip < 1500 ? 'clip' : now - lowSince > 4000 ? 'low' : '';
        setHint((p) => (p === h ? p : h));
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [mic]);

  if (!live) return null;
  const leds = <div ref={bar} data-mic-level-bar="" data-tone="low" className="lt-led" role="meter" aria-label={tx('Nivel del micrófono')} aria-valuemin={0} aria-valuemax={100}>{LEDS.map((i) => <span key={i}></span>)}</div>;
  if (bare) return <div className={`flex ${className}`}>{leds}</div>;
  return (
    <div data-mic-meter="" className={`rounded-xl border px-2.5 py-1.5 ${dark ? 'bg-zinc-900 border-zinc-700' : 'bg-white border-[#E6DEC8]'} ${className}`}>
      <div className="flex items-center gap-2">
        <i className={`fa-solid fa-microphone text-[11px] ${dark ? 'text-amber-300' : 'text-emerald-600'}`} aria-hidden="true"></i>
        <span className={`text-[10px] font-bold uppercase tracking-wider shrink-0 ${dark ? 'text-zinc-300' : 'text-stone-500'}`}>{tx('Nivel del micrófono')}</span>
        {leds}
        <span ref={pct} data-mic-level-pct="" className={`w-8 text-right font-mono text-[10px] font-bold ${dark ? 'text-zinc-300' : 'text-stone-600'}`}>0%</span>
      </div>
      {hint && <div data-mic-hint={hint} className={`text-[10px] mt-1 lt-hint ${hint}${dark ? ' dk' : ''}`}>
        {tx(hint === 'clip' ? 'Llega demasiado fuerte: baja la «Sensibilidad del micrófono» en Ajustes o aléjate un poco.' : 'Llega muy poco sonido: acerca la guitarra o sube la «Sensibilidad del micrófono» en Ajustes.')}
      </div>}
    </div>
  );
}
