// Protección anti-bots (Cloudflare Turnstile) para registrarse, iniciar sesión con contraseña y recuperar la contraseña.
// Funciona junto a «Attack Protection → CAPTCHA» de Supabase: el servidor rechaza esas peticiones sin un token válido.
// La clave del sitio es pública (va en la web); la clave secreta solo se pone en Supabase.
// Clave del sitio de trasteo.app (se puede cambiar con la variable VITE_TURNSTILE_SITE_KEY al compilar).
export const TURNSTILE_SITE_KEY: string = (import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined) || '0x4AAAAAAHBsXGMsI5hO87mf';

let token: string | null = null;
let resetter: (() => void) | null = null;

export const captchaEnabled = () => !!TURNSTILE_SITE_KEY;
export const setCaptchaToken = (t: string | null) => { token = t; };
export const setCaptchaResetter = (fn: (() => void) | null) => { resetter = fn; };
export const hasCaptchaToken = () => !captchaEnabled() || !!token;

/** Token para una petición a Supabase. Cada token vale una sola vez: tras usarlo se pide otro. */
export function takeCaptchaToken(): string | undefined {
  if (!captchaEnabled()) return undefined;
  const t = token ?? undefined;
  token = null;
  resetter?.();
  return t;
}
