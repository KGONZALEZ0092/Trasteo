// Sesión de usuario con Supabase Auth. La sesión vive en el almacenamiento del navegador con la misma clave que
// usa la app actual (mismo dominio y misma configuración), así que iniciar sesión en una vale para la otra.
// Además se guarda el usuario en trasteo_user_v1, como la actual, porque es la clave de las favoritas.
import { createContext, useRef, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session, SupabaseClient, User } from '@supabase/supabase-js';
import { FREE_LAUNCH } from '../features/pro/checkout';
import { createProfile, deleteAccount, fetchSubscription, isProSubscription, type ProSubscription } from '../data/account';
import { takeProReturn } from '../features/pro/checkout';
import { getSupabase } from '../data/supabase';
import { usePrefs } from './prefs';
import { takeCaptchaToken } from '../features/security/captcha';
import { initTestDevice, readTestPro, writeTestPro } from '../features/pro/testPro';

export interface AuthUser { id: string; email: string; key: string; name: string }

/** cloudNameFromUser de la app actual. */
export function displayNameOf(user: Pick<User, 'id' | 'email' | 'user_metadata'>): string {
  const md = (user.user_metadata || {}) as Record<string, string | undefined>;
  return md.artist_name || md.full_name || md.name || (user.email || '').split('@')[0] || user.id;
}

const toAuthUser = (u: User): AuthUser => ({ id: u.id, email: u.email || '', key: (u.email || u.id).toLowerCase(), name: displayNameOf(u) });

/** Mensajes de Supabase Auth en lenguaje claro (la app actual los mostraba en inglés). */
export function authErrorMessage(message: string): string {
  const m = message || '';
  if (/invalid login credentials/i.test(m)) return 'Correo o contraseña incorrectos';
  if (/already registered|already exists/i.test(m)) return 'Ya existe una cuenta con ese correo. Inicia sesión.';
  if (/at least 6|password should be/i.test(m)) return 'La contraseña debe tener al menos 6 caracteres';
  if (/email not confirmed/i.test(m)) return 'Confirma tu correo: te enviamos un enlace al registrarte';
  if (/rate limit|too many/i.test(m)) return 'Demasiados intentos. Espera un momento y vuelve a probar';
  if (/invalid.*email|email.*invalid/i.test(m)) return 'Ese correo no es válido';
  if (/failed to fetch|network/i.test(m)) return 'Sin conexión con el servidor';
  return m;
}

interface AuthApi {
  /** null: sin sesión. undefined: todavía comprobando. */
  user: AuthUser | null | undefined;
  /** PRO por suscripción o, en un dispositivo de pruebas, por el interruptor de Ajustes. */
  isPro: boolean;
  /** Suscripción del servidor (plan, fin del periodo), para «Gestionar suscripción». */
  subscription: ProSubscription | null;
  /** Se abrió el enlace del correo para cambiar la contraseña: hay que pedir la nueva. */
  recovery: boolean;
  updatePassword(password: string): Promise<boolean>;
  clearRecovery(): void;
  /** Vuelve a leer la suscripción; devuelve si es PRO. */
  refreshPro(): Promise<boolean>;
  /** Este dispositivo es de pruebas (?modo-pruebas=1): Ajustes muestra el interruptor del PRO. */
  testDevice: boolean;
  /** PRO de pruebas activado en este dispositivo. */
  testPro: boolean;
  setTestPro(on: boolean): void;
  /** Cinco toques en el título de Ajustes: marca el dispositivo como de pruebas (como ?modo-pruebas=1). */
  markTestDevice(): void;
  signInWithPassword(email: string, password: string): Promise<boolean>;
  /** true con sesión iniciada; 'confirm' si hay que confirmar el correo antes de entrar. */
  signUp(name: string, email: string, password: string): Promise<boolean | 'confirm'>;
  signInWithGoogle(): Promise<void>;
  resetPassword(email: string): Promise<void>;
  signOut(): Promise<void>;
  /** true si se confirmó y la sesión quedó cerrada. */
  deleteAccount(): Promise<boolean>;
  /** Nombre para la bienvenida tras iniciar sesión (se muestra una vez). */
  welcome: string | null;
  /** Línea de racha en la bienvenida (welcomePopupStreak). */
  welcomeStreak: string | null;
  /** Pone la racha en la bienvenida si se está mostrando (menos de 8 s); false si no. */
  showStreakInWelcome(text: string): boolean;
  clearWelcome(): void;
}

const Ctx = createContext<AuthApi | null>(null);

export function AuthProvider({ children, client }: { children: ReactNode; client?: SupabaseClient }) {
  const { store, toast, tr } = usePrefs();
  const { tx, t } = tr;
  const sb = useMemo(() => client ?? getSupabase(), [client]);
  // De entrada, la sesión guardada en el dispositivo: confirmarla con Supabase puede tardar (o reintentarse mucho
  // con mala cobertura), y mientras tanto no hay que pedir iniciar sesión a quien ya la tiene.
  const [user, setUser] = useState<AuthUser | null | undefined>(() => { const u = storedSessionUser(); return u ? toAuthUser(u) : undefined; });
  const [serverPro, setIsPro] = useState(false);
  const [testDevice, setTestDevice] = useState(() => initTestDevice(typeof location === 'undefined' ? '' : location.search));
  const markTestDevice = useCallback(() => {
    if (testDevice) { toast(tx('Este dispositivo ya está en modo pruebas')); return; }
    setTestDevice(initTestDevice('?modo-pruebas=1'));
    toast(tx('Modo pruebas activado: ya puedes activar el PRO'));
  }, [testDevice, toast, tx]);
  const [testPro, setTestProState] = useState(() => readTestPro());
  const setTestPro = useCallback((on: boolean) => {
    writeTestPro(on);
    setTestProState(readTestPro());
    toast(t(on ? 'proActiveToast' : 'proFreeToast'));
  }, [toast, t]);
  // Lanzamiento: todas las funciones son gratis para todos (FREE_LAUNCH). Los pagos se activarán más adelante.
  const isPro = FREE_LAUNCH || serverPro || (testDevice && testPro);
  const [welcome, setWelcomeState] = useState<string | null>(null);
  const [welcomeStreak, setWelcomeStreak] = useState<string | null>(null);
  const welcomeAt = useRef(0);
  const setWelcome = useCallback((name: string | null) => { welcomeAt.current = name ? Date.now() : 0; setWelcomeStreak(null); setWelcomeState(name); }, []);
  const showStreakInWelcome = useCallback((text: string) => {
    if (!welcomeAt.current || Date.now() - welcomeAt.current > 8000) return false;
    setWelcomeStreak(text);
    return true;
  }, []);

  // Idioma guardado en la cuenta (user_metadata.lang): las plantillas de correo de Supabase lo usan para escribir
  // en el idioma del usuario. Se actualiza cuando cambia el idioma de la app.
  const [metaLang, setMetaLang] = useState<string | null | undefined>(undefined);
  const apply = useCallback((session: Session | null) => {
    const u = session?.user ? toAuthUser(session.user) : null;
    setMetaLang(session?.user ? String((session.user.user_metadata as Record<string, unknown> | undefined)?.lang ?? '') : undefined);
    setUser((prev) => (prev && u && prev.id === u.id && prev.name === u.name ? prev : u));
    // Igual que initCloudSession: sin sesión se olvida el usuario; con sesión se guarda su clave.
    store.writeCurrentUserKey(u ? u.key : null);
  }, [store]);

  useEffect(() => {
    let alive = true;
    sb.auth.getSession().then(({ data, error }) => {
      if (!alive) return;
      // Sin red (o si renovar el token falla al abrir la app), getSession devuelve «sin sesión» aunque la haya:
      // en ese caso se sigue mostrando la sesión guardada y se espera a que Supabase la renueve, en vez de
      // presentar la pantalla de inicio de sesión a alguien que ya la tiene iniciada.
      if (!data.session && error) { const cached = storedSessionUser(); if (cached) { apply({ user: cached } as Session); return; } }
      apply(data.session);
      // Vuelta de Google: se limpia el código de la dirección y se da la bienvenida.
      let cameFromOAuth = false;
      try { cameFromOAuth = sessionStorage.getItem('trasteo_oauth_pending') === '1'; sessionStorage.removeItem('trasteo_oauth_pending'); } catch { /* sin sessionStorage */ }
      if (data.session?.user && cameFromOAuth) setWelcome(displayNameOf(data.session.user));
    }, () => { if (alive) apply(null); });
    const { data: sub } = sb.auth.onAuthStateChange((event, session) => { apply(session); if (event === 'PASSWORD_RECOVERY') setRecovery(true); });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, [sb, apply]);

  const [recovery, setRecovery] = useState(() => typeof location !== 'undefined' && /(^|[#&])type=recovery(&|$)/.test(location.hash));
  const clearRecovery = useCallback(() => setRecovery(false), []);
  const updatePassword = useCallback(async (password: string) => {
    const { error } = await sb.auth.updateUser({ password });
    if (error) { toast(tx(authErrorMessage(error.message))); return false; }
    setRecovery(false); toast(tx('Contraseña cambiada')); return true;
  }, [sb, toast, tx]);
  const [subscription, setSubscription] = useState<ProSubscription | null>(null);
  const userId = user?.id;
  const refreshPro = useCallback(async () => {
    if (!userId) { setIsPro(false); setSubscription(null); return false; }
    const r = await fetchSubscription(sb, userId);
    if (!r.ok) return false;
    setSubscription(r.value); const pro = isProSubscription(r.value); setIsPro(pro); return pro;
  }, [sb, userId]);
  useEffect(() => { void refreshPro(); }, [refreshPro]);
  // Vuelta desde Stripe (handleProReturn): el aviso del pago puede tardar unos segundos en llegar.
  const proReturn = useRef<'success' | 'cancel' | null>(typeof location === 'undefined' ? null : takeProReturn());
  useEffect(() => {
    const st = proReturn.current; if (!st || !userId) return;
    proReturn.current = null;
    if (st === 'cancel') { toast(tx('Pago cancelado. Puedes hacerte PRO cuando quieras.')); return; }
    toast(tx('¡Gracias! Activando tu PRO…'));
    void (async () => {
      for (let i = 0; i < 8; i++) { if (await refreshPro()) { toast(t('proActiveToast')); return; } await new Promise((r) => setTimeout(r, 2500)); }
      toast(tx('El pago está hecho; tu PRO se activará en unos minutos.'));
    })();
  }, [userId, refreshPro, toast, tx, t]);

  const signInWithPassword = useCallback(async (email: string, password: string) => {
    const { data, error } = await sb.auth.signInWithPassword({ email: email.trim().toLowerCase(), password, options: { captchaToken: takeCaptchaToken() } });
    if (error) { toast(tx(authErrorMessage(error.message))); return false; }
    apply(data.session);
    if (data.user) setWelcome(displayNameOf(data.user));
    return true;
  }, [sb, apply, toast, tx]);

  useEffect(() => {
    if (metaLang === undefined || metaLang === null || metaLang === tr.lang || !user) return;
    setMetaLang(null); // evita repetir mientras se guarda
    void sb.auth.updateUser({ data: { lang: tr.lang } }).then(({ error }) => { if (!error) setMetaLang(tr.lang); });
  }, [metaLang, tr.lang, user, sb]);

  const signUp = useCallback(async (name: string, email: string, password: string) => {
    const { data, error } = await sb.auth.signUp({ email: email.trim().toLowerCase(), password, options: { captchaToken: takeCaptchaToken(), data: { artist_name: name.trim(), lang: tr.lang }, emailRedirectTo: window.location.origin + (import.meta.env.BASE_URL || '/') } });
    if (error) { toast(tx(authErrorMessage(error.message))); return false; }
    if (!data.session) {
      // El servidor pide confirmar el correo: aún no hay sesión. La ventana de cuenta muestra el aviso.
      return 'confirm' as const;
    }
    apply(data.session);
    if (data.user) {
      const r = await createProfile(sb, data.user.id, name.trim());
      if (!r.ok) toast(tx('Cuenta creada, pero no se pudo guardar tu nombre artístico. Lo intentaremos de nuevo.'));
      setWelcome(name.trim());
    }
    return true;
  }, [sb, apply, toast, tx, tr.lang]);

  const signInWithGoogle = useCallback(async () => {
    try {
      try { sessionStorage.setItem('trasteo_oauth_pending', '1'); } catch { /* sin sessionStorage */ }
      const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin + (import.meta.env.BASE_URL || '/'), queryParams: { prompt: 'select_account' } } });
      if (error) throw error;
    } catch (e) {
      try { sessionStorage.removeItem('trasteo_oauth_pending'); } catch { /* sin sessionStorage */ }
      const msg = String((e as Error)?.message || '');
      toast(tx(/provider is not enabled|Unsupported provider/i.test(msg) ? 'Google aún no está activado en Supabase' : 'No se pudo abrir Google: ' + (msg || 'error')));
    }
  }, [sb, toast, tx]);

  const resetPassword = useCallback(async (email: string) => {
    const id = email.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(id)) { toast(tx('Escribe tu correo en el primer campo y vuelve a pulsar')); return; }
    const { error } = await sb.auth.resetPasswordForEmail(id, { captchaToken: takeCaptchaToken(), redirectTo: window.location.origin + (import.meta.env.BASE_URL || '/') });
    toast(tx(error ? 'No se pudo enviar el correo de recuperación' : 'Te hemos enviado un correo para cambiar la contraseña'));
  }, [sb, toast, tx]);

  const signOut = useCallback(async () => {
    try { await sb.auth.signOut(); } catch { /* se cierra en local igualmente */ }
    apply(null);
  }, [sb, apply]);

  const removeAccount = useCallback(async () => {
    if (!user) return false;
    if (!window.confirm(tx('¿Seguro que quieres eliminar tu cuenta y borrar tus datos sincronizados?'))) return false;
    const r = await deleteAccount(sb, user.id);
    // Las favoritas de este usuario en el dispositivo también se borran (como la app actual).
    store.writeFavoritesRemoveUser(user.key);
    await signOut();
    if (r.dataErrors.length) toast(tx('No se pudieron borrar todos tus datos. Inténtalo de nuevo o escríbenos.'));
    else if (!r.accountDeleted) toast(tx('Hemos borrado tus datos, pero la cuenta no se pudo eliminar del servidor. Escríbenos para eliminarla.'));
    else toast(tx('Cuenta eliminada'));
    return true;
  }, [sb, user, store, signOut, toast, tx]);

  const clearWelcome = useCallback(() => setWelcome(null), [setWelcome]);

  const api = useMemo<AuthApi>(() => ({ user, isPro, subscription, refreshPro, recovery, updatePassword, clearRecovery, testDevice, testPro, setTestPro, markTestDevice, signInWithPassword, signUp, signInWithGoogle, resetPassword, signOut, deleteAccount: removeAccount, welcome, clearWelcome, welcomeStreak, showStreakInWelcome }),
    [user, isPro, subscription, refreshPro, recovery, updatePassword, clearRecovery, testDevice, testPro, setTestPro, markTestDevice, signInWithPassword, signUp, signInWithGoogle, resetPassword, signOut, removeAccount, welcome, clearWelcome, welcomeStreak, showStreakInWelcome]);
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

/** Para piezas que también funcionan sin cuenta (p. ej. en las pruebas): null si no hay AuthProvider. */
/** Usuario de la sesión que supabase-js guarda en localStorage (sb-<proyecto>-auth-token). */
function storedSessionUser(): Session['user'] | null {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i) || '';
      if (!/^sb-.*-auth-token$/.test(k)) continue;
      const v = JSON.parse(localStorage.getItem(k) || 'null') as { user?: Session['user']; currentSession?: { user?: Session['user'] } } | null;
      const u = v?.user ?? v?.currentSession?.user;
      if (u?.id) return u;
    }
  } catch { /* sin almacenamiento */ }
  return null;
}

export function useOptionalAuth(): AuthApi | null {
  return useContext(Ctx);
}

export function useAuth(): AuthApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth fuera de AuthProvider');
  return v;
}
