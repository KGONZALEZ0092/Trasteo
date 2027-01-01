// Lista de canciones: traslado de #view-list y renderList() de index.html (mismo marcado y clases).
// Solo están los controles que ya funcionan en la v3; los demás llegan en sus bloques (ver informe).
import { SignInLink } from '../account/SignInLink';
import { useMemo, useRef, useState } from 'react';
import { SONG_POINTS } from '../../features/progress/songInvite';
import { availableTags, filterSongs, isSongUnreviewed, type ListTab } from '../../features/library/filterSongs';
import { formatChordDisplay } from '../../music/notes';
import { displaySongTitle } from '../../music/text';
import { FREE_FAVORITES_LIMIT, useLibrary } from '../../state/library';
import { useOptionalAuth } from '../../state/auth';
import { usePrefs } from '../../state/prefs';
import { openView, type LegacyView } from '../nav/legacy';
import { BN_SHEETS } from '../nav/navItems';
import { BrandMark } from '../BrandMark';
import { SetlistsPanel } from '../setlists/SetlistsPanel';
import { hasSong } from '../../features/library/setlists';
import type { Song } from '../../data/types';
import { tagTone } from '../tagTone';
import { DailyRoutine, WeeklyChallenge } from './DailyPanels';
import { isoWeekTag, shouldOfferWeek, weekSummary } from '../../features/progress/weekSummary';

const HDR_BTN = 'w-7 h-7 rounded-lg bg-zinc-900 hover:bg-zinc-800 active:scale-95 flex items-center justify-center text-zinc-100 border border-zinc-700 transition text-xs';
const TAB_ON = 'px-2.5 py-1 rounded-full bg-amber-500 text-zinc-950 font-semibold transition';
const TAB_OFF = 'px-2.5 py-1 rounded-full bg-zinc-900 text-zinc-300 border border-zinc-800 hover:bg-zinc-800 transition';

export interface ListNav {
  tab: ListTab; setTab(t: ListTab): void;
  activeSetlistId: string | null; setActiveSetlistId(id: string | null): void;
  openFromSetlist(setlistId: string, songId: string | number): void;
  startGig(setlistId: string): void;
  addToSetlist(song: Song): void;
  favoritesOnly: boolean; setFavoritesOnly(on: boolean): void;
}

export function ListView({ onOpenSong, onOpenSettings, onOpenAccount, onCreateSong, onAddMissing, onOpenRequests, nav }: { onOpenSong(id: string | number): void; onOpenSettings(): void; onOpenAccount(): void; onCreateSong(): void; onAddMissing(title: string): void; onOpenRequests(prefill?: string): void; nav: ListNav }) {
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
  const [gamesOpen, setGamesOpen] = useState(false);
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

  return (
    <div className="flex-1 flex flex-col">
      <header className="app-bar relative z-20 bg-black text-white border-b border-zinc-800 px-3 lg:px-6 py-2">
        <div className="flex flex-wrap lg:flex-nowrap items-center justify-between gap-2 lg:gap-4">
          <div className="flex items-center gap-2 min-w-0 shrink-0 w-full lg:w-auto">
            <BrandMark />
            <div className="flex items-center gap-1.5 lg:gap-1 shrink-0 ml-auto lg:ml-0">
              <button type="button" id="fav-filter-btn" onClick={() => { const on = !favoritesOnly; setFavoritesOnly(on); if (on && tab !== 'all') setTab('all'); }}
                className={favoritesOnly ? 'w-7 h-7 rounded-lg bg-amber-500 text-zinc-950 active:scale-95 flex items-center justify-center border border-amber-300 transition text-xs' : 'w-7 h-7 rounded-lg bg-zinc-900 hover:bg-zinc-800 active:scale-95 flex items-center justify-center text-zinc-300 border border-zinc-700 transition text-xs'}
                title={tx('Favoritas')} aria-label={tx('Favoritas')} aria-pressed={favoritesOnly}>
                <i className="fa-solid fa-star text-amber-400" aria-hidden="true"></i>
              </button>
              <button type="button" id="lessons-header-btn" onClick={() => openView('aprende')} className={`${HDR_BTN} text-zinc-100`} title={tx('Aprende teoría')} aria-label={tx('Aprende teoría')}>
                <i className="fa-solid fa-graduation-cap text-sky-400" aria-hidden="true"></i>
              </button>
              <button type="button" id="profile-header-btn" onClick={() => openView('perfil')} className={`hidden lg:flex ${HDR_BTN} text-zinc-100`} title={tx('Perfil y ranking')} aria-label={tx('Perfil y ranking')}>
                <i className="fa-solid fa-trophy text-amber-400" aria-hidden="true"></i>
              </button>
              <button type="button" id="auth-header-btn" onClick={onOpenAccount} className={loggedIn ? 'hidden lg:flex w-7 h-7 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 active:scale-95 items-center justify-center text-amber-300 border border-amber-400/60 transition text-xs' : `hidden lg:flex ${HDR_BTN} text-zinc-100`} title={tx('Cuenta y favoritos')} aria-label={tx('Cuenta y favoritos')}>
                <i className="fa-solid fa-user text-amber-400" aria-hidden="true"></i>
              </button>
              <button type="button" id="scales-header-btn" onClick={() => openView('escalas')} className={`hidden lg:flex ${HDR_BTN} text-amber-300`} title={tx('Escalas y Círculo de Quintas')} aria-label={tx('Escalas y Círculo de Quintas')}>
                <i className="fa-solid fa-layer-group" aria-hidden="true"></i>
              </button>
              <button type="button" id="chord-dict-header-btn" onClick={() => openView('diccionario')} className={`hidden lg:flex ${HDR_BTN} text-amber-300`} title={tx('Diccionario de acordes y arpegios')} aria-label={tx('Diccionario de acordes y arpegios')}>
                <i className="fa-solid fa-book-open" aria-hidden="true"></i>
              </button>
              <button type="button" id="tuner-header-btn" onClick={() => openView('afinador')} className="w-7 h-7 rounded-lg bg-amber-400 hover:bg-amber-500 active:scale-95 text-zinc-950 flex items-center justify-center transition text-xs" title={tx('Afinador')} aria-label={tx('Afinador')}>
                <i className="fa-solid fa-waveform" aria-hidden="true"></i>
              </button>
              <span className="relative">
                <button type="button" id="game-header-btn" onClick={() => setGamesOpen((v) => !v)} aria-expanded={gamesOpen} aria-haspopup="menu" className={`${HDR_BTN} text-emerald-400`} title={tx('Juegos')} aria-label={tx('Juegos')}>
                  <i className="fa-solid fa-gamepad" aria-hidden="true"></i>
                </button>
                {gamesOpen && (
                  <>
                    <span className="fixed inset-0 z-40" onClick={() => setGamesOpen(false)} aria-hidden="true"></span>
                    <span id="games-menu" role="menu" className="absolute right-0 lg:left-0 lg:right-auto top-full mt-2 z-50 w-72 bg-white text-stone-900 rounded-2xl shadow-2xl border border-[#E6DEC8] p-1.5 block">
                      {BN_SHEETS.games.items.map((it) => (
                        <button key={it.label} type="button" role="menuitem" onClick={() => { setGamesOpen(false); openView(it.target as LegacyView); }}
                          className="w-full flex items-center gap-3 px-2.5 py-2 rounded-xl hover:bg-stone-100 text-left">
                          <span className={`w-9 h-9 rounded-xl bg-[#F7F4EE] border border-[#E6DEC8] flex items-center justify-center shrink-0`}><i className={`fa-solid ${it.icon} ${it.color}`} aria-hidden="true"></i></span>
                          <span className="min-w-0"><span className="block text-sm font-extrabold text-stone-900">{tx(it.label)}</span><span className="block text-[11px] text-stone-500 truncate">{tx(it.sub)}</span></span>
                        </button>
                      ))}
                    </span>
                  </>
                )}
              </span>
              <button type="button" id="composer-header-btn" onClick={() => openView('componer')} className={`hidden lg:flex ${HDR_BTN} text-pink-400`} title={tx('Componer')} aria-label={tx('Componer')}>
                <i className="fa-solid fa-pen-nib" aria-hidden="true"></i>
              </button>
              <button type="button" id="chord-map-header-btn" onClick={() => openView('mapa-acordes')} className={`hidden lg:flex ${HDR_BTN} text-emerald-400`} title={tx('Mapa de acordes')} aria-label={tx('Mapa de acordes')}>
                <i className="fa-solid fa-diagram-project" aria-hidden="true"></i>
              </button>
              <button type="button" id="metronome-header-btn" onClick={() => openView('metronomo')} className={`hidden lg:flex ${HDR_BTN} text-violet-400`} title={tx('Metrónomo')} aria-label={tx('Metrónomo')}>
                <i className="fa-solid fa-stopwatch-20" aria-hidden="true"></i>
              </button>
              <button type="button" id="settings-header-btn" onClick={onOpenSettings} className={`hidden lg:flex ${HDR_BTN}`} title={t('settings')} aria-label={t('settings')}>
                <i className="fa-solid fa-gear text-amber-300" aria-hidden="true"></i>
              </button>
            </div>
          </div>

          <div className="relative w-full lg:flex-1 min-w-0 lg:min-w-[220px] lg:max-w-xl">
            <i className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 text-xs" aria-hidden="true"></i>
            <input ref={searchRef} type="text" id="search-input" value={query} aria-label={t('searchPlaceholder')} title={t('searchPlaceholder')}
              onChange={(e) => { setQuery(e.target.value); if (e.target.value) countRef.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' }); }}
              placeholder={listening ? tx('Te escucho… di el título o el artista') : t('searchPlaceholder')}
              className="w-full bg-zinc-900 text-white placeholder-zinc-400 rounded-xl pl-9 pr-16 py-1.5 text-sm border border-zinc-800 focus:outline-none focus:border-amber-500 transition" />
            {SpeechRec && (
              <button type="button" id="voice-search-btn" onClick={voiceSearch} className={`absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-md hover:text-white text-xs ${listening ? 'text-rose-400 animate-pulse' : 'text-zinc-300'}`}
                title={tx('Buscar por voz')} aria-label={tx('Buscar por voz')}>
                <i className="fa-solid fa-microphone" aria-hidden="true"></i>
              </button>
            )}
            {query && (
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { setQuery(''); searchRef.current?.focus(); }}
                className="absolute right-9 top-1/2 -translate-y-1/2 z-10 w-8 h-8 flex items-center justify-center rounded-lg text-zinc-400 hover:text-white text-sm"
                title={tx('Limpiar búsqueda')} aria-label={tx('Limpiar búsqueda')}>
                <i className="fa-solid fa-xmark" aria-hidden="true"></i>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 text-[11px] shrink-0 lg:pr-2">
            <button type="button" onClick={() => setTab('all')} className={tab === 'all' ? TAB_ON : TAB_OFF} aria-pressed={tab === 'all'}>{t('tabAll')}</button>
            <button type="button" onClick={() => setTab('recent')} className={tab === 'recent' ? TAB_ON : TAB_OFF} aria-pressed={tab === 'recent'}>{t('tabRecent')}</button>
            <button type="button" onClick={() => setTab('setlists')} className={tab === 'setlists' ? TAB_ON : TAB_OFF} aria-pressed={tab === 'setlists'}>{t('tabSetlists')}</button>
          </div>
        </div>
      </header>

      {tab === 'setlists' && (
        <SetlistsPanel activeId={nav.activeSetlistId} onSelect={nav.setActiveSetlistId} onOpenSong={nav.openFromSetlist} onStartGig={nav.startGig} />
      )}

      {tags.length > 0 && (
        <div className="px-3 lg:px-6 py-1.5 bg-[#FAF7F2] border-b border-[#EFE9DC] flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <button type="button" onClick={() => setTag('')} className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 transition ${!tag ? 'bg-stone-900 text-white' : 'bg-white border border-[#DED5C1] text-stone-600 hover:bg-amber-50'}`}>{t('tabAll')}</button>
          {tags.map((tg) => (
            <button key={tg} type="button" onClick={() => setTag(tg)} className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 transition ${tag === tg ? 'bg-amber-600 text-white' : 'bg-white border border-[#DED5C1] text-stone-700 hover:bg-amber-50'}`}>#{tg}</button>
          ))}
        </div>
      )}

      <div ref={countRef} className="px-3 lg:px-6 py-1.5 text-center lg:text-left text-[11px] font-semibold text-stone-500 bg-[#FAF7F2] border-b border-[#EFE9DC] tabular-nums" aria-live="polite">
        {items.length} {items.length === 1 ? t('songsFoundSingle') : t('songsFoundPlural')}
      </div>
      {/* Mientras buscas, la rutina, el reto y los accesos se ocultan para que los resultados salgan arriba (syncListExtras) */}
      {!listBusy && <WeekBanner />}
      {/* La rutina de hoy y el reto semanal, solo con la sesión iniciada. */}
      {!listBusy && loggedIn && <DailyRoutine onOpenSong={onOpenSong} />}
      {!listBusy && loggedIn && <WeeklyChallenge onCreateSong={onCreateSong} />}
      <div id="discover-bar" className={`mx-3 lg:mx-6 mt-2 grid grid-cols-2 gap-2${listBusy ? ' hidden' : ''}`}>
        <button type="button" onClick={() => openView('tocar')} className="flex items-center gap-2 px-3 py-2.5 rounded-2xl bg-white border border-[#E6DEC8] hover:border-amber-400 text-left min-w-0">
          <span className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0"><i className="fa-solid fa-unlock-keyhole" aria-hidden="true"></i></span>
          <span className="min-w-0"><span className="block text-sm font-extrabold text-stone-900 truncate">{tx('¿Qué puedo tocar?')}</span><span className="block text-[11px] text-stone-500 truncate">{tx('Canciones con tus acordes')}</span></span>
        </button>
        <button type="button" onClick={() => onOpenRequests()} className="flex items-center gap-2 px-3 py-2.5 rounded-2xl bg-white border border-[#E6DEC8] hover:border-rose-400 text-left min-w-0">
          <span className="w-9 h-9 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0"><i className="fa-solid fa-hand-holding-heart" aria-hidden="true"></i></span>
          <span className="min-w-0"><span className="block text-sm font-extrabold text-stone-900 truncate">{tx('Peticiones')}</span><span className="block text-[11px] text-stone-500 truncate">{tx('Pide o sube canciones')}</span></span>
        </button>
      </div>

      {statusMsg && (
        <div role="status" aria-live="polite" className={`mx-3 lg:mx-6 mt-2 px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 ${statusMsg.error ? 'bg-rose-50 border-rose-200 text-rose-800' : 'bg-amber-50 border-amber-200 text-amber-900'}`}>
          <span>{statusMsg.text}</span>
          {status.kind === 'error' && (
            <button type="button" onClick={reload} className="shrink-0 px-2 py-1 rounded-lg bg-white border border-current text-[11px] font-bold">{tx('Reintentar')}</button>
          )}
        </div>
      )}

      {items.length > 0 ? (
        <main id="song-list" className="flex-1 divide-y divide-[#EFE9DC] lg:divide-y-0 lg:grid lg:grid-cols-2 xl:grid-cols-3 lg:gap-3 lg:p-6 lg:content-start pb-20">
          {items.map(({ song, lyricHit }) => {
            const isFav = favorites.has(String(song.id));
            const inSetlist = setlists.some((sl) => hasSong(sl, song.id));
            const verCount = song.versions?.length || 1;
            return (
              <div key={String(song.id)} role="button" tabIndex={0} onClick={() => onOpenSong(song.id)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpenSong(song.id); } }}
                className="px-3 py-2 lg:px-3.5 lg:py-3 lg:rounded-2xl lg:border lg:border-[#E6DEC8] lg:bg-white hover:bg-amber-50/60 cursor-pointer flex items-center justify-between gap-2.5 transition">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-bold text-[13px] text-stone-900 truncate leading-snug">{displaySongTitle(song)}</span>
                    <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-mono text-[10px] font-extrabold shrink-0">{formatChordDisplay(song.key || 'C', prefs.notation)}</span>
                    {(song.tags || []).slice(0, 2).map((tg) => <span key={tg} data-tone={tagTone(tg)} className="px-1.5 py-0.5 rounded bg-stone-100 text-stone-600 text-[9px] font-bold shrink-0">#{tg}</span>)}
                    {verCount > 1 && <span className="text-[10px] font-semibold text-stone-400 shrink-0">{verCount} vers.</span>}
                    {query && lyricHit && <span className="px-1.5 py-0.5 rounded bg-violet-50 text-violet-700 border border-violet-200 text-[9px] font-bold shrink-0" title={tx('La búsqueda aparece en la letra')}><i className="fa-solid fa-quote-left mr-0.5" aria-hidden="true"></i>{tx('En la letra')}</span>}
                    {isSongUnreviewed(song) && <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200 text-[9px] font-bold shrink-0" title={tx('Aún nadie la ha votado')}>{tx('Sin revisar')}</span>}
                  </div>
                  <div className="text-[11px] text-stone-500 truncate leading-tight">{song.artist || ''}</div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button type="button" onClick={(e) => { e.stopPropagation(); nav.addToSetlist(song); }}
                    className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs ${inSetlist ? 'text-amber-600 bg-amber-50' : 'text-stone-400 hover:text-amber-700 hover:bg-stone-100'} transition`}
                    title={tx('Añadir a setlist')} aria-label={tx('Añadir a setlist')}>
                    <i className="fa-solid fa-list-ul" aria-hidden="true"></i>
                  </button>
                  <button type="button" onClick={(e) => { e.stopPropagation(); onFav(song.id); }}
                    className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs ${isFav ? 'text-amber-400' : 'text-stone-300 hover:text-amber-400'} transition`}
                    title={tx('Favorita')} aria-label={tx('Favorita')} aria-pressed={isFav}>
                    <i className={`fa-${isFav ? 'solid' : 'regular'} fa-star`} aria-hidden="true"></i>
                  </button>
                </div>
              </div>
            );
          })}
        </main>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-stone-500">
          <i className="fa-solid fa-music text-2xl mb-2 text-stone-400" aria-hidden="true"></i>
          {missing ? (<>
            <p className="text-sm font-extrabold text-stone-800">{tx('Esta aún no la tenemos')} 🎶</p>
            <p className="text-xs text-stone-500 mt-1 max-w-xs">{tx(`Añádela tú y gana ${SONG_POINTS} puntos. Puedes escribirla o hacer una foto a tu hoja.`)}</p>
            {!loggedIn && <p className="text-[11px] text-stone-500 mt-1"><SignInLink label={tx('Inicia sesión')} />{tx(' antes de subirla para sumar los puntos.')}</p>}
            <button type="button" id="empty-add-btn" onClick={() => onAddMissing(q0.charAt(0).toUpperCase() + q0.slice(1))} className="mt-3 max-w-full px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-sm font-extrabold flex items-center gap-1.5">
              <i className="fa-solid fa-plus shrink-0" aria-hidden="true"></i><span className="truncate">{tx('Añadir')} «{q0}»</span>
            </button>
          </>) : (<>
            <p className="text-sm font-medium text-stone-700">{t('emptyTitle')}</p>
            <p className="text-xs text-stone-400 mt-1">{tx('Prueba con otro término o crea una canción nueva.')}</p>
          </>)}
          {q0.length >= 2 && (
            <button type="button" id="empty-request-btn" onClick={() => onOpenRequests(q0)} className={'mt-2 max-w-full px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 ' + (missing ? 'text-rose-700' : 'bg-rose-600 hover:bg-rose-700 text-white')}>
              <i className="fa-solid fa-hand-holding-heart shrink-0" aria-hidden="true"></i><span className="truncate">{missing ? tx('No la tengo, prefiero pedirla') : <>{tx('Pide')} «{q0}»</>}</span>
            </button>
          )}
        </div>
      )}
      <button type="button" onClick={onCreateSong} id="create-song-header-btn"
        className="fixed bottom-5 right-5 sm:right-[max(1.25rem,calc(50%-13rem))] lg:right-[max(1.5rem,calc(50%-34.5rem))] z-30 w-12 h-12 rounded-full bg-amber-500 hover:bg-amber-400 active:scale-95 flex items-center justify-center text-zinc-950 font-extrabold shadow-lg shadow-amber-500/30 border border-amber-300 transition text-base"
        title={tx('Crear canción')} aria-label={tx('Crear canción')}>
        <i className="fa-solid fa-plus" aria-hidden="true"></i>
      </button>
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
    <div id="week-banner" className="mx-3 lg:mx-6 mt-2 flex items-center gap-2 px-3 py-2 rounded-2xl bg-stone-900 text-white">
      <i className="fa-solid fa-chart-column text-amber-400" aria-hidden="true"></i>
      <button type="button" onClick={() => { setHidden(true); window.dispatchEvent(new Event('trasteo:open-week')); }} className="flex-1 text-left text-xs font-bold">{tx('Tu resumen de la semana está listo')} <span className="text-amber-400">{tx('Ver y compartir')} →</span></button>
      <button type="button" onClick={() => { setHidden(true); store.writeScores({ ...store.readScores(), weekSummarySeen: isoWeekTag() }); }} className="text-stone-400 text-xs w-6 h-6" aria-label={tx('Cerrar')}><i className="fa-solid fa-xmark" aria-hidden="true"></i></button>
    </div>
  );
}
