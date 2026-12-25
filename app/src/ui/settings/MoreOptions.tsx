// «Más opciones» de Ajustes, ya en la v3 (antes abría Trasteo clásico): instalar la app, plan PRO y pagos,
// copia de seguridad y contacto. Mismo comportamiento que en la clásica.
import { useEffect, useRef, useState } from 'react';
import { getSupabase } from '../../data/supabase';
import { LEGACY_KEYS, type LocalStore } from '../../data/localStore';
import { FREE_LAUNCH, billingPortal, isInPlayStoreApp, PLAY_EXTERNAL_PAYMENTS, PRO_PRICES, proPrice, startCheckout } from '../../features/pro/checkout';
import { canPromptInstall, isIos, isStandalone, onInstallChange, promptInstall } from '../../features/pwa/install';
import { useOptionalAuth } from '../../state/auth';
import { useLibrary } from '../../state/library';
import { Modal } from '../Modal';

const BOX = 'bg-[#F7F4EE] border border-[#E6DEC8] rounded-xl p-2.5';
const GROUP_SONGS_KEY = 'trasteo_v3_group_songs';
/** Abre la ventana del PRO desde cualquier parte (App la escucha). */
export const OPEN_PRO_EVENT = 'trasteo-open-pro';
export const openProModal = (reason = '') => window.dispatchEvent(new CustomEvent(OPEN_PRO_EVENT, { detail: reason }));

type Tr = { t(k: string): string; tx(s: string): string };

export function MoreOptions({ store, tr, toast, onOpenContact }: { store: LocalStore; tr: Tr; toast(m: string): void; onOpenContact(): void }) {
  const { t, tx } = tr;
  const lang = document.documentElement.lang || 'es';
  const auth = useOptionalAuth();
  const { songs } = useLibrary();
  const [, force] = useState(0);
  useEffect(() => onInstallChange(() => force((n) => n + 1)), []);
  const file = useRef<HTMLInputElement>(null);
  const showInstall = !isStandalone() && (canPromptInstall() || isIos());

  // Copia de seguridad (exportBackupData): mismo formato que la clásica, así se puede restaurar en las dos.
  const exportBackup = () => {
    const raw = (k: string) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
    const uid = auth?.user?.id;
    const mine = songs.filter((s) => (uid && s.submittedById === uid) || s.tags?.includes('grupo') || s.tags?.includes('clase'));
    const p = store.readRawPrefs();
    const payload = {
      app: 'Trasteo', exportedAt: new Date().toISOString(), songs: mine,
      favoritesByUser: raw(LEGACY_KEYS.FAVS) || {}, setlists: store.readSetlists(), songNotes: store.readNotes(),
      prefs: { instrument: p.instrument, notation: p.notation, leftHanded: p.leftHanded, fontSizePx: p.fontSizePx, uiScale: p.uiScale, fontFamilyKey: p.fontFamilyKey, scrollSpeedMultiplier: p.scrollSpeedMultiplier, uiLanguage: p.uiLanguage, darkMode: p.darkMode },
      scores: store.readScores(), baseSongMeta: store.readBaseMeta(),
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = `trasteo-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    toast(t('backupExported'));
  };
  // importBackupData: restaura favoritos, setlists, notas y ajustes; las canciones que no estén en tu cancionero se
  // guardan en el dispositivo para que los setlists sigan funcionando. Luego recarga para leerlo todo de nuevo.
  const importBackup = (f: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result || '{}'));
        if (!Array.isArray(data.songs)) throw new Error('invalid');
        const have = new Set(songs.map((s) => String(s.id)));
        const extra = data.songs.filter((s: { id?: unknown; content?: unknown }) => s && s.id != null && typeof s.content === 'string' && !have.has(String(s.id)));
        if (extra.length) {
          let cur: unknown[] = []; try { const v = JSON.parse(localStorage.getItem(GROUP_SONGS_KEY) || '[]'); if (Array.isArray(v)) cur = v; } catch { /* */ }
          const ids = new Set(cur.map((s) => String((s as { id: unknown }).id)));
          localStorage.setItem(GROUP_SONGS_KEY, JSON.stringify([...cur, ...extra.filter((s: { id: unknown }) => !ids.has(String(s.id))).map((s: { versions?: unknown[]; key?: string; content: string }) => ({ tags: [], ...s, versions: Array.isArray(s.versions) && s.versions.length ? s.versions : [{ id: 'v-1', label: 'Original', key: s.key || 'C', content: s.content, votes: {} }] }))]));
        }
        if (data.favoritesByUser && typeof data.favoritesByUser === 'object') localStorage.setItem(LEGACY_KEYS.FAVS, JSON.stringify(data.favoritesByUser));
        if (Array.isArray(data.setlists)) store.writeSetlists(data.setlists);
        if (data.songNotes && typeof data.songNotes === 'object') store.writeNotes(data.songNotes);
        if (data.scores && typeof data.scores === 'object') store.writeScores(data.scores);
        if (data.baseSongMeta && typeof data.baseSongMeta === 'object') store.writeBaseMeta(data.baseSongMeta);
        if (data.prefs && typeof data.prefs === 'object') {
          const p = data.prefs; const patch: Record<string, unknown> = {};
          if (typeof p.fontFamilyKey === 'string') patch.fontFamilyKey = p.fontFamilyKey;
          if (Number(p.fontSizePx)) patch.fontSizePx = Number(p.fontSizePx);
          if (Number(p.uiScale)) patch.uiScale = Number(p.uiScale);
          store.updatePrefs(patch as never);
        }
        toast(t('backupImported'));
        setTimeout(() => location.reload(), 900);
      } catch { toast(t('backupInvalid')); }
    };
    reader.readAsText(f);
  };

  return (
    <>
      {showInstall && (
        <div id="pwa-install-card" className="flex items-center justify-between gap-2.5 bg-emerald-50 border border-emerald-300 rounded-xl p-2.5">
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-emerald-950">{tx('Instalar Trasteo como App')}</div>
            <div className="text-[11px] text-emerald-800">{canPromptInstall() ? tx('Acceso directo en móvil o escritorio sin navegador') : tx('En Safari: botón Compartir y «Añadir a pantalla de inicio»')}</div>
          </div>
          {canPromptInstall() && <button type="button" id="pwa-install-btn" onClick={() => void promptInstall()} className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold shrink-0 transition">{tx('Instalar')}</button>}
        </div>
      )}

      {!FREE_LAUNCH && <button type="button" id="settings-pro-btn" onClick={() => openProModal()} className={`w-full flex items-center justify-between gap-3 text-left ${BOX}`}>
        <span className="min-w-0">
          <span className="flex items-center gap-1.5"><span className="text-xs font-bold text-stone-900">Trasteo PRO</span>
            <span className={auth?.isPro ? 'px-1.5 py-0.5 rounded text-[9px] font-mono font-extrabold bg-emerald-950 text-emerald-300 border border-emerald-400/70' : 'px-1.5 py-0.5 rounded text-[9px] font-mono font-extrabold bg-stone-200 text-stone-700'}>{auth?.isPro ? 'PRO' : t('proFreeLabel')}</span></span>
          <span className="block text-[11px] text-stone-500">{auth?.isPro ? tx('Gestionar o cancelar suscripción') : `${tx('Hazte PRO')} · ${proPrice('monthly', lang, tx)} · ${proPrice('yearly', lang, tx)}`}</span>
        </span>
        <i className="fa-solid fa-chevron-right text-stone-400 text-xs shrink-0" aria-hidden="true"></i>
      </button>}

      <div className={`flex items-center justify-between gap-3 ${BOX}`}>
        <div className="min-w-0">
          <div className="text-xs font-bold text-stone-900">{t('backupTitle')}</div>
          <div className="text-[11px] text-stone-500">{t('backupSub')}</div>
        </div>
        <div className="flex gap-1.5 shrink-0">
          <button type="button" id="backup-export-btn" onClick={exportBackup} className="px-2.5 py-1.5 rounded-lg bg-stone-900 text-white text-[11px] font-bold">{t('exportBtn')}</button>
          <button type="button" id="backup-import-btn" onClick={() => file.current?.click()} className="px-2.5 py-1.5 rounded-lg bg-white border border-[#DED5C1] text-stone-800 text-[11px] font-bold">{t('importBtn')}</button>
          <input ref={file} id="backup-file-input" type="file" accept="application/json,.json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) importBackup(f); e.target.value = ''; }} />
        </div>
      </div>

      <button type="button" id="settings-contact-btn" onClick={onOpenContact} className={`w-full flex items-center justify-between gap-3 text-left ${BOX}`}>
        <span className="min-w-0"><span className="block text-xs font-bold text-stone-900">{t('contactTitle')}</span><span className="block text-[11px] text-stone-500">{t('contactSub')}</span></span>
        <i className="fa-regular fa-envelope text-stone-500 text-xs shrink-0" aria-hidden="true"></i>
      </button>
    </>
  );
}

/** Ventana de Trasteo PRO (pro-modal de la clásica). */
export function ProModal({ reason, onClose, onSignIn, tr, toast }: { reason: string; onClose(): void; onSignIn(): void; tr: Tr; toast(m: string): void }) {
  const { t, tx } = tr;
  const lang = document.documentElement.lang || 'es';
  const auth = useOptionalAuth();
  const [busy, setBusy] = useState(false);
  const play = isInPlayStoreApp() && !PLAY_EXTERNAL_PAYMENTS;
  const buy = async (plan: 'monthly' | 'yearly') => {
    if (!auth?.user) { onClose(); onSignIn(); toast(tx('Inicia sesión para hacerte PRO')); return; }
    if (play) return;
    setBusy(true);
    const r = await startCheckout(getSupabase(), plan);
    setBusy(false);
    if (r.alreadyPro) { if (await auth.refreshPro()) toast(t('proActiveToast')); return; }
    if (r.url) { location.href = r.url; return; }
    toast(tx('No se pudo abrir el pago. Revisa la configuración de Stripe en Supabase.'));
  };
  const manage = async () => {
    const url = await billingPortal(getSupabase());
    if (url) location.href = url; else toast(tx('No se pudo abrir la gestión de la suscripción'));
  };
  const s = auth?.subscription;
  const end = s?.current_period_end ? new Date(s.current_period_end).toLocaleDateString() : '';
  const FEATURES: [string, string][] = [
    ['fa-drum', 'Banda completa: los 12 estilos (rumba, funk, blues, bossa…)'],
    ['fa-users', 'Crear setlists de grupo con el bolo sincronizado'],
    ['fa-chalkboard-user', 'Modo profesor: crea clases y manda tareas (tus alumnos no pagan)'],
    ['fa-ban', 'Sin anuncios'],
    ['fa-heart', 'Ayudas a que Trasteo siga creciendo'],
  ];
  return (
    <Modal open onClose={onClose} labelledBy="pro-modal-title" panelClassName="bg-zinc-950 text-white rounded-2xl w-full max-w-sm max-h-[88vh] overflow-y-auto p-4 shadow-2xl border border-emerald-500/40">
      <div id="pro-modal" className="contents">
        <div className="flex items-center justify-between mb-2">
          <h3 id="pro-modal-title" className="text-base font-extrabold"><span className="px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-400/70 font-mono text-xs mr-1.5">PRO</span>Trasteo PRO</h3>
          <button type="button" onClick={onClose} aria-label={tx('Cerrar')} className="w-7 h-7 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs"><i className="fa-solid fa-xmark" aria-hidden="true"></i></button>
        </div>
        {reason && <p className="text-xs text-amber-300 font-bold mb-2">{tx(reason)}</p>}
        <ul className="space-y-1.5 text-xs text-zinc-200 mb-3">
          {FEATURES.map(([ic, txt]) => <li key={txt}><i className={`fa-solid ${ic} text-emerald-400 w-5`} aria-hidden="true"></i>{tx(txt)}</li>)}
        </ul>
        {auth?.isPro ? (
          <div className="space-y-2">
            <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-2.5 text-xs text-emerald-900 font-bold"><i className="fa-solid fa-circle-check mr-1" aria-hidden="true"></i>{tx('Eres PRO')}{s?.plan_interval === 'year' ? ` (${tx('anual')})` : s?.plan_interval === 'month' ? ` (${tx('mensual')})` : ''}{end ? ` · ${s?.cancel_at_period_end ? tx('hasta el') : tx('se renueva el')} ${end}` : ''}</div>
            {s ? <button type="button" id="pro-manage-btn" onClick={() => void manage()} className="w-full py-2 rounded-xl bg-stone-100 text-stone-900 text-xs font-bold"><i className="fa-solid fa-gear mr-1" aria-hidden="true"></i>{tx('Gestionar o cancelar suscripción')}</button>
              : <p className="text-[11px] text-zinc-400">{tx('Modo pruebas: activa el PRO en este dispositivo sin pagar')}</p>}
          </div>
        ) : (
          <>
            <div id="pro-plans" className="grid grid-cols-2 gap-2 mb-2">
              <button type="button" disabled={busy} onClick={() => void buy('monthly')} className="pro-plan-btn rounded-xl border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 p-2.5 text-left transition disabled:opacity-60">
                <div className="text-[10px] uppercase font-bold text-zinc-400">{tx('Mensual')}</div><div className="text-sm font-extrabold">{proPrice('monthly', lang, tx)}</div>
              </button>
              <button type="button" disabled={busy} onClick={() => void buy('yearly')} className="pro-plan-btn rounded-xl border-2 border-emerald-500 bg-emerald-950/60 hover:bg-emerald-900/60 p-2.5 text-left transition disabled:opacity-60">
                <div className="text-[10px] uppercase font-bold text-emerald-300">{tx('Anual · recomendado')}</div><div className="text-sm font-extrabold">{proPrice('yearly', lang, tx)}</div><div className="text-[10px] text-emerald-300">{tx(PRO_PRICES.yearlyNote)}</div>
              </button>
            </div>
            {play ? <p className="text-[11px] text-zinc-300 leading-snug">{tx('La suscripción desde la app de Android llegará pronto. Si ya eres PRO, inicia sesión con tu cuenta y se activará aquí también.')}</p>
              : !auth?.user && <button type="button" onClick={() => { onClose(); onSignIn(); }} className="w-full py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold">{tx('Inicia sesión para hacerte PRO')}</button>}
          </>
        )}
        <p className="text-[10px] text-zinc-500 mt-2 leading-snug">{tx('Pago seguro con Stripe. Se renueva automáticamente; puedes cancelar cuando quieras desde aquí y seguirás siendo PRO hasta el final del periodo pagado.')}</p>
      </div>
    </Modal>
  );
}

/** Contacto (contact-modal de la clásica): el mismo formulario y el mismo envío. */
export function ContactModal({ onClose, tr, toast }: { onClose(): void; tr: Tr; toast(m: string): void }) {
  const { t } = tr;
  const auth = useOptionalAuth();
  const [name, setName] = useState(auth?.user?.name || '');
  const [email, setEmail] = useState(auth?.user?.email || '');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const send = async () => {
    if (!name.trim() || !email.trim() || !message.trim()) return;
    setSending(true);
    try {
      const endpoint = 'https://formsubmit.co/ajax/info@trasteo.app';
      const res = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), _replyto: email.trim(), _subject: `Nuevo mensaje desde Trasteo — ${name.trim()}`, message: message.trim() }) });
      const data = await res.json().catch(() => ({} as Record<string, unknown>));
      if (res.ok && (data.success === 'true' || data.success === true || !data.message)) { toast(t('contactSentOk')); onClose(); }
      else toast(t('contactSentError'));
    } catch { toast(t('contactSentError')); } finally { setSending(false); }
  };
  const IN = 'w-full bg-white border border-[#DED5C1] rounded-xl px-3 py-2 text-xs text-stone-800';
  return (
    <Modal open onClose={onClose} labelledBy="contact-modal-title" panelClassName="bg-[#FFFDF9] rounded-2xl w-full max-w-sm p-4 shadow-2xl border border-[#E6DEC8]">
      <form id="contact-form" className="space-y-2" onSubmit={(e) => { e.preventDefault(); void send(); }}>
        <div className="flex items-center justify-between">
          <h3 id="contact-modal-title" className="text-sm font-extrabold text-stone-900">{t('contactTitle')}</h3>
          <button type="button" onClick={onClose} aria-label="×" className="w-7 h-7 rounded-lg bg-stone-100 text-stone-600 text-xs"><i className="fa-solid fa-xmark" aria-hidden="true"></i></button>
        </div>
        <p className="text-[11px] text-stone-500">{t('contactModalSub')}</p>
        <input id="contact-name" required value={name} onChange={(e) => setName(e.target.value)} placeholder={t('contactNamePh')} className={IN} />
        <input id="contact-sender-email" required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t('contactEmailPh')} className={IN} />
        <textarea id="contact-message" required rows={5} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={t('contactMsgPh')} className={IN} />
        <button type="submit" id="contact-submit-btn" disabled={sending} className="w-full py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold disabled:opacity-60">{sending ? t('contactSending') : t('contactSendBtn')}</button>
      </form>
    </Modal>
  );
}
