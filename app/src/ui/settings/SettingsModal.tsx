// Ajustes: página completa con cuatro grupos (Tu guitarra, Aspecto, Práctica, App y datos).
// «App y datos» (instalar la app, plan PRO y pagos, copia de seguridad y contacto) está en MoreOptions.tsx.
import { FX3D_OPTIONS, useFx3d } from '../../features/games/fx3d';
import { FREE_LAUNCH } from '../../features/pro/checkout';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { FontFamilyKey, Instrument } from '../../data/localStore';
import { LANGUAGES, type LanguageCode } from '../../i18n/languages';
import { normalizeReminderTime, readReminder, saveReminder, toggleReminder } from '../../features/progress/reminder';
import { usePrefs } from '../../state/prefs';
import { ContactModal, MoreOptions } from './MoreOptions';
import { setKidsOn } from '../../features/kids/kids';
import { useOptionalAuth } from '../../state/auth';
import { MIC_GAINS, readMicGain, writeMicGain } from '../../audio/micInput';
import { ACCENT_THEMES, FONT_FAMILY_MAP, clampSongFontSize, clampUiScale } from '../theme';
import { PageLayer } from '../PageLayer';
import { LegalModal } from '../legal/LegalModal';
import { AdminModal } from '../admin/AdminModal';
import { checkIsAdmin } from '../../data/admin';
import { Row, Stepper, Switch } from '../controls';

const INSTRUMENTS: { value: Instrument; es: string }[] = [
  { value: 'guitar', es: 'Guitarra' }, { value: 'piano', es: 'Piano' }, { value: 'ukulele', es: 'Ukelele' }, { value: 'bass', es: 'Bajo' },
];
const FONTS: { value: FontFamilyKey; es: string }[] = [
  { value: 'sans', es: 'Outfit' },
  { value: 'sora', es: 'Sora' },
  { value: 'urbanist', es: 'Urbanist' },
  { value: 'manrope', es: 'Manrope' },
  { value: 'jakarta', es: 'Plus Jakarta Sans' },
  { value: 'figtree', es: 'Figtree' },
  { value: 'grotesk', es: 'Space Grotesk' },
  { value: 'lexend', es: 'Lexend' },
  { value: 'nunito', es: 'Nunito' },
  { value: 'dmsans', es: 'DM Sans' },
  { value: 'inter', es: 'Inter' }, { value: 'mono', es: 'JetBrains Mono' }, { value: 'serif', es: 'Merriweather' }, { value: 'system', es: 'Sistema' },
];
const ACCENT_KEYS = { amber: 'themeAmber', coral: 'themeCoral', ocean: 'themeOcean', violet: 'themeViolet', lime: 'themeLime' } as const;

/** Color de muestra de cada tema (el real sale de accent-themes.css). */
const SWATCH = { amber: '#F59E0B', coral: '#F43F5E', ocean: '#06B6D4', violet: '#8B5CF6', lime: '#84CC16' } as const;

export function SettingsModal({ open, onClose }: { open: boolean; onClose(): void }) {
  const { store, prefs, dark, tr, update, toast } = usePrefs();
  const { t, tx } = tr;
  const fx3d = useFx3d();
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
    toast(tx(`Tamaño de letra: ${fontSizePx}px`));
  };

  const theme = prefs.followSystemDark ? 'system' : dark ? 'dark' : 'light';
  const setTheme = (k: 'light' | 'dark' | 'system') => update(k === 'system' ? { followSystemDark: true } : { followSystemDark: false, darkMode: k === 'dark' });
  const titleTap = () => {
    const now = Date.now(); taps.current = taps.current.filter((x) => now - x < 3000).concat(now);
    if (taps.current.length >= 5) { taps.current = []; auth?.markTestDevice(); }
  };

  return (
    <>
    <PageLayer className="lt-mid" open={open} onClose={onClose} labelledBy="settings-title">
      <header className="lt-head">
        <button type="button" onClick={onClose} className="lt-ib" title={tx('Volver')} aria-label={tx('Volver')}><i className="fa-solid fa-arrow-left rtl:rotate-180" aria-hidden="true"></i></button>
        <h2 id="settings-title" className="select-none" onClick={titleTap}>{tx('Ajustes')}</h2>
      </header>
      <div className="lt-body"><div className="lt-set">
        <div>
          <section className="lt-bx">
            <h3>{tx('Tu guitarra')}</h3>
            <Row label={t('defaultInstrument')} htmlFor="settings-default-inst">
              <select id="settings-default-inst" className="lt-sel" value={prefs.instrument} onChange={(e) => update({ instrument: e.target.value as Instrument })}>
                {INSTRUMENTS.map((i) => <option key={i.value} value={i.value}>{t(i.value) !== i.value ? t(i.value) : tx(i.es)}</option>)}
              </select>
            </Row>
            <Row label={t('notationLabel')}>
              <div className="lt-seg" role="group" aria-label={t('notationLabel')}>
                <button type="button" aria-pressed={prefs.notation === 'english'} onClick={() => update({ notation: 'english' })} className="px-3">C D E</button>
                <button type="button" aria-pressed={prefs.notation !== 'english'} onClick={() => update({ notation: 'latin' })} className="px-3">Do Re Mi</button>
              </div>
            </Row>
            <Row label={t('leftHandTitle')} sub={t('leftHandSub')}>
              <Switch on={prefs.leftHanded} label={t('leftHandTitle')} onChange={() => { const on = !prefs.leftHanded; update({ leftHanded: on }); toast(t(on ? 'leftHandOn' : 'leftHandOff')); }} />
            </Row>
            <Row label={tx('Sensibilidad del micrófono')} sub={tx('Súbela si el afinador o los ejercicios no oyen bien tu guitarra')} htmlFor="settings-mic-gain">
              <select id="settings-mic-gain" className="lt-sel" value={micGain} onChange={(e) => { const v = Number(e.target.value); writeMicGain(v); setMicGain(v); }}>
                {MIC_GAINS.map((g) => <option key={g.value} value={g.value}>{tx(g.label)}</option>)}
              </select>
            </Row>
            <Row label={t('hfTitle')} sub={<>{t('hfSub')}<br />{lastKey ? `${t('hfLastKey')}: ${lastKey}` : t('hfTest')}</>}>
              <Switch on={prefs.handsFreeEnabled} label={t('hfTitle')} onChange={() => update({ handsFreeEnabled: !prefs.handsFreeEnabled })} />
            </Row>
          </section>

          <section className="lt-bx">
            <h3>{tx('Práctica')}</h3>
            <Row label={tx('Recordatorio diario')} sub={tx('Te avisamos para practicar y no perder la racha')}>
              <Switch on={!!reminder.enabled} label={tx('Recordatorio diario')} onChange={() => { void toggleReminder(store).then((msg) => { setReminder(readReminder(store)); toast(tx(msg)); }); }} />
            </Row>
            <Row label={tx('Hora')} htmlFor="reminder-time">
              <input id="reminder-time" type="time" value={reminder.time || '19:00'} disabled={!reminder.enabled} className="lt-sel disabled:opacity-50"
                onChange={(e) => { const next = { ...readReminder(store), time: normalizeReminderTime(e.target.value) }; setReminder(next); void saveReminder(store, next); }} />
            </Row>
            <Row id="settings-kids" icon="fa-child-reaching" label={tx('Modo niños')} sub={tx('Pantalla sencilla, lecciones con dibujos, canciones infantiles y pegatinas. Para salir hay que resolver una suma.')} onClick={() => { setKidsOn(true); onClose(); }} />
          </section>
        </div>

        <div>
          <section className="lt-bx">
            <h3>{tx('Aspecto')}</h3>
            <div className="lt-rw col">
              <b>{t('darkMode')}</b>
              <div className="lt-seg" role="radiogroup" aria-label={t('darkMode')}>
                {([['light', 'Claro'], ['dark', 'Oscuro'], ['system', 'Como el sistema']] as const).map(([k, l]) => <button key={k} type="button" role="radio" data-theme-mode={k} aria-checked={theme === k} onClick={() => setTheme(k)}>{tx(l)}</button>)}
              </div>
            </div>
            <div className="lt-rw col">
              <b>{t('themeTitle')}</b>
              <div className="lt-sws" role="radiogroup" aria-label={t('themeTitle')}>
                {ACCENT_THEMES.map((key) => (
                  <button key={key} type="button" role="radio" aria-checked={prefs.accentTheme === key} onClick={() => update({ accentTheme: key })}>
                    <span style={{ background: SWATCH[key] }}></span><span>{t(ACCENT_KEYS[key])}</span>
                  </button>
                ))}
              </div>
            </div>
            <Row label={t('fontSizeLabel')}>
              <Stepper label={t('fontSizeLabel')} hideLabel value={`${Math.round(clampUiScale(prefs.uiScale) * 100)}%`} less="A−" more="A+" lessLabel={tx('Reducir tamaño de texto')} moreLabel={tx('Aumentar tamaño de texto')} onLess={() => changeUiScale(-0.1)} onMore={() => changeUiScale(0.1)} />
            </Row>
            <Row label={tx('Solo canciones')}>
              <Stepper label={tx('Solo canciones')} hideLabel value={`${prefs.fontSizePx}px`} lessLabel={tx('Reducir letra')} moreLabel={tx('Aumentar letra')} onLess={() => changeFontSize(-1)} onMore={() => changeFontSize(1)} />
            </Row>
            <div className="lt-rw col">
              <b>{tx('Efectos 3D en los juegos')}</b>
              <div id="settings-fx3d" className="lt-seg" role="radiogroup" aria-label={tx('Efectos 3D en los juegos')}>
                {FX3D_OPTIONS.map(([k, l]) => <button key={k} type="button" role="radio" data-fx3d={k} aria-checked={fx3d.level === k} onClick={() => fx3d.set(k)}>{tx(l)}</button>)}
              </div>
              {fx3d.reduced && <small className="block mt-1">{tx('Tu sistema pide reducir el movimiento: se juega en plano.')}</small>}
            </div>
            <div className="lt-rw col">
              <b>{t('fontFamilyLabel')}</b>
              <div id="settings-font-family" className="lt-fonts" role="radiogroup" aria-label={t('fontFamilyLabel')}>
                {FONTS.map((f) => (
                  <button key={f.value} type="button" role="radio" data-font={f.value} aria-checked={prefs.fontFamilyKey === f.value} style={{ '--f': FONT_FAMILY_MAP[f.value] } as CSSProperties}
                    onClick={() => { update({ fontFamilyKey: f.value }); toast(`${t('fontFamilyLabel')}: ${tx(f.es)}`); }}>
                    <span aria-hidden="true">Aa</span><span>{tx(f.es)}</span>
                  </button>
                ))}
              </div>
            </div>
            <Row label={t('language')} htmlFor="ui-lang-select">
              <select id="ui-lang-select" className="lt-sel" style={{ width: 170 }} value={prefs.uiLanguage} onChange={(e) => { update({ uiLanguage: e.target.value as LanguageCode }); }}>
                {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
              </select>
            </Row>
          </section>

          <section className="lt-bx">
            <h3>{tx('App y datos')}</h3>
            {auth?.testDevice && !FREE_LAUNCH && (
              <Row id="settings-pro-row" label={<>{t('proPlanTitle')} · <span id="settings-pro-pill" className="lt-em">{auth.isPro ? 'PRO' : t('proFreeLabel')}</span></>} sub={tx('Modo pruebas: activa el PRO en este dispositivo sin pagar')}>
                <Switch on={auth.isPro} label={t('proPlanTitle')} onChange={() => auth.setTestPro(!auth.testPro)} />
              </Row>
            )}
            <MoreOptions store={store} tr={tr} toast={toast} onOpenContact={() => setContactOpen(true)} />
            <Row id="settings-legal-btn" icon="fa-scale-balanced" label={tx('Información legal')} sub={tx('Aviso legal, condiciones de uso y retirada de contenidos')} onClick={() => setLegalOpen(true)} />
            {isAdmin && <Row id="settings-admin-btn" icon="fa-shield-halved" label={tx('Panel de administración')} sub={tx('Denuncias y canciones ocultas')} onClick={() => setAdminOpen(true)} />}
          </section>
        </div>
      </div></div>
    </PageLayer>
    {open && legalOpen && <LegalModal onClose={() => setLegalOpen(false)} />}
    {open && adminOpen && <AdminModal onClose={() => setAdminOpen(false)} />}
    {contactOpen && <ContactModal onClose={() => setContactOpen(false)} tr={tr} toast={toast} />}
    </>
  );
}
