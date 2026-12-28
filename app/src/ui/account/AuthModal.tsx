// Ventana «Cuenta y Favoritos» (auth-modal de la app actual): Google, correo y contraseña, registro,
// recuperar contraseña, sincronizar, cerrar sesión y eliminar cuenta.
import { guessCountry, isCountry } from '../../features/profile/countries';
import { CountrySelect } from '../profile/CountrySelect';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../../state/auth';
import { useLibrary } from '../../state/library';
import { usePrefs } from '../../state/prefs';
import { Modal } from '../Modal';
import { Turnstile } from './Turnstile';
import { LegalModal } from '../legal/LegalModal';
import { hasCaptchaToken } from '../../features/security/captcha';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '../../data/config';

// ¿Está activado «Continuar con Google» en Supabase? Si no, el botón no se muestra (evita la página de error).
let googleCheck: Promise<boolean> | null = null;
function googleEnabled(): Promise<boolean> {
  googleCheck ??= fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_PUBLISHABLE_KEY } })
    .then((r) => r.json()).then((d: { external?: Record<string, boolean> }) => !!d.external?.google).catch(() => true);
  return googleCheck;
}

const TAB_ON_LOGIN = 'py-1.5 rounded-lg text-xs font-extrabold bg-amber-600 text-white transition';
const TAB_ON_REG = 'py-1.5 rounded-lg text-xs font-extrabold bg-emerald-600 text-white transition';
const TAB_OFF = 'py-1.5 rounded-lg text-xs font-bold text-stone-700 transition';
const INPUT = 'w-full bg-white border border-[#DED5C1] rounded-xl px-3 py-2 text-xs';

function GoogleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
  );
}

export function AuthModal({ open, onClose }: { open: boolean; onClose(): void }) {
  const { tr, toast, dark, store, prefs } = usePrefs();
  const { t, tx } = tr;
  const auth = useAuth();
  const { syncNow } = useLibrary();
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [googleOn, setGoogleOn] = useState(false);
  useEffect(() => { let off = false; void googleEnabled().then((v) => { if (!off) setGoogleOn(v); }); return () => { off = true; }; }, []);
  const [busy, setBusy] = useState(false);
  const [loginId, setLoginId] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPass, setRegPass] = useState('');
  const [regCountry, setRegCountry] = useState(() => guessCountry() ?? '');
  const [pendingEmail, setPendingEmail] = useState('');
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const needCaptcha = () => { if (hasCaptchaToken()) return false; toast(tx('Espera un momento: estamos comprobando que no eres un robot.')); return true; };
  const user = auth.user;

  const run = async (fn: () => Promise<boolean | void>) => {
    if (busy) return;
    setBusy(true);
    try { if (await fn()) { setLoginPass(''); setRegPass(''); onClose(); } } finally { setBusy(false); }
  };
  const login = (e: FormEvent) => { e.preventDefault(); if (needCaptcha()) return; if (loginId.trim()) void run(() => auth.signInWithPassword(loginId, loginPass)); };
  const register = (e: FormEvent) => { e.preventDefault(); if (needCaptcha()) return; if (regName.trim() && regEmail.trim() && regPass.length >= 6) void run(async () => {
    if (isCountry(regCountry)) store.writeScores({ ...store.readScores(), country: regCountry });
    const r = await auth.signUp(regName, regEmail, regPass);
    if (r === 'confirm') { setPendingEmail(regEmail.trim().toLowerCase()); setLoginId(regEmail.trim().toLowerCase()); setRegPass(''); return false; }
    return r;
  }); };

  return (
    <Modal open={open} onClose={onClose} labelledBy="auth-modal-title" panelClassName="bg-[#FFFDF9] border border-[#E6DEC8] rounded-2xl w-full max-w-xs p-4 space-y-3 shadow-xl">
      <div className="flex items-center justify-between">
        <h3 id="auth-modal-title" className="text-sm font-bold">{t('accountTitle')}</h3>
        <button type="button" onClick={onClose} className="w-7 h-7 rounded-lg bg-stone-100 text-stone-700 text-xs" title={tx('Cerrar')} aria-label={tx('Cerrar')}><i className="fa-solid fa-xmark" aria-hidden="true"></i></button>
      </div>
      {user === undefined ? (
        <div className="py-6 text-center text-xs text-stone-500" aria-live="polite"><i className="fa-solid fa-circle-notch fa-spin mr-1.5" aria-hidden="true"></i>{tx('Comprobando tu sesión…')}</div>
      ) : user ? (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-2.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-800">{tx('Sesión activa')}</div>
              <div className="text-xs font-extrabold text-stone-900 truncate">{user.name}</div>
              <div className="text-[10px] font-bold text-emerald-700 mt-0.5">Supabase Cloud</div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button type="button" onClick={async () => { setBusy(true); const ok = await syncNow(); setBusy(false); toast(tx(ok ? 'Sincronización completa OK' : 'No se pudo sincronizar todo. Inténtalo más tarde.')); }} disabled={busy}
                className="px-2 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold disabled:opacity-60" title={tx('Sincronizar todo con la nube')} aria-label={tx('Sincronizar todo con la nube')}><i className="fa-solid fa-cloud-arrow-up" aria-hidden="true"></i></button>
              <button type="button" onClick={() => void run(async () => { await auth.signOut(); return true; })} className="px-2.5 py-1.5 rounded-lg bg-stone-900 text-white text-[11px] font-bold">{tx('Cerrar sesión')}</button>
            </div>
          </div>
          <div className="pt-2 border-t border-amber-200/80 flex items-center justify-between gap-2">
            <span className="text-[10px] text-stone-600">{tx('Borra datos y cuenta')}</span>
            <button type="button" onClick={() => void run(() => auth.deleteAccount())} className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-extrabold transition">
              <i className="fa-solid fa-user-slash mr-1" aria-hidden="true"></i>{tx('Eliminar cuenta')}
            </button>
          </div>
        </div>
      ) : pendingEmail ? (
        <div id="auth-confirm-email" className="bg-emerald-50 border border-emerald-300 rounded-xl p-3 space-y-2 text-center" role="status">
          <div className="text-2xl text-emerald-600"><i className="fa-solid fa-envelope-circle-check" aria-hidden="true"></i></div>
          <div className="text-sm font-extrabold text-stone-900">{tx('Revisa tu correo')}</div>
          <p className="text-xs text-stone-700 leading-snug">{tx('Te hemos enviado un correo de confirmación a')} <b className="break-all">{pendingEmail}</b>. {tx('Ábrelo y pulsa el enlace para activar tu cuenta.')}</p>
          <p className="text-[11px] text-stone-500 leading-snug">{tx('Si no lo ves en unos minutos, mira en la carpeta de spam o promociones.')}</p>
          <button type="button" onClick={() => { setPendingEmail(''); setTab('login'); }} className="w-full py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">{tx('Ya lo he confirmado: iniciar sesión')}</button>
          <button type="button" onClick={onClose} className="w-full py-1.5 rounded-xl bg-stone-100 text-stone-700 text-xs font-bold">{tx('Entendido')}</button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {googleOn && <>
          <button type="button" onClick={() => void auth.signInWithGoogle()} className="w-full py-2 rounded-xl bg-white hover:bg-stone-50 border border-[#DED5C1] text-stone-800 text-xs font-bold flex items-center justify-center gap-2 shadow-xs transition">
            <GoogleIcon /><span>{tx('Continuar con Google')}</span>
          </button>
          <div className="flex items-center gap-2 text-[10px] text-stone-400"><span className="flex-1 h-px bg-[#E6DEC8]"></span><span>{tx('o con tu correo')}</span><span className="flex-1 h-px bg-[#E6DEC8]"></span></div>
          </>}
          <div className="grid grid-cols-2 gap-1 bg-[#EFE9DC] p-1 rounded-xl border border-[#E6DEC8]" role="tablist">
            <button type="button" role="tab" aria-selected={tab === 'login'} onClick={() => setTab('login')} className={tab === 'login' ? TAB_ON_LOGIN : TAB_OFF}>{tx('Iniciar sesión')}</button>
            <button type="button" role="tab" aria-selected={tab === 'register'} onClick={() => setTab('register')} className={tab === 'register' ? TAB_ON_REG : TAB_OFF}>{tx('Registrarse')}</button>
          </div>
          {tab === 'login' ? (
            <form onSubmit={login} className="space-y-2">
              <input type="email" required autoComplete="email" value={loginId} onChange={(e) => setLoginId(e.target.value)} placeholder={tx('Correo electrónico')} aria-label={tx('Correo electrónico')} className={INPUT} />
              <input type="password" required autoComplete="current-password" value={loginPass} onChange={(e) => setLoginPass(e.target.value)} placeholder={tx('Contraseña')} aria-label={tx('Contraseña')} className={INPUT} />
              <button type="submit" disabled={busy} className="w-full py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-bold transition">{tx('Entrar en mi cuenta')}</button>
              <button type="button" onClick={() => { if (!needCaptcha()) void auth.resetPassword(loginId); }} className="w-full text-center text-[11px] font-bold text-amber-700 underline py-1">{tx('¿Olvidaste tu contraseña?')}</button>
            </form>
          ) : (
            <form onSubmit={register} className="space-y-2">
              <input type="text" required autoComplete="nickname" value={regName} onChange={(e) => setRegName(e.target.value)} placeholder={tx('Nombre artístico o alias')} aria-label={tx('Nombre artístico o alias')} className={INPUT} />
              <input type="email" required autoComplete="email" value={regEmail} onChange={(e) => setRegEmail(e.target.value)} placeholder={tx('Correo electrónico')} aria-label={tx('Correo electrónico')} className={INPUT} />
              <CountrySelect id="register-country" value={regCountry} onChange={setRegCountry} lang={prefs.uiLanguage} tx={tx} emptyLabel="País (opcional)" className={INPUT} />
              <input type="password" required minLength={6} autoComplete="new-password" value={regPass} onChange={(e) => setRegPass(e.target.value)} placeholder={tx('Contraseña (mín. 6 caracteres)')} aria-label={tx('Contraseña (mín. 6 caracteres)')} className={INPUT} />
              <button type="submit" disabled={busy} className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold transition">{tx('Crear cuenta gratis')}</button>
              <p className="text-[10px] text-stone-500 leading-snug text-center">{tx('Al crear la cuenta aceptas las condiciones de uso y la')} <button type="button" onClick={() => setPrivacyOpen(true)} className="underline font-bold text-stone-600">{tx('política de privacidad')}</button>.</p>
            </form>
          )}
          <Turnstile lang={tr.lang} dark={dark} />
        </div>
      )}
      {privacyOpen && <LegalModal initial="privacidad" onClose={() => setPrivacyOpen(false)} />}
    </Modal>
  );
}

/** Aviso de bienvenida al entrar (runLoginWelcomeAnimation: aviso discreto abajo, 4,5 s). */
export function WelcomePopup() {
  const { tr } = usePrefs();
  const auth = useAuth();
  const [shown, setShown] = useState(false);
  const name = auth.welcome;
  useStateEffect(name, auth.welcomeStreak, setShown, auth.clearWelcome);
  if (!name) return null;
  return (
    <div id="welcome-popup" className={`fixed left-1/2 z-[60] w-[calc(100%-2rem)] max-w-sm ${shown ? 'welcome-in' : ''}`} style={{ bottom: 'calc(16px + env(safe-area-inset-bottom))' }} onClick={() => setShown(false)} role="status">
      <div className="flex items-center gap-3 bg-zinc-900 text-white rounded-2xl shadow-2xl border border-zinc-700 px-4 py-3">
        <span className="w-10 h-10 rounded-xl bg-amber-500 text-zinc-950 flex items-center justify-center text-lg shrink-0"><i className="fa-solid fa-hand" aria-hidden="true"></i></span>
        <span className="min-w-0 flex-1"><span className="block text-sm font-extrabold truncate"><span>{tr.tx('¡Bienvenido')}</span>, <span>{name}</span>!</span>
          {auth.welcomeStreak && <span id="welcome-popup-streak" className="block text-xs text-amber-300 font-semibold truncate">{tr.tx(auth.welcomeStreak)}</span>}</span>
        <i className="fa-solid fa-xmark text-zinc-500 text-xs" aria-hidden="true"></i>
      </div>
    </div>
  );
}

function useStateEffect(name: string | null, streak: string | null, setShown: (v: boolean) => void, clear: () => void) {
  useEffect(() => {
    if (!name) return;
    const a = requestAnimationFrame(() => setShown(true));
    const b = setTimeout(() => setShown(false), 4500);
    const c = setTimeout(clear, 4800);
    return () => { cancelAnimationFrame(a); clearTimeout(b); clearTimeout(c); };
  }, [name, streak, setShown, clear]);
}
