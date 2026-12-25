// Ajustes: traslado del modal #settings-modal de index.html, con el mismo marcado y las mismas clases.
// «Más opciones» (instalar la app, plan PRO y pagos, copia de seguridad y contacto) está en MoreOptions.tsx.
import { FREE_LAUNCH } from '../../features/pro/checkout';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { FontFamilyKey, Instrument } from '../../data/localStore';
import { LANGUAGES, type LanguageCode } from '../../i18n/languages';
import { normalizeReminderTime, readReminder, saveReminder, toggleReminder } from '../../features/progress/reminder';
import { usePrefs } from '../../state/prefs';
import { ContactModal, MoreOptions } from './MoreOptions';
import { useOptionalAuth } from '../../state/auth';
import { MIC_GAINS, readMicGain, writeMicGain } from '../../audio/micInput';
import { ACCENT_THEMES, clampSongFontSize, clampUiScale } from '../theme';
import { Modal } from '../Modal';
import { LegalModal } from '../legal/LegalModal';
import { AdminModal } from '../admin/AdminModal';
import { checkIsAdmin } from '../../data/admin';
import { Toggle } from '../Toggle';

const INSTRUMENTS: { value: Instrument; es: string }[] = [
  { value: 'guitar', es: 'Guitarra' }, { value: 'piano', es: 'Piano' }, { value: 'ukulele', es: 'Ukelele' }, { value: 'bass', es: 'Bajo' },
];
const FONTS: { value: FontFamilyKey; es: string }[] = [
  { value: 'sans', es: 'Sans (Inter)' }, { value: 'mono', es: 'Monoespaciada (JetBrains Mono)' },
  { value: 'serif', es: 'Clásica (Merriweather)' }, { value: 'system', es: 'Sistema' },
];
const ACCENT_KEYS = { amber: 'themeAmber', coral: 'themeCoral', ocean: 'themeOcean', violet: 'themeViolet', lime: 'themeLime' } as const;

const BOX = 'bg-[#F7F4EE] border border-[#E6DEC8] rounded-xl p-2.5';
const SELECT = 'w-full bg-white border border-[#DED5C1] rounded-xl px-2.5 py-2 text-xs font-semibold text-stone-800';

function SwitchRow({ title, sub, children, extra }: { title: string; sub: string; children: ReactNode; extra?: ReactNode }) {
  return (
    <div className={`flex items-center justify-between gap-3 ${BOX}`}>
      <div className="min-w-0">
        <div className="text-xs font-bold text-stone-900">{title}</div>
        <div className="text-[11px] text-stone-500">{sub}</div>
        {extra}
      </div>
      {children}
    </div>
  );
}

import { setKidsOn } from '../../features/kids/kids';
export function SettingsModal({ open, onClose }: { open: boolean; onClose(): void }) {
  const { store, prefs, dark, tr, update, toast } = usePrefs();
  const { t, tx } = tr;
  const auth = useOptionalAuth();
  const [legalOpen, setLegalOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const uid = auth?.user?.id;
  useEffect(() => { let on = true; if (!uid) { setIsAdmin(false); return; } void checkIsAdmin().then((v) => { if (on) setIsAdmin(v); }); return () => { on = false; }; }, [uid]);
  const [micGain, setMicGain] = useState(() => readMicGain());
  const [contactOpen, setContactOpen] = useState(false);
  const taps = useRef<number[]>([]);
  const [lastKey, setLastKey] = useState<string | null>(null);
  const [reminder, setReminder] = useState(() => readReminder(store));
  useEffect(() => { if (open) setReminder(readReminder(store)); }, [open, store]);

  // Prueba de manos libres: con Ajustes abierto, muestra la última tecla o pedal pulsado.
  useEffect(() => {
    if (!open) { setLastKey(null); return; }
    const onKey = (e: KeyboardEvent) => setLastKey(e.key === ' ' ? 'Space' : e.key);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  // Igual que setUiLanguage(): aviso «Idioma actualizado» ya en el idioma nuevo, cuando termina de cargarse.
  const shownLang = useRef(tr.lang);
  useEffect(() => {
    if (shownLang.current === tr.lang) return;
    shownLang.current = tr.lang;
    if (open) toast(t('langUpdated'));
  }, [tr.lang, open, toast, t]);

  const changeUiScale = (delta: number) => {
    const uiScale = clampUiScale(Math.round((prefs.uiScale + delta) * 10) / 10);
    update({ uiScale });
    toast(`${t('fontSizeLabel')}: ${Math.round(uiScale * 100)}%`);
  };
  const changeFontSize = (delta: number) => {
    const fontSizePx = clampSongFontSize(prefs.fontSizePx + delta);
    update({ fontSizePx });
    toast(`Tamaño de letra: ${fontSizePx}px`);
  };

  return (
    <>
    <Modal open={open} onClose={onClose} labelledBy="settings-title"
      panelClassName="bg-[#FFFDF9] border border-[#E6DEC8] rounded-2xl w-full max-w-sm lg:max-w-2xl p-4 space-y-3 shadow-xl max-h-[88vh] overflow-y-auto">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <i className="fa-solid fa-gear text-amber-600 text-sm" aria-hidden="true"></i>
          <h3 id="settings-title" className="text-sm font-bold select-none" onClick={() => {
            const now = Date.now(); taps.current = taps.current.filter((x) => now - x < 3000).concat(now);
            if (taps.current.length >= 5) { taps.current = []; auth?.markTestDevice(); }
          }}>{t('settings')}</h3>
        </div>
        <button type="button" onClick={onClose} className="w-7 h-7 rounded-lg bg-stone-100 text-stone-700 text-xs" title={tx('Cerrar')} aria-label={tx('Cerrar')}>
          <i className="fa-solid fa-xmark" aria-hidden="true"></i>
        </button>
      </div>

      <div className="space-y-2.5">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="ui-lang-select" className="block text-[11px] font-bold text-stone-600 mb-1">{t('language')}</label>
            <select id="ui-lang-select" className={SELECT} value={prefs.uiLanguage}
              onChange={(e) => { update({ uiLanguage: e.target.value as LanguageCode }); }}>
              {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="settings-default-inst" className="block text-[11px] font-bold text-stone-600 mb-1">{t('defaultInstrument')}</label>
            <select id="settings-default-inst" className={SELECT} value={prefs.instrument}
              onChange={(e) => update({ instrument: e.target.value as Instrument })}>
              {INSTRUMENTS.map((i) => <option key={i.value} value={i.value}>{t(i.value) !== i.value ? t(i.value) : tx(i.es)}</option>)}
            </select>
          </div>
        </div>

        <button type="button" id="settings-kids" onClick={() => { setKidsOn(true); onClose(); }} className="w-full flex items-center gap-3 rounded-xl bg-gradient-to-r from-amber-100 to-pink-100 border border-amber-200 px-3 py-2 text-left">
          <span className="text-2xl" aria-hidden="true">🧒</span>
          <span className="flex-1"><span className="block text-xs font-extrabold text-stone-800">{tx('Modo niños')}</span><span className="block text-[10px] text-stone-600">{tx('Pantalla sencilla, lecciones con dibujos, canciones infantiles y pegatinas. Para salir hay que resolver una suma.')}</span></span>
          <i className="fa-solid fa-chevron-right text-stone-400 text-xs" aria-hidden="true"></i>
        </button>

        <div className="grid grid-cols-2 gap-2">
          <div className={BOX}>
            <div className="text-[11px] font-bold text-stone-700 mb-1.5">{t('notationLabel')}</div>
            <button type="button" onClick={() => update({ notation: prefs.notation === 'english' ? 'latin' : 'english' })}
              className="w-full py-1.5 rounded-lg bg-white border border-[#DED5C1] text-xs font-extrabold text-amber-800">
              {prefs.notation === 'english' ? 'C D E' : 'Do Re Mi'}
            </button>
          </div>
          <div className={BOX}>
            <div className="text-[11px] font-bold text-stone-700 mb-1.5">{t('fontSizeLabel')}</div>
            <div className="flex items-center justify-between bg-white border border-[#DED5C1] rounded-lg px-2 py-1">
              <button type="button" onClick={() => changeUiScale(-0.1)} className="w-8 h-8 rounded hover:bg-stone-100 font-bold text-xs" aria-label={tx('Reducir tamaño de texto')}>A-</button>
              <span className="font-mono text-xs font-extrabold text-stone-800">{Math.round(clampUiScale(prefs.uiScale) * 100)}%</span>
              <button type="button" onClick={() => changeUiScale(0.1)} className="w-8 h-8 rounded hover:bg-stone-100 font-bold text-sm" aria-label={tx('Aumentar tamaño de texto')}>A+</button>
            </div>
            <div className="flex items-center justify-between mt-1.5 text-[10px] text-stone-500">
              <span>{tx('Solo canciones')}</span>
              <span className="flex items-center gap-1">
                <button type="button" onClick={() => changeFontSize(-1)} className="w-6 h-6 rounded bg-white border border-[#DED5C1] font-bold">−</button>
                <span className="font-mono font-extrabold text-stone-700">{prefs.fontSizePx}px</span>
                <button type="button" onClick={() => changeFontSize(1)} className="w-6 h-6 rounded bg-white border border-[#DED5C1] font-bold">+</button>
              </span>
            </div>
          </div>
        </div>

        <div className={BOX}>
          <label htmlFor="settings-font-family" className="block text-[11px] font-bold text-stone-700 mb-1.5">{t('fontFamilyLabel')}</label>
          <select id="settings-font-family" className={SELECT} value={prefs.fontFamilyKey}
            onChange={(e) => { const k = e.target.value as FontFamilyKey; update({ fontFamilyKey: k }); toast(`Fuente: ${k}`); }}>
            {FONTS.map((f) => <option key={f.value} value={f.value}>{tx(f.es)}</option>)}
          </select>
        </div>

        <SwitchRow title={t('leftHandTitle')} sub={t('leftHandSub')}>
          <Toggle on={prefs.leftHanded} label={t('leftHandTitle')}
            onChange={() => { const on = !prefs.leftHanded; update({ leftHanded: on }); toast(t(on ? 'leftHandOn' : 'leftHandOff')); }} />
        </SwitchRow>

        <SwitchRow title={t('darkMode')} sub={t('darkModeSub')}>
          <Toggle on={dark} dimmed={prefs.followSystemDark} label={t('darkMode')}
            onChange={() => update({ followSystemDark: false, darkMode: !dark })} />
        </SwitchRow>

        <SwitchRow title={t('followSysTitle')} sub={t('followSysSub')}>
          <Toggle on={prefs.followSystemDark} label={t('followSysTitle')}
            onChange={() => update(prefs.followSystemDark ? { followSystemDark: false, darkMode: dark } : { followSystemDark: true })} />
        </SwitchRow>

        <SwitchRow title={t('hfTitle')} sub={t('hfSub')}
          extra={<div className="text-[10px] font-mono text-stone-500 mt-1">{lastKey ? `${t('hfLastKey')}: ${lastKey}` : t('hfTest')}</div>}>
          <Toggle on={prefs.handsFreeEnabled} label={t('hfTitle')} onChange={() => update({ handsFreeEnabled: !prefs.handsFreeEnabled })} />
        </SwitchRow>

        <div className={`flex items-center justify-between gap-3 ${BOX}`}>
          <div className="min-w-0">
            <label htmlFor="settings-mic-gain" className="text-xs font-bold text-stone-900">{tx('Sensibilidad del micrófono')}</label>
            <div className="text-[11px] text-stone-500">{tx('Súbela si el afinador o los ejercicios no oyen bien tu guitarra')}</div>
          </div>
          <select id="settings-mic-gain" className="bg-white border border-[#DED5C1] rounded-xl px-2.5 py-2 text-xs font-semibold text-stone-800 shrink-0" value={micGain}
            onChange={(e) => { const v = Number(e.target.value); writeMicGain(v); setMicGain(v); }}>
            {MIC_GAINS.map((g) => <option key={g.value} value={g.value}>{tx(g.label)}</option>)}
          </select>
        </div>

        <div className={`${BOX} space-y-2`}>
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-bold text-stone-900">{tx('Recordatorio diario')}</div>
              <div className="text-[11px] text-stone-500">{tx('Te avisamos para practicar y no perder la racha')}</div>
            </div>
            <Toggle on={!!reminder.enabled} label={tx('Recordatorio diario')}
              onChange={() => { void toggleReminder(store).then((msg) => { setReminder(readReminder(store)); toast(tx(msg)); }); }} />
          </div>
          <label className="flex items-center justify-between text-[11px] text-stone-600">{tx('Hora')} <input id="reminder-time" type="time" value={reminder.time || '19:00'} disabled={!reminder.enabled}
            onChange={(e) => { const next = { ...readReminder(store), time: normalizeReminderTime(e.target.value) }; setReminder(next); void saveReminder(store, next); }}
            className="bg-white border border-[#DED5C1] rounded-lg px-2 py-1 text-xs" /></label>
        </div>

        {auth?.testDevice && !FREE_LAUNCH && (
          <div id="settings-pro-row" className={`flex items-center justify-between gap-3 ${BOX}`}>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-stone-900">{t('proPlanTitle')}</span>
                <span id="settings-pro-pill" className={auth.isPro
                  ? 'px-1.5 py-0.5 rounded text-[9px] font-mono font-extrabold bg-emerald-950 text-emerald-300 border border-emerald-400/70 shadow-[0_0_8px_rgba(16,185,129,0.55)]'
                  : 'px-1.5 py-0.5 rounded text-[9px] font-mono font-extrabold bg-stone-200 text-stone-700'}>{auth.isPro ? 'PRO' : t('proFreeLabel')}</span>
              </div>
              <div className="text-[11px] text-stone-500">{tx('Modo pruebas: activa el PRO en este dispositivo sin pagar')}</div>
            </div>
            <Toggle on={auth.isPro} label={t('proPlanTitle')} onChange={() => auth.setTestPro(!auth.testPro)} />
          </div>
        )}

        {isAdmin && (
          <button type="button" id="settings-admin-btn" onClick={() => setAdminOpen(true)} className="w-full flex items-center justify-between gap-3 text-left bg-amber-50 border border-amber-300 rounded-xl p-2.5">
            <span><span className="block text-xs font-extrabold text-amber-900"><i className="fa-solid fa-shield-halved mr-1.5" aria-hidden="true"></i>{tx('Panel de administración')}</span>
              <span className="block text-[11px] text-amber-800">{tx('Denuncias y canciones ocultas')}</span></span>
            <i className="fa-solid fa-chevron-right text-amber-700 text-xs" aria-hidden="true"></i>
          </button>
        )}

        <MoreOptions store={store} tr={tr} toast={toast} onOpenContact={() => setContactOpen(true)} />

        <button type="button" id="settings-legal-btn" onClick={() => setLegalOpen(true)} className="w-full flex items-center justify-between gap-3 text-left bg-[#F7F4EE] border border-[#E6DEC8] rounded-xl p-2.5">
          <span><span className="block text-xs font-bold text-stone-900">{tx('Información legal')}</span>
            <span className="block text-[11px] text-stone-500">{tx('Aviso legal, condiciones de uso y retirada de contenidos')}</span></span>
          <i className="fa-solid fa-chevron-right text-stone-400 text-xs" aria-hidden="true"></i>
        </button>
        {legalOpen && <LegalModal onClose={() => setLegalOpen(false)} />}
        {adminOpen && <AdminModal onClose={() => setAdminOpen(false)} />}

        <div className={`${BOX} space-y-2`}>
          <div>
            <div className="text-xs font-bold text-stone-900">{t('themeTitle')}</div>
            <div className="text-[11px] text-stone-500">{t('themeSub')}</div>
          </div>
          <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-label={t('themeTitle')}>
            {ACCENT_THEMES.map((key) => (
              <button key={key} type="button" data-accent={key} role="radio" aria-checked={prefs.accentTheme === key}
                onClick={() => update({ accentTheme: key })}
                className="accent-swatch flex flex-col items-center gap-1 py-1.5 rounded-xl border-2 border-[#E6DEC8] bg-[#FFFDF9] transition">
                <span className="w-8 h-8 rounded-full shadow-sm" style={{ background: 'linear-gradient(135deg, rgb(var(--ac-300)), rgb(var(--ac-600)))' }}></span>
                <span className="text-[10px] font-bold text-stone-700 leading-none">{t(ACCENT_KEYS[key])}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </Modal>
    {contactOpen && <ContactModal onClose={() => setContactOpen(false)} tr={tr} toast={toast} />}
    </>
  );
}
