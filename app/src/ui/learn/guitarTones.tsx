// Instrumentos para escuchar ritmos y arpegios (la elección se comparte entre Ritmos y el diccionario).
import { getGuitarTone, setGuitarTone, type GuitarTone } from '../../audio/guitar';

export const TONE_KEY = 'trasteo_rhythm_guitar_v3';
// La «Clásica» es la guitarra de nailon con ataque brillante y golpe en la tapa (antes «Española»); la de nailon
// sin más se quitó por sonar muy distinta. Quien la tenía elegida pasa a la Clásica.
export const TONES: { id: GuitarTone; label: string }[] = [{ id: 'flamenco', label: 'Clásica' }, { id: 'steel', label: 'Acústica' }, { id: 'electric', label: 'Eléctrica' }, { id: 'ukulele', label: 'Ukelele' }];
export function savedTone(): GuitarTone {
  let v: GuitarTone | null = null; try { v = localStorage.getItem(TONE_KEY) as GuitarTone | null; } catch { /* sin acceso */ }
  if (v === 'nylon') v = 'flamenco';
  const g = getGuitarTone();
  const t = v && TONES.some((x) => x.id === v) ? v : (TONES.some((x) => x.id === g) ? g : 'flamenco'); setGuitarTone(t); return t;
}
export function saveTone(t: GuitarTone): void { setGuitarTone(t); try { localStorage.setItem(TONE_KEY, t); } catch { /* sin espacio */ } }

/** Desplegable de instrumento (Ritmos y arpegios). */
export function ToneSelect({ value, onChange, tx }: { value: GuitarTone; onChange(t: GuitarTone): void; tx(s: string): string }) {
  return (
    <label className="flex items-center gap-1.5 mb-2">
      <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 shrink-0">{tx('Instrumento')}</span>
      <span className="relative">
        <select id="tone-select" value={value} onChange={(e) => onChange(e.target.value as GuitarTone)} aria-label={tx('Instrumento')}
          className="appearance-none pl-2.5 pr-7 py-1 rounded-lg text-[12px] font-bold border border-[#DED5C1] bg-white text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-400">
          {TONES.map((o) => <option key={o.id} value={o.id}>{tx(o.label)}</option>)}
        </select>
        <i className="fa-solid fa-chevron-down absolute right-2 top-1/2 -translate-y-1/2 text-[9px] text-stone-500 pointer-events-none" aria-hidden="true"></i>
      </span>
    </label>
  );
}
