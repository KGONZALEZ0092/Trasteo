// Interruptor «Normal / Lento» que va debajo de cada «Escuchar» (Ritmos y arpegios del diccionario).
export function SpeedToggle({ slow, onChange, tx }: { slow: boolean; onChange: (slow: boolean) => void; tx: (s: string) => string }) {
  const btn = (on: boolean) => `flex-1 px-2 py-0.5 text-[10px] font-bold transition ${on ? 'bg-stone-900 text-white' : 'bg-white text-stone-600'}`;
  return (
    <div role="group" aria-label={tx('Velocidad')} data-speed-toggle="" className="mt-1 flex rounded-lg border border-[#DED5C1] overflow-hidden">
      <button type="button" aria-pressed={!slow} onClick={() => onChange(false)} className={btn(!slow)}>{tx('Normal')}</button>
      <button type="button" aria-pressed={slow} onClick={() => onChange(true)} className={btn(slow)}>{tx('Lento')}</button>
    </div>
  );
}
