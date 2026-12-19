// Prueba opcional contra el Supabase real, SOLO LECTURA y como visitante. Se activa con TRASTEO_LIVE=1.
import { createClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { fetchSongRows, loadCatalog, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '../src/data';

describe.skipIf(process.env.TRASTEO_LIVE !== '1')('Supabase real (solo lectura)', () => {
  const sb = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
  it('la carga por páginas pequeñas obtiene lo mismo que una sola petición', async () => {
    const small = await fetchSongRows(sb, 3);
    const big = await fetchSongRows(sb, 1000);
    expect(small.ok && big.ok).toBe(true);
    if (!small.ok || !big.ok) return;
    expect(small.value.length).toBeGreaterThan(3);
    expect(small.value.map((r) => r.id)).toEqual(big.value.map((r) => r.id));
    console.log(`canciones: ${big.value.length}`);
  });
  it('catálogo completo como visitante', async () => {
    const r = await loadCatalog(sb);
    expect(r.ok).toBe(true);
    if (r.ok) console.log(`canciones: ${r.value.songs.length} · avisos: ${r.value.warnings.map((w) => `${w.source}=${w.error.code}`).join(', ') || 'ninguno'}`);
  });
});
