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
