// Interruptor de velocidad que va debajo de cada «Escuchar»: «Normal / Lento» (arpegios del diccionario) o
// «Lento / Normal / Rápido» (Ritmos, con fast).
export type Speed = 'slow' | 'normal' | 'fast' | 'superfast';
export function SpeedToggle({ speed, onChange, tx, fast = false }: { speed: Speed; onChange: (v: Speed) => void; tx: (s: string) => string; fast?: boolean }) {
  const btn = (on: boolean) => `flex-1 min-w-0 px-1 py-0.5 text-[10px] whitespace-nowrap font-bold transition ${on ? 'bg-stone-900 text-white' : 'bg-white text-stone-600'}`;
  const opts: [Speed, string][] = fast ? [['slow', 'Lento'], ['normal', 'Normal'], ['fast', 'Rápido'], ['superfast', 'Súper']] : [['normal', 'Normal'], ['slow', 'Lento']];
  return (
    <div role="group" aria-label={tx('Velocidad')} data-speed-toggle="" className={`mt-1 rounded-lg border border-[#DED5C1] overflow-hidden ${fast ? 'grid grid-cols-2' : 'flex'}`}>
      {opts.map(([v, label]) => <button key={v} type="button" data-speed={v} aria-pressed={speed === v} onClick={() => onChange(v)} className={btn(speed === v)}>{tx(label)}</button>)}
    </div>
  );
}

/** Deslizador de velocidad de muy lento (×0,4) a muy rápido (×2), con «Normal» en ×1 (Ritmos y Arpegios). */
export const SPEED_MIN = 0.4, SPEED_MAX = 2;
export function SpeedSlider({ speed, onChange, tx, valueText }: { speed: number; onChange(v: number): void; tx(s: string): string; valueText?: string }) {
  return (
    <div className="mt-1.5" data-speed-slider="">
      <input type="range" min={SPEED_MIN} max={SPEED_MAX} step={0.05} value={speed} onChange={(e) => onChange(Number(e.target.value))}
        aria-label={tx('Velocidad')} aria-valuetext={valueText ?? `×${speed}`} className="w-full accent-emerald-600 h-6 cursor-pointer" />
      <div className="flex items-center justify-between text-[9px] font-bold text-stone-500 -mt-0.5">
        <span>{tx('Muy lento')}</span>
        <button type="button" onClick={() => onChange(1)} className={`px-1 rounded ${Math.abs(speed - 1) < 0.01 ? 'text-emerald-700' : 'text-stone-700 underline'}`} title={tx('Volver a la velocidad normal')}>×{speed.toFixed(2).replace(/0$/, '').replace('.', ',')}</button>
        <span>{tx('Muy rápido')}</span>
      </div>
    </div>
  );
}
