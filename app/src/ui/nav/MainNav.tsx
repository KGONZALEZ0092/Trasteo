// Navegación principal: cinco pestañas en el móvil y menú lateral con nombres en escritorio.
import { useEffect } from 'react';
import { usePrefs } from '../../state/prefs';
import { BrandMark } from '../BrandMark';
import { openView, type LegacyView } from './legacy';
import { BN_SHEETS } from './navItems';

/** Páginas con menú propio en el móvil. */
export type Hub = 'tools' | 'games' | 'me';
export type NavKey = 'songs' | 'favs' | 'setlists' | 'learn' | Hub | 'settings' | 'tuner' | 'scales' | 'diccionario' | 'mapa-acordes' | 'tocar' | 'componer' | 'perfil' | 'requests';

const TABS: { k: 'songs' | 'learn' | Hub; icon: string; label: string }[] = [
  { k: 'songs', icon: 'fa-music', label: 'Canciones' },
  { k: 'learn', icon: 'fa-graduation-cap', label: 'Aprende' },
  { k: 'tools', icon: 'fa-layer-group', label: 'Útiles' },
  { k: 'games', icon: 'fa-gamepad', label: 'Juegos' },
  { k: 'me', icon: 'fa-user', label: 'Tú' },
];
/** Pestaña que se marca en el móvil cuando la pantalla abierta no es una de las cinco. */
const TAB_OF: Partial<Record<NavKey, string>> = { favs: 'songs', setlists: 'songs', settings: 'me', tuner: 'tools', scales: 'tools', diccionario: 'tools', 'mapa-acordes': 'tools', tocar: 'tools', componer: 'tools', perfil: 'me', requests: 'me' };
const SHORT: Record<string, string> = { 'Diccionario de acordes': 'Diccionario' };

export function MainNav({ tabsHidden, sideHidden, current, onSongs, onFavs, onSetlists, onLearn, onHub, onSettings, onAccount, onRequests }: {
  /** Las pestañas se ocultan también dentro de una canción; el menú lateral, solo en juegos y a pantalla completa. */
  tabsHidden: boolean; sideHidden: boolean; current: NavKey;
  onSongs(): void; onFavs(): void; onSetlists(): void; onLearn(): void; onHub(h: Hub): void; onSettings(): void; onAccount(): void; onRequests(): void;
}) {
  const { tr } = usePrefs();
  const { tx } = tr;
  useEffect(() => { document.body.classList.toggle('bn-hide', tabsHidden); return () => document.body.classList.remove('bn-hide'); }, [tabsHidden]);
  useEffect(() => { document.body.classList.toggle('lt-noside', sideHidden); return () => document.body.classList.remove('lt-noside'); }, [sideHidden]);

  const tab = TAB_OF[current] ?? current;
  const go = (k: (typeof TABS)[number]['k']) => (k === 'songs' ? onSongs() : k === 'learn' ? onLearn() : onHub(k));
  const item = (icon: string, label: string, run: () => void, key?: NavKey) => (
    <button key={label} type="button" onClick={run} aria-current={key && key === current ? 'page' : undefined}><i className={`fa-solid ${icon}`} aria-hidden="true"></i><span>{tx(label)}</span></button>
  );
  return (
    <>
      <nav id="main-tabs" className="lt-mob" aria-label={tx('Navegación principal')}>
        {TABS.map((b) => (
          <button key={b.k} type="button" data-bn={b.k} onClick={() => go(b.k)} aria-current={tab === b.k ? 'page' : undefined}>
            <span className="ic"><i className={`fa-solid ${b.icon}`} aria-hidden="true"></i></span><span className="lb">{tx(b.label)}</span>
          </button>
        ))}
      </nav>
      <nav id="side-nav" className="lt-desk" aria-label={tx('Navegación principal')}>
        <div className="brand"><BrandMark /></div>
        {item('fa-music', 'Canciones', onSongs, 'songs')}
        {item('fa-star', 'Favoritas', onFavs, 'favs')}
        {item('fa-list-ul', 'Setlists', onSetlists, 'setlists')}
        {item('fa-graduation-cap', 'Aprende', onLearn, 'learn')}
        {item('fa-gamepad', 'Juegos', () => onHub('games'), 'games')}
        <h2>{tx('Herramientas')}</h2>
        {BN_SHEETS.tools.items.map((it) => item(it.icon, SHORT[it.label] ?? it.label, () => openView(it.target as LegacyView), it.target === 'afinador' ? 'tuner' : it.target === 'escalas' ? 'scales' : it.target as NavKey))}
        <div className="end">
          {item('fa-hand-holding-heart', 'Peticiones', onRequests, 'requests')}
          {item('fa-trophy', 'Perfil y ranking', () => openView('perfil'), 'perfil')}
          {item('fa-user', 'Cuenta', onAccount)}
          {item('fa-gear', 'Ajustes', onSettings, 'settings')}
        </div>
      </nav>
    </>
  );
}

/** Cabecera de las pestañas del móvil: nombre de la página (o el logo) y «Afinar», siempre a mano. */
export function PageHead({ title, tuner = true }: { title?: string; tuner?: boolean }) {
  const { tr } = usePrefs();
  const { tx } = tr;
  return (
    <header className="lt-head lt-mob">
      {title ? <h1>{tx(title)}</h1> : <BrandMark />}
      <span className="lt-sp"></span>
      {tuner && <button type="button" id="tuner-header-btn" onClick={() => openView('afinador')} className="lt-bt pr"><i className="fa-solid fa-waveform" aria-hidden="true"></i>{tx('Afinar')}</button>}
    </header>
  );
}
