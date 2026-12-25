/** Lanzamiento gratuito: todo desbloqueado y sin ofertas de pago. Poner en false cuando se activen los pagos. */
export const FREE_LAUNCH = true;
// Pago del PRO (startProCheckout / openBillingPortal / handleProReturn de la clásica). El cobro lo hacen las funciones
// del servidor de Supabase con Stripe; aquí no hay ninguna clave secreta.
import type { SupabaseClient } from '@supabase/supabase-js';

export const PRO_PRICES = { monthly: '2,99 €/mes', yearly: '19,99 €/año', yearlyNote: 'ahorras un 44%' };
/** Precio en el formato del idioma (2,99 € / €2.99) seguido del periodo traducido. */
export function proPrice(plan: 'monthly' | 'yearly', lang: string, tx: (s: string) => string): string {
  const amount = new Intl.NumberFormat(lang || 'es', { style: 'currency', currency: 'EUR' }).format(plan === 'monthly' ? 2.99 : 19.99);
  return amount + tx(plan === 'monthly' ? '/mes' : '/año');
}
/** En la app de Google Play solo se puede cobrar con Google Play Billing (igual que TRASTEO_PLAY_EXTERNAL_PAYMENTS). */
export const PLAY_EXTERNAL_PAYMENTS = false;
export function isInPlayStoreApp(): boolean {
  try {
    if (document.referrer && document.referrer.startsWith('android-app://')) { sessionStorage.setItem('trasteo_twa', '1'); return true; }
    return sessionStorage.getItem('trasteo_twa') === '1' || new URLSearchParams(location.search).get('source') === 'play';
  } catch { return false; }
}
const returnUrl = () => location.origin + (import.meta.env.BASE_URL || '/');

export async function startCheckout(sb: SupabaseClient, plan: 'monthly' | 'yearly'): Promise<{ url?: string; alreadyPro?: boolean; error?: string }> {
  try {
    const { data, error } = await sb.functions.invoke('create-checkout', { body: { plan, return_url: returnUrl() } });
    if (data?.alreadyPro) return { alreadyPro: true };
    if (error || !data?.url) return { error: String(error?.message || data?.error || 'sin url') };
    return { url: data.url as string };
  } catch (e) { return { error: String(e) }; }
}
export async function billingPortal(sb: SupabaseClient): Promise<string | null> {
  try {
    const { data, error } = await sb.functions.invoke('billing-portal', { body: { return_url: returnUrl() } });
    return error || !data?.url ? null : data.url as string;
  } catch { return null; }
}
/** Lee y quita ?pro=success|cancel de la dirección (vuelta desde Stripe). */
export function takeProReturn(): 'success' | 'cancel' | null {
  try {
    const params = new URLSearchParams(location.search); const st = params.get('pro'); if (!st) return null;
    params.delete('pro'); history.replaceState(history.state, '', location.pathname + (params.toString() ? '?' + params : '') + location.hash);
    return st === 'cancel' ? 'cancel' : 'success';
  } catch { return null; }
}
