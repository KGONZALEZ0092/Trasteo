// Casilla «No soy un robot» de Cloudflare Turnstile (casi siempre se resuelve sola, sin pulsar nada).
import { useEffect, useRef } from 'react';
import { TURNSTILE_SITE_KEY, captchaEnabled, setCaptchaResetter, setCaptchaToken } from '../../features/security/captcha';

interface TurnstileApi {
  render(el: HTMLElement, opts: Record<string, unknown>): string;
  reset(id?: string): void;
  remove(id?: string): void;
}
declare global { interface Window { turnstile?: TurnstileApi } }

const SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let loading: Promise<void> | null = null;
function loadScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  if (!loading) loading = new Promise((resolve, reject) => {
    const s = document.createElement('script'); s.src = SRC; s.async = true; s.defer = true;
    s.onload = () => resolve(); s.onerror = () => { loading = null; reject(new Error('turnstile')); };
    document.head.appendChild(s);
  });
  return loading;
}

export function Turnstile({ lang, dark }: { lang: string; dark: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!captchaEnabled() || !box.current) return;
    let id: string | undefined; let alive = true;
    void loadScript().then(() => {
      if (!alive || !box.current || !window.turnstile) return;
      id = window.turnstile.render(box.current, {
        sitekey: TURNSTILE_SITE_KEY, language: lang, theme: dark ? 'dark' : 'light', size: 'flexible',
        callback: (t: string) => setCaptchaToken(t),
        'expired-callback': () => setCaptchaToken(null),
        'error-callback': () => setCaptchaToken(null),
      });
      setCaptchaResetter(() => { setCaptchaToken(null); try { window.turnstile?.reset(id); } catch { /* nada */ } });
    }).catch(() => { /* sin conexión con Cloudflare: el servidor dirá que falta la verificación */ });
    return () => { alive = false; setCaptchaResetter(null); setCaptchaToken(null); try { if (id) window.turnstile?.remove(id); } catch { /* nada */ } };
  }, [lang, dark]);
  if (!captchaEnabled()) return null;
  return <div ref={box} id="auth-turnstile" className="min-h-[65px]" />;
}
