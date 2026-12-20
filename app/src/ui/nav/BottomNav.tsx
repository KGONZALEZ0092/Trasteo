// Barra inferior del móvil (#bottom-nav) y su hoja de opciones (#bn-sheet), como en la app actual.
// Lo que ya existe en la v3 se abre aquí (openView); lo demás abre la app actual en esa pantalla.
import { useEffect, useState } from 'react';
import { usePrefs } from '../../state/prefs';
import { openView } from './legacy';
import { BN_SHEETS, type NavTarget } from './navItems';

type SheetKey = keyof typeof BN_SHEETS;
export type BnKey = 'songs' | 'favs' | 'learn' | 'tuner' | SheetKey;

const BUTTONS: { k: BnKey; tile: string; icon: string; label: string }[] = [
  { k: 'songs', tile: 'text-amber-300', icon: 'fa-music', label: 'Canciones' },
  { k: 'favs', tile: 'text-amber-400', icon: 'fa-star', label: 'Favoritos' },
  { k: 'learn', tile: 'text-sky-400', icon: 'fa-graduation-cap', label: 'Aprende' },
  { k: 'tuner', tile: 'bn-tile-main', icon: 'fa-wave-square', label: 'Afinador' },
  { k: 'games', tile: 'text-emerald-400', icon: 'fa-gamepad', label: 'Juegos' },
  { k: 'tools', tile: 'text-amber-300', icon: 'fa-layer-group', label: 'Útiles' },
  { k: 'me', tile: 'text-amber-400', icon: 'fa-user', label: 'Cuenta' },
];

export function BottomNav({ hidden, favoritesOnly, current, onSongs, onFavs, onSettings, onAccount, onRequests }: {
  hidden: boolean; favoritesOnly: boolean; /** Pantalla abierta que tiene botón propio (p. ej. el afinador). */ current?: BnKey;
  onSongs(): void; onFavs(): void; onSettings(): void; onAccount(): void; onRequests(): void;
}) {
  const { tr } = usePrefs();
  const { tx } = tr;
  const [sheet, setSheet] = useState<SheetKey | null>(null);
  const [shown, setShown] = useState(false);
  const active: BnKey = sheet ?? current ?? (favoritesOnly ? 'favs' : 'songs');

  useEffect(() => { document.body.classList.toggle('bn-hide', hidden); return () => document.body.classList.remove('bn-hide'); }, [hidden]);
  useEffect(() => {
    if (!sheet) { setShown(false); return; }
    const id = requestAnimationFrame(() => setShown(true));
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setSheet(null); };
    document.addEventListener('keydown', onKey);
    return () => { cancelAnimationFrame(id); document.removeEventListener('keydown', onKey); };
  }, [sheet]);

  const run = (target: NavTarget) => { setSheet(null); if (target === 'settings') onSettings(); else if (target === 'account') onAccount(); else if (target === 'requests') onRequests(); else openView(target); };
  const go = (k: BnKey) => {
    if (k === 'songs') { setSheet(null); onSongs(); return; }
    if (k === 'favs') { setSheet(null); onFavs(); return; }
    if (k === 'learn') { openView('aprende'); return; }
    if (k === 'tuner') { setSheet(null); openView('afinador'); return; }
    setSheet((cur) => (cur === k ? null : k));
  };

  return (
    <>
      <nav id="bottom-nav" className="lg:hidden" aria-label={tx('Navegación principal')}>
        {BUTTONS.map((b) => (
          <button key={b.k} type="button" data-bn={b.k} onClick={() => go(b.k)} aria-current={active === b.k ? 'page' : undefined}
            className={[active === b.k ? 'bn-on' : '', b.k === 'favs' && favoritesOnly ? 'bn-fav-on' : ''].filter(Boolean).join(' ') || undefined}>
            <span className={`bn-tile ${b.tile}`}><i className={`fa-solid ${b.icon}`} aria-hidden="true"></i></span>
            <span className="bn-lbl">{tx(b.label)}</span>
          </button>
        ))}
      </nav>
      {sheet && (
        <div id="bn-sheet" className={`lg:hidden ${shown ? 'bn-open' : ''}`} onClick={(e) => { if (e.target === e.currentTarget) setSheet(null); }}>
          <div className="bn-panel" role="dialog" aria-modal="true" aria-labelledby="bn-sheet-title">
            <div className="flex items-center justify-between px-2 pb-1">
              <span id="bn-sheet-title" className="text-sm font-extrabold text-stone-900">{tx(BN_SHEETS[sheet].title)}</span>
              <button type="button" onClick={() => setSheet(null)} className="w-8 h-8 rounded-lg bg-stone-100 text-stone-600 text-xs" aria-label={tx('Cerrar')}><i className="fa-solid fa-xmark" aria-hidden="true"></i></button>
            </div>
            <div className="space-y-0.5">
              {BN_SHEETS[sheet].items.map((it) => (
                <button key={it.label} type="button" onClick={() => run(it.target)} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-stone-100 text-left">
                  <span className={`w-10 h-10 rounded-xl bg-[#F7F4EE] border border-[#E6DEC8] flex items-center justify-center ${it.color} shrink-0`}><i className={`fa-solid ${it.icon}`} aria-hidden="true"></i></span>
                  <span className="min-w-0"><span className="block text-sm font-extrabold text-stone-900">{tx(it.label)}</span><span className="block text-[11px] text-stone-500 truncate">{tx(it.sub)}</span></span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
