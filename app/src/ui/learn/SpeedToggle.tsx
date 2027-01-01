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

/** Velocidad de muy lento (×0,4) a muy rápido (×2), con «Normal» en ×1 (Ritmos, Arpegios y Riffs).
 *  Se ve como barras de ecualizador en el color del tema; debajo hay un deslizador invisible que se arrastra o toca. */
export const SPEED_MIN = 0.4, SPEED_MAX = 2;
const BARS = 17;
export function SpeedSlider({ speed, onChange, tx, valueText }: { speed: number; onChange(v: number): void; tx(s: string): string; valueText?: string }) {
  const val = (i: number) => SPEED_MIN + (i / (BARS - 1)) * (SPEED_MAX - SPEED_MIN);
  const oneIdx = Math.round(((1 - SPEED_MIN) / (SPEED_MAX - SPEED_MIN)) * (BARS - 1));
  return (
    <div className="mt-1.5" data-speed-slider="">
      <div className="spd" aria-hidden="false">
        {Array.from({ length: BARS }, (_, i) => (
          <i key={i} className={`${val(i) <= speed + 0.001 ? 'on' : ''}${i === oneIdx ? ' one' : ''}`} style={{ height: `${28 + (i / (BARS - 1)) * 72}%` }}></i>
        ))}
        <input type="range" min={SPEED_MIN} max={SPEED_MAX} step={0.05} value={speed} onChange={(e) => onChange(Number(e.target.value))}
          aria-label={tx('Velocidad')} aria-valuetext={valueText ?? `×${speed}`} />
      </div>
      <div className="flex items-center justify-between text-[9px] font-bold text-stone-500 mt-0.5">
        <span>{tx('Muy lento')}</span>
        <button type="button" onClick={() => onChange(1)} className={`spd-v px-1 rounded ${Math.abs(speed - 1) < 0.01 ? '' : 'underline'}`} title={tx('Volver a la velocidad normal')}>×{speed.toFixed(2).replace(/0$/, '').replace('.', ',')}</button>
        <span>{tx('Muy rápido')}</span>
      </div>
    </div>
  );
}
