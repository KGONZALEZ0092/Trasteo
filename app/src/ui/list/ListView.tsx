// Lista de canciones: buscador, filtros (Todas, Favoritas, Recientes, Setlists), etiquetas y, al lado o encima,
// la rutina de hoy y el reto de la semana. El resto de pantallas se abre desde los menús (nav/MainNav.tsx).
import { SignInLink } from '../account/SignInLink';
import { useMemo, useRef, useState } from 'react';
import { SONG_POINTS } from '../../features/progress/songInvite';
import { availableTags, filterSongs, isSongUnreviewed, type ListTab } from '../../features/library/filterSongs';
import { formatChordDisplay } from '../../music/notes';
import { displaySongTitle } from '../../music/text';
import { FREE_FAVORITES_LIMIT, useLibrary } from '../../state/library';
import { useOptionalAuth } from '../../state/auth';
import { usePrefs } from '../../state/prefs';
import { openView } from '../nav/legacy';
import { PageHead } from '../nav/MainNav';
import { SetlistsPanel } from '../setlists/SetlistsPanel';
import { hasSong } from '../../features/library/setlists';
import type { Song } from '../../data/types';
import { DailyRoutine, WeeklyChallenge } from './DailyPanels';
import { isoWeekTag, shouldOfferWeek, weekSummary } from '../../features/progress/weekSummary';

/** Etiquetas que se ven en escritorio antes de pulsar «Más». */
const TAGS_SHOWN = 10;

export interface ListNav {
  tab: ListTab; setTab(t: ListTab): void;
  activeSetlistId: string | null; setActiveSetlistId(id: string | null): void;
  openFromSetlist(setlistId: string, songId: string | number): void;
  startGig(setlistId: string): void;
  addToSetlist(song: Song): void;
  favoritesOnly: boolean; setFavoritesOnly(on: boolean): void;
}

export function ListView({ onOpenSong, onCreateSong, onAddMissing, onOpenRequests, nav }: { onOpenSong(id: string | number): void; onCreateSong(): void; onAddMissing(title: string): void; onOpenRequests(prefill?: string): void; nav: ListNav }) {
  const loggedIn = !!useOptionalAuth()?.user;
  const { prefs, tr, toast } = usePrefs();
  const { t, tx } = tr;
  const { songs, status, reload, favorites, toggleFavorite, stats, setlists } = useLibrary();
  const [query, setQuery] = useState('');
  const { favoritesOnly, setFavoritesOnly } = nav;
  const { tab, setTab } = nav;
  const [tag, setTag] = useState('');
  // Búsqueda sin resultados en todo el catálogo (no en favoritas ni en otra pestaña o etiqueta, donde la canción sí puede existir).
  const q0 = query.trim();
  const missing = q0.length >= 2 && tab === 'all' && !favoritesOnly && !tag && songs.length > 0;
  const searchRef = useRef<HTMLInputElement>(null);
  const countRef = useRef<HTMLDivElement>(null);
  // Búsqueda por voz (startVoiceSearch de la app anterior): solo si el navegador la permite.
  type Rec = { lang: string; interimResults: boolean; maxAlternatives: number; start(): void; stop(): void;
    onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null };
  const SpeechRec = (window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec }).SpeechRecognition
    || (window as unknown as { webkitSpeechRecognition?: new () => Rec }).webkitSpeechRecognition;
  const voiceRef = useRef<Rec | null>(null);
  const [listening, setListening] = useState(false);
  const [tagsOpen, setTagsOpen] = useState(false);
  const voiceSearch = () => {
    if (!SpeechRec) { toast(tx('Tu navegador no permite buscar por voz')); return; }
    if (voiceRef.current) { try { voiceRef.current.stop(); } catch { /* ya parado */ } return; }
    const rec = new SpeechRec(); voiceRef.current = rec;
    rec.lang = prefs.uiLanguage === 'en' ? 'en-US' : 'es-ES'; rec.interimResults = true; rec.maxAlternatives = 1;
    rec.onresult = (e) => { setQuery(Array.from(e.results).map((r) => r[0]!.transcript).join(' ').trim()); };
    rec.onerror = (e) => { if (e.error === 'not-allowed') toast(tx('Permite el micrófono para buscar por voz')); };
    rec.onend = () => { voiceRef.current = null; setListening(false); };
    setListening(true);
    try { rec.start(); } catch { voiceRef.current = null; setListening(false); }
  };
  const listBusy = !!query.trim() || favoritesOnly || tab !== 'all';

  const items = useMemo(() => filterSongs(songs, { query, favoritesOnly, favorites, tag, tab, stats }), [songs, query, favoritesOnly, favorites, tag, tab, stats]);
  const tags = useMemo(() => availableTags(songs), [songs]);

  const onFav = (id: string | number) => {
    if (!toggleFavorite(id)) toast(tx(`Límite de ${FREE_FAVORITES_LIMIT} favoritos alcanzado en la versión gratis. Activa PRO para ilimitados.`));
  };

  let statusMsg: { text: string; error: boolean } | null = null;
  if (status.kind === 'loading') statusMsg = { text: tx('Conectando con el catálogo público…'), error: false };
  else if (status.kind === 'error') statusMsg = {
    text: status.offline ? tx('Sin conexión: no se ha podido cargar el catálogo. Tienes la canción de prueba mientras tanto.')
      : tx('No se ha podido cargar el catálogo de canciones. Tienes la canción de prueba mientras tanto.'), error: !status.offline,
  };
  else if (status.savedAt) statusMsg = { text: `${tx('Sin conexión: estás viendo tus favoritas guardadas en este dispositivo')} (${new Date(status.savedAt).toLocaleDateString()}).`, error: false };
  else if (status.empty) statusMsg = { text: tx('La conexión funciona, pero public.songs no contiene canciones todavía. Tienes una canción de prueba para ir probando.'), error: false };

  // Favoritas es un filtro más: los cuatro se excluyen entre sí.
  const filter: ListTab | 'favs' = favoritesOnly ? 'favs' : tab;
  const pick = (k: ListTab | 'favs') => { setFavoritesOnly(k === 'favs'); setTab(k === 'favs' ? 'all' : k); };
  const shownTags = tagsOpen || tags.length <= TAGS_SHOWN ? tags : tags.slice(0, TAGS_SHOWN).concat(tag && !tags.slice(0, TAGS_SHOWN).includes(tag) ? [tag] : []);

  return (
    <div id="view-list" className="flex-1 flex flex-col">
      <PageHead />
      <div className="lt-home flex-1">
        <div className="lt-bar">
          <div className="lt-srch" role="search">
            <i className="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
            <input ref={searchRef} type="text" id="search-input" value={query} aria-label={t('searchPlaceholder')} title={t('searchPlaceholder')}
              onChange={(e) => { setQuery(e.target.value); if (e.target.value) countRef.current?.scrollIntoView?.({ block: 'nearest' }); }}
              placeholder={listening ? tx('Te escucho… di el título o el artista') : t('searchPlaceholder')} />
            {query && (
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { setQuery(''); searchRef.current?.focus(); }} className="lt-ib q" title={tx('Limpiar búsqueda')} aria-label={tx('Limpiar búsqueda')}>
                <i className="fa-solid fa-xmark" aria-hidden="true"></i>
              </button>
            )}
            {SpeechRec && (
              <button type="button" id="voice-search-btn" onClick={voiceSearch} className={`lt-ib ${listening ? 'act animate-pulse' : ''}`} aria-pressed={listening} title={tx('Buscar por voz')} aria-label={tx('Buscar por voz')}>
                <i className="fa-solid fa-microphone" aria-hidden="true"></i>
              </button>
            )}
          </div>
          <div className="lt-seg" role="group" aria-label={tx('Canciones')}>
            {([['all', t('tabAll')], ['favs', tx('Favoritas')], ['recent', t('tabRecent')], ['setlists', t('tabSetlists')]] as const).map(([k, label]) => (
              <button key={k} type="button" data-filter={k} onClick={() => pick(k)} aria-pressed={filter === k}>{label}</button>
            ))}
          </div>
          <button type="button" id="create-song-header-btn" onClick={onCreateSong} className="lt-bt pr lt-desk"><i className="fa-solid fa-plus" aria-hidden="true"></i>{tx('Crear canción')}</button>
        </div>

        <div className="lt-cols">
          <aside className={`lt-aside${listBusy ? ' busy' : ''}`}>
            {/* En el móvil, mientras buscas o filtras, este bloque se oculta para que los resultados salgan arriba. */}
            <WeekBanner />
            {loggedIn && <div className="lt-card lt-today"><DailyRoutine onOpenSong={onOpenSong} /><WeeklyChallenge onCreateSong={onCreateSong} /></div>}
            <div className="lt-disc">
              <button type="button" onClick={() => openView('tocar')} className="lt-card"><i className="fa-solid fa-unlock-keyhole" aria-hidden="true"></i><span className="lt-g"><b>{tx('¿Qué puedo tocar?')}</b><small>{tx('Canciones con tus acordes')}</small></span></button>
              <button type="button" onClick={() => onOpenRequests()} className="lt-card"><i className="fa-solid fa-hand-holding-heart" aria-hidden="true"></i><span className="lt-g"><b>{tx('Peticiones')}</b><small>{tx('Pide o sube canciones')}</small></span></button>
            </div>
          </aside>

          <div className="lt-main">
            {tab === 'setlists' && (
              <div className="lt-card mt-3 overflow-hidden"><SetlistsPanel activeId={nav.activeSetlistId} onSelect={nav.setActiveSetlistId} onOpenSong={nav.openFromSetlist} onStartGig={nav.startGig} /></div>
            )}
            <div ref={countRef} className="lt-cnt">
              <span aria-live="polite" className="tabular-nums">{items.length} {items.length === 1 ? t('songsFoundSingle') : t('songsFoundPlural')}</span>
              <span className="lt-sp"></span>
              {tags.length > 0 && (
                <button type="button" id="tags-toggle" onClick={() => setTagsOpen((v) => !v)} aria-expanded={tagsOpen} className="lt-bt tx lt-mob"><i className="fa-solid fa-filter" aria-hidden="true"></i>{tag ? `#${tag}` : tx('Etiquetas')}</button>
              )}
              <button type="button" id="create-song-btn" onClick={onCreateSong} className="lt-bt lt-mob"><i className="fa-solid fa-plus" aria-hidden="true"></i>{tx('Crear')}</button>
            </div>
            {tags.length > 0 && (
              <div className={`lt-tags lt-tagrow${tagsOpen ? '' : ' shut'}`} role="group" aria-label={tx('Etiquetas')}>
                <button type="button" onClick={() => setTag('')} aria-pressed={!tag}>{t('tabAll')}</button>
                {shownTags.map((tg) => <button key={tg} type="button" onClick={() => setTag(tag === tg ? '' : tg)} aria-pressed={tag === tg}>#{tg}</button>)}
                {tags.length > TAGS_SHOWN && <button type="button" onClick={() => setTagsOpen((v) => !v)} aria-expanded={tagsOpen} className="lt-desk">{tx(tagsOpen ? 'Menos' : 'Más')}</button>}
              </div>
            )}

            {statusMsg && (
              <div role="status" aria-live="polite" className={`mb-3 px-3 py-2 rounded-xl border text-sm flex items-center justify-between gap-2 ${statusMsg.error ? 'bg-rose-50 border-rose-200 text-rose-800' : 'bg-amber-50 border-amber-200 text-amber-900'}`}>
                <span>{statusMsg.text}</span>
                {status.kind === 'error' && <button type="button" onClick={reload} className="lt-bt shrink-0">{tx('Reintentar')}</button>}
              </div>
            )}

            {items.length > 0 ? (
              <main id="song-list" className="lt-card lt-list">
                {items.map(({ song, lyricHit }) => {
                  const isFav = favorites.has(String(song.id));
                  const inSetlist = setlists.some((sl) => hasSong(sl, song.id));
                  const verCount = song.versions?.length || 1;
                  const sub = [song.artist || '', ...(song.tags || []).slice(0, 2).map((tg) => `#${tg}`), verCount > 1 ? `${verCount} vers.` : ''].filter(Boolean).join(' · ');
                  return (
                    <div key={String(song.id)} role="button" tabIndex={0} onClick={() => onOpenSong(song.id)} className="lt-song"
                      onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onOpenSong(song.id); } }}>
                      <div className="lt-g lt-cut">
                        <b>{displaySongTitle(song)}</b>
                        <small>
                          {query && lyricHit && <span className="lt-em" title={tx('La búsqueda aparece en la letra')}>{tx('En la letra')} · </span>}
                          {isSongUnreviewed(song) && <span className="lt-em" title={tx('Aún nadie la ha votado')}>{tx('Sin revisar')}{sub ? ' · ' : ''}</span>}
                          {sub}
                        </small>
                      </div>
                      <span className="lt-key">{formatChordDisplay(song.key || 'C', prefs.notation)}</span>
                      <button type="button" onClick={(e) => { e.stopPropagation(); nav.addToSetlist(song); }} className={`lt-ib ${inSetlist ? 'act' : 'q'}`} title={tx('Añadir a setlist')} aria-label={tx('Añadir a setlist')}>
                        <i className="fa-solid fa-list-ul" aria-hidden="true"></i>
                      </button>
                      <button type="button" onClick={(e) => { e.stopPropagation(); onFav(song.id); }} className={`lt-ib ${isFav ? 'act' : 'q'}`} title={tx('Favorita')} aria-label={tx('Favorita')} aria-pressed={isFav}>
                        <i className={`fa-${isFav ? 'solid' : 'regular'} fa-star`} aria-hidden="true"></i>
                      </button>
                    </div>
                  );
                })}
              </main>
            ) : (
              <div className="lt-card flex flex-col items-center justify-center px-6 py-10 text-center">
                <i className="fa-solid fa-music text-2xl mb-2" style={{ color: 'var(--lt-mu)' }} aria-hidden="true"></i>
                {missing ? (<>
                  <p className="font-bold">{tx('Esta aún no la tenemos')} 🎶</p>
                  <p className="lt-small mt-1 max-w-xs">{tx(`Añádela tú y gana ${SONG_POINTS} puntos. Puedes escribirla o hacer una foto a tu hoja.`)}</p>
                  {!loggedIn && <p className="lt-small mt-1"><SignInLink label={tx('Inicia sesión')} />{tx(' antes de subirla para sumar los puntos.')}</p>}
                  <button type="button" id="empty-add-btn" onClick={() => onAddMissing(q0.charAt(0).toUpperCase() + q0.slice(1))} className="lt-bt pr mt-3 max-w-full">
                    <i className="fa-solid fa-plus shrink-0" aria-hidden="true"></i><span className="truncate">{tx('Añadir')} «{q0}»</span>
                  </button>
                </>) : (<>
                  <p className="font-bold">{t('emptyTitle')}</p>
                  <p className="lt-small mt-1">{tx('Prueba con otro término o crea una canción nueva.')}</p>
                </>)}
                {q0.length >= 2 && (
                  <button type="button" id="empty-request-btn" onClick={() => onOpenRequests(q0)} className={`lt-bt mt-2 max-w-full ${missing ? 'tx' : 'pr'}`}>
                    <i className="fa-solid fa-hand-holding-heart shrink-0" aria-hidden="true"></i><span className="truncate">{missing ? tx('No la tengo, prefiero pedirla') : <>{tx('Pide')} «{q0}»</>}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Domingo o lunes, si hubo práctica esa semana: aviso de que el resumen semanal está listo. */
function WeekBanner() {
  const { tr, store } = usePrefs();
  const { tx } = tr;
  const { songs, stats } = useLibrary();
  const [hidden, setHidden] = useState(false);
  const signedIn = !!useOptionalAuth()?.user; // el resumen semanal es de tu cuenta: sin sesión no se ofrece
  const show = useMemo(() => { const sc = store.readScores(); return shouldOfferWeek(sc, weekSummary(sc, stats, songs)); }, [store, stats, songs]);
  if (!signedIn || !show || hidden) return null;
  return (
    <div id="week-banner" className="lt-card flex items-center gap-2 pl-3.5">
      <i className="fa-solid fa-chart-column " style={{ color: 'var(--lt-prt)' }} aria-hidden="true"></i>
      <button type="button" onClick={() => { setHidden(true); window.dispatchEvent(new Event('trasteo:open-week')); }} className="lt-g font-bold text-sm py-3">{tx('Tu resumen de la semana está listo')} <span className="lt-em">{tx('Ver y compartir')} →</span></button>
      <button type="button" onClick={() => { setHidden(true); store.writeScores({ ...store.readScores(), weekSummarySeen: isoWeekTag() }); }} className="lt-ib q" aria-label={tx('Cerrar')}><i className="fa-solid fa-xmark" aria-hidden="true"></i></button>
    </div>
  );
}
