// Reto entre amigos por enlace: la partida (juego, ajustes y semilla) y la puntuación viajan dentro del enlace, sin
// servidor. Quien lo abre juega exactamente la misma partida y ve si ha superado la marca.
export type ChallengeGame = 'notas' | 'eco' | 'dosmanos';
export interface Challenge { v: 1; g: ChallengeGame; s: number; n: string; seed: string; cfg: string; bpm?: number }

const GAMES: ChallengeGame[] = ['notas', 'eco', 'dosmanos'];
const b64url = (s: string) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64url = (s: string) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));

export function encodeChallenge(c: Challenge): string { return b64url(JSON.stringify(c)); }

/** Lee y valida un reto: nunca se confía en lo que trae el enlace. */
export function decodeChallenge(code: string | null | undefined): Challenge | null {
  if (!code || code.length > 600) return null;
  try {
    const o = JSON.parse(unb64url(code));
    if (!o || o.v !== 1 || !GAMES.includes(o.g)) return null;
    const s = Math.round(Number(o.s));
    if (!Number.isFinite(s) || s < 0 || s > 1e6) return null;
    const clean = (x: unknown, n: number) => String(x ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
    const bpm = o.bpm == null ? undefined : Math.round(Number(o.bpm));
    return { v: 1, g: o.g, s, n: clean(o.n, 24) || 'Un amigo', seed: clean(o.seed, 24) || 'x', cfg: clean(o.cfg, 40), ...(bpm && bpm >= 40 && bpm <= 240 ? { bpm } : {}) };
  } catch { return null; }
}

export const newSeed = (): string => Math.random().toString(36).slice(2, 10);

let pending: Challenge | null = null;
export const setPendingChallenge = (c: Challenge | null): void => { pending = c; };
export function takeChallenge(game: ChallengeGame): Challenge | null { const c = pending; if (c?.g !== game) return null; pending = null; return c; }

/** Al arrancar: si la dirección trae ?reto=…, guarda el reto y la convierte en ?vista=<juego> para abrir el juego. */
export function bootChallengeFromUrl(): Challenge | null {
  try {
    const u = new URL(window.location.href);
    const c = decodeChallenge(u.searchParams.get('reto'));
    if (!u.searchParams.has('reto')) return null;
    u.searchParams.delete('reto');
    if (c) { setPendingChallenge(c); u.searchParams.set('vista', c.g); }
    window.history.replaceState(window.history.state, '', u.pathname + u.search + u.hash);
    return c;
  } catch { return null; }
}

export function challengeUrl(c: Challenge): string {
  const base = window.location.origin + window.location.pathname.replace(/[^/]*$/, '');
  return `${base}?reto=${encodeChallenge(c)}`;
}

const NAME_KEY = 'trasteo_challenge_name';
export const savedChallengeName = (): string => { try { return localStorage.getItem(NAME_KEY) || ''; } catch { return ''; } };
export const saveChallengeName = (n: string): void => { try { localStorage.setItem(NAME_KEY, n.slice(0, 24)); } catch { /* sin espacio */ } };

/** Comparte el reto (menú del sistema) o copia el enlace. Devuelve 'shared' | 'copied' | 'failed'. */
export async function shareChallenge(c: Challenge, text: string): Promise<'shared' | 'copied' | 'failed'> {
  const url = challengeUrl(c);
  try {
    if (navigator.share) { await navigator.share({ title: 'Trasteo', text, url }); return 'shared'; }
  } catch (e) { if ((e as Error)?.name === 'AbortError') return 'failed'; }
  try { await navigator.clipboard.writeText(`${text} ${url}`); return 'copied'; } catch { return 'failed'; }
}
