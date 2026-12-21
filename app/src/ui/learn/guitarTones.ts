// Instrumentos para escuchar ritmos y arpegios (la elección se comparte entre Ritmos y el diccionario).
import { getGuitarTone, setGuitarTone, type GuitarTone } from '../../audio/guitar';

export const TONE_KEY = 'trasteo_rhythm_guitar_v3';
export const TONES: { id: GuitarTone; label: string }[] = [{ id: 'nylon', label: 'Clásica' }, { id: 'flamenco', label: 'Española' }, { id: 'steel', label: 'Acústica' }, { id: 'electric', label: 'Eléctrica' }, { id: 'ukulele', label: 'Ukelele' }];
export function savedTone(): GuitarTone {
  let v: GuitarTone | null = null; try { v = localStorage.getItem(TONE_KEY) as GuitarTone | null; } catch { /* sin acceso */ }
  const t = v && TONES.some((x) => x.id === v) ? v : getGuitarTone(); setGuitarTone(t); return t;
}
export function saveTone(t: GuitarTone): void { setGuitarTone(t); try { localStorage.setItem(TONE_KEY, t); } catch { /* sin espacio */ } }
