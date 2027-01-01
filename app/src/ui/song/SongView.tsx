// Vista de canción. Los controles van en cuatro grupos (Tono, Practicar, Ver y Canción): en el móvil, en una hoja que
// sale de la barra inferior; en escritorio, en el panel de la derecha. Los mismos botones, pintados una sola vez.
import { SideResizer } from './SideResizer';
import { track } from '../../features/analytics/usage';
import { Metronome } from './Metronome';
import { openView } from '../nav/legacy';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { playChordAudio } from '../../audio/chordSound';
import { songCopyText } from '../../features/song/copyText';
import { shareSong, type SharePayload } from '../../features/song/share';
import { addTag, cleanTagLabel, removeTag } from '../../features/song/tags';
import { SongSuggestions, readSuggestCollapsed, saveSuggestCollapsed } from './SongSuggestions';
import { Stepper } from '../controls';
import { useDesktop } from '../useDesktop';
import { VoiceRangeModal } from './VoiceRangeModal';
import { BandPanel } from './BandPanel';
import { MicFollowPanel } from './MicFollowPanel';
import { FollowPanel } from './FollowPanel';
import { prefetchBand } from '../../audio/band';
import type { SongDraft } from '../contrib/CreateSongModal';
import { ShareModal } from '../share/ShareModal';
import { ReportModal } from './ReportModal';
import type { Song } from '../../data/types';
import { bestVotedVersion, isSongUnreviewed, versionVoteScore } from '../../features/library/filterSongs';
import { bestEasyCapo } from '../../music/easy';
import { formatChordDisplay } from '../../music/notes';
import { chordRowPieces, layoutSong, targetKey } from '../../music/songLayout';
import { displaySongTitle } from '../../music/text';
import { FREE_FAVORITES_LIMIT, useLibrary } from '../../state/library';
import { usePrefs } from '../../state/prefs';
import { clampSongFontSize, clampUiScale } from '../theme';
import type { Instrument } from '../../data/localStore';
import { ChordDiagram } from '../chords/ChordDiagram';
import { ChordModal } from '../chords/ChordModal';
import { setPlayingSong } from '../../features/games/songContext';
import { SongAdminActions } from '../admin/SongAdminActions';
import { SongComments } from './SongComments';

const INSTRUMENTS: { value: Instrument; es: string }[] = [
  { value: 'guitar', es: 'Guitarra' }, { value: 'piano', es: 'Piano' }, { value: 'ukulele', es: 'Ukelele' }, { value: 'bass', es: 'Bajo' },
];

type Pane = 'tono' | 'practicar' | 'ver' | 'cancion';
/** Espacio que ocupan en escritorio la cabecera, la barra inferior y los márgenes de la letra. */
const DESK_CHROME = 200;

export interface GigInfo { name: string; pos: number; total: number; step(delta: number): void; exit(): void; group?: { follow: boolean; toggle(): void } }

const scrollDelay = (mult: number) => Math.max(15, Math.round(45 / mult));

function youtubeSearchUrl(song: Song): string {
  const title = String(song.title || '').replace(new RegExp('\\s+' + String(song.artist || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i'), '');
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${title} ${song.artist || ''} acordes guitarra tutorial`)}`;
}

export function SongView({ song, onBack, initialTranspose = 0, initialVersionId, gig = null, onAddToSetlist, onNewVersion, fullscreen, setFullscreen, onOpenAccount }: {
  song: Song; onOpenAccount?(): void; onBack(): void; initialTranspose?: number; gig?: GigInfo | null; onAddToSetlist(song: Song): void;
  /** Versión que se abre (p. ej. la recién publicada); si no, la más votada. */
  initialVersionId?: string;
  /** «+ Versión»: abre el editor con la versión activa (addNewSongVersion). */
  onNewVersion(draft: SongDraft): void;
  /** Pantalla completa: vive en App para que se mantenga al pasar de canción en el Modo Bolo. */
  fullscreen: boolean; setFullscreen(on: boolean): void;
}) {
  const { prefs, update, tr, toast, store } = usePrefs();
  const { t, tx } = tr;
  const { favorites, toggleFavorite, setSongTags, notes, setNote, voterKey, voteVersion } = useLibrary();
  const [versionId, setVersionId] = useState(() => (initialVersionId && song.versions.some((v) => v.id === initialVersionId) ? initialVersionId : bestVotedVersion(song).id));
  const version = song.versions.find((v) => v.id === versionId) ?? bestVotedVersion(song);
  const verScore = versionVoteScore(version);
  const myVote = Number(version.votes?.[voterKey] || 0);
  const [transpose, setTranspose] = useState(initialTranspose);
  const [easy, setEasy] = useState(() => store.readEasyMode());
  const [bandOpen, setBandOpen] = useState(false);
  const [micOpen, setMicOpen] = useState(false);
  // En Modo Bolo «Seguir letra» sigue abierto al pasar de canción.
  const [followOpen, setFollowOpenRaw] = useState(() => !!gig && sessionStorage.getItem('trasteo_gig_follow') === '1');
  const setFollowOpen = (v: boolean | ((o: boolean) => boolean)) => setFollowOpenRaw((o) => {
    const n = typeof v === 'function' ? v(o) : v; if (gig) sessionStorage.setItem('trasteo_gig_follow', n ? '1' : '0'); return n;
  });
  useEffect(() => { if (bandOpen) track('band'); }, [bandOpen]);
  useEffect(() => { if (followOpen) track('follow'); }, [followOpen]);
  const contentRef = useRef<HTMLElement | null>(null);
  const [capo, setCapo] = useState(() => (store.readEasyMode() ? bestEasyCapo(version.content, initialTranspose) : 0));
  const [chordsOnly, setChordsOnly] = useState(false);
  // Instrumento de esta canción: empieza en el de Ajustes y cambiarlo aquí no cambia el guardado (setInstrument(x, false)).
  const [instrument, setInstrument] = useState<Instrument>(prefs.instrument);
  const [hideStrip, setHideStrip] = useState(false);
  const [modalChord, setModalChord] = useState<string | null>(null);
  const [share, setShare] = useState<SharePayload | null>(null);
  const [reporting, setReporting] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [trainerOpen, setTrainerOpen] = useState(false);
  const [tagInput, setTagInput] = useState('');
  const [voiceOpen, setVoiceOpen] = useState(false);

  useEffect(() => { window.scrollTo?.(0, 0); }, [song.id]);

  // ---------- Auto-scroll (toggleScroll / changeScrollSpeed) ----------
  const [scrolling, setScrolling] = useState(false);
  const speed = prefs.scrollSpeedMultiplier;
  useEffect(() => {
    if (!scrolling) return;
    const id = setInterval(() => window.scrollBy(0, 1), scrollDelay(speed));
    return () => clearInterval(id);
  }, [scrolling, speed]);
  const changeScrollSpeed = (d: number) => update({ scrollSpeedMultiplier: Math.max(0.25, Math.min(3, +(speed + d).toFixed(2))) });

  // ---------- Pantalla completa (toggleFullscreenMode): la app oculta cabecera y controles ----------
  useEffect(() => {
    document.body.classList.toggle('fullscreen-active', fullscreen);
    return () => document.body.classList.remove('fullscreen-active');
  }, [fullscreen]);

  // ---------- Pantalla siempre encendida mientras se ve una canción (enableSongWakeLock) ----------
  useEffect(() => {
    let sentinel: { release(): Promise<void> } | null = null;
    let alive = true;
    const nav = navigator as Navigator & { wakeLock?: { request(t: 'screen'): Promise<{ release(): Promise<void> }> } };
    nav.wakeLock?.request('screen').then((s) => { if (alive) sentinel = s; else void s.release(); }, () => {});
    return () => { alive = false; void sentinel?.release().catch(() => {}); };
  }, []);

  // ---------- Manos libres: teclado o pedal ----------
  const keyState = useRef({ scrolling, speed, gig, fullscreen });
  keyState.current = { scrolling, speed, gig, fullscreen };
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      const st = keyState.current;
      if (ev.key === 'Escape' && st.fullscreen && !document.querySelector('[role=dialog]')) { setFullscreen(false); return; }
      if (!prefs.handsFreeEnabled) return;
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (document.querySelector('[role=dialog]')) return;
      const tgt = ev.target as HTMLElement | null;
      const tag = tgt?.tagName || '';
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag) || tgt?.isContentEditable) return;
      const k = ev.key;
      let handled = false;
      if (k === 'ArrowRight' || k === 'PageDown' || k === 'MediaTrackNext') {
        if (st.gig) { if (!ev.repeat) { st.gig.step(1); window.scrollTo(0, 0); } handled = true; }
      } else if (k === 'ArrowLeft' || k === 'PageUp' || k === 'MediaTrackPrevious') {
        if (st.gig) { if (!ev.repeat) { st.gig.step(-1); window.scrollTo(0, 0); } handled = true; }
      } else if (k === ' ' || k === 'Spacebar' || k === 'MediaPlayPause') {
        if (k === 'MediaPlayPause' || !/^(BUTTON|A)$/.test(tag)) {
          if (!ev.repeat) { const on = !st.scrolling; setScrolling(on); toast(tx(on ? 'Auto-scroll activado' : 'Auto-scroll en pausa')); }
          handled = true;
        }
      } else if ((k === 'ArrowUp' || k === 'ArrowDown') && st.scrolling) {
        if (!ev.repeat) {
          const next = Math.max(0.25, Math.min(3, +(st.speed + (k === 'ArrowUp' ? 0.25 : -0.25)).toFixed(2)));
          update({ scrollSpeedMultiplier: next });
          toast(tx(`Velocidad ${next.toFixed(2)}x`));
        }
        handled = true;
      }
      if (handled) ev.preventDefault();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [prefs.handsFreeEnabled, toast, tx, update]);

  const desktop = useDesktop();
  // Móvil: hoja de controles. Escritorio: pestaña del panel (Tono y Practicar van juntos en «Tocar»).
  const [sheet, setSheet] = useState(false);
  const [pane, setPane] = useState<Pane>('tono');
  const openSheet = (p: Pane) => { setPane(p); setSheet(true); };
  useEffect(() => {
    if (!sheet) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('[role=dialog][aria-modal=true]')) setSheet(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [sheet]);
  const [howShut, setHowShutRaw] = useState(readSuggestCollapsed);
  const setHowShut = (v: boolean) => { setHowShutRaw(v); saveSuggestCollapsed(v); };
  const panelsRef = useRef<HTMLDivElement | null>(null);
  const lyricsRef = useRef<HTMLDivElement | null>(null);

  const shift = transpose - capo;
  // El Mástil («Canción») toca esta canción con la versión y el tono que hay en pantalla.
  useEffect(() => { setPlayingSong({ songId: String(song.id), versionId: version.id, shift }); }, [song.id, version.id, shift]);
  useEffect(() => () => setPlayingSong(null), []);
  const tk = targetKey(version.key || song.key || 'C', shift);
  const show = (ch: string) => formatChordDisplay(ch, prefs.notation);
  const layout = useMemo(() => layoutSong(version.content || '', { shift, flats: tk.flats, easy }), [version.content, shift, tk.flats, easy]);

  // ---------- Entrenador (toggleTrainerMode / stepTrainer / toggleAutoTrainer): recorre los acordes de la canción ----------
  const trainerChords = layout.uniqueChords.length ? layout.uniqueChords : ['C', 'G', 'Am', 'F'];
  const [trainerIdx, setTrainerIdx] = useState(-1);
  const [trainerAuto, setTrainerAuto] = useState(false);
  const trainerRef = useRef(trainerChords);
  const instrumentRef = useRef(instrument);
  instrumentRef.current = instrument;
  trainerRef.current = trainerChords;
  const stepTrainer = () => setTrainerIdx((i) => {
    const list = trainerRef.current;
    const next = (i + 1) % list.length;
    playChordAudio(list[next]!, instrumentRef.current);
    return next;
  });
  const stepRef = useRef(stepTrainer);
  stepRef.current = stepTrainer;
  useEffect(() => {
    if (!trainerAuto) return;
    const id = setInterval(() => stepRef.current(), 4000);
    return () => clearInterval(id);
  }, [trainerAuto]);

  const copySong = async () => {
    try { await navigator.clipboard.writeText(songCopyText(song.title, song.artist, version.content, transpose, prefs.notation)); } catch { /* como la actual */ }
    toast(t('copiedOk'));
  };
  const addSongTag = () => {
    const next = addTag(song.tags, tagInput);
    if (!cleanTagLabel(tagInput)) { toast(tx('Escribe una etiqueta')); return; }
    if (next !== song.tags) setSongTags(song.id, next);
    setTagInput('');
  };
  const scale = clampUiScale(prefs.uiScale);
  const fsL = Math.round(prefs.fontSizePx * scale);
  const fsC = Math.round(Math.max(12, prefs.fontSizePx - 1) * scale);
  const isFav = favorites.has(String(song.id));

  const changeCapo = (delta: number) => {
    const next = Math.max(0, Math.min(9, capo + delta));
    setCapo(next);
    if (next === capo && delta > 0) toast(tx('La cejilla llega hasta el traste 9'));
    else if (next > 0) toast(tx(`Cejilla en el traste ${next}: los acordes que ves son las formas que tocas`));
    else toast(tx('Sin cejilla: los acordes suenan tal cual'));
  };
  const toggleEasy = () => {
    const on = !easy;
    setEasy(on);
    store.writeEasyMode(on);
    if (on) {
      const c = bestEasyCapo(version.content, transpose);
      setCapo(c);
      toast(c ? tx(`Versión fácil: pon la cejilla en el traste ${c}`) : tx('Versión fácil: acordes abiertos sin cejilla'));
    } else {
      setCapo(0);
      toast(tx('Acordes originales'));
    }
  };
  // Pellizcar la letra (dos dedos) o Ctrl + rueda / pellizco del panel táctil la amplía o la reduce.
  const fontRef = useRef(prefs.fontSizePx); fontRef.current = prefs.fontSizePx;
  const updateRef = useRef(update); updateRef.current = update;
  const toastRef = useRef(toast); toastRef.current = toast;
  useEffect(() => {
    const el = contentRef.current; if (!el) return;
    let d0 = 0, f0 = 0, moved = false;
    const dist = (e: TouchEvent) => Math.hypot(e.touches[0]!.clientX - e.touches[1]!.clientX, e.touches[0]!.clientY - e.touches[1]!.clientY);
    const set = (v: number) => { const n = clampSongFontSize(Math.round(v)); if (n !== fontRef.current) { fontRef.current = n; updateRef.current({ fontSizePx: n }); moved = true; } };
    const start = (e: TouchEvent) => { if (e.touches.length === 2) { d0 = dist(e); f0 = fontRef.current; moved = false; } };
    const move = (e: TouchEvent) => { if (e.touches.length !== 2 || !d0) return; e.preventDefault(); set(f0 * (dist(e) / d0)); };
    const end = (e: TouchEvent) => { if (d0 && e.touches.length < 2) { if (moved) toastRef.current(tx(`Tamaño de letra: ${fontRef.current}px`)); d0 = 0; } };
    const wheel = (e: WheelEvent) => { if (!e.ctrlKey) return; e.preventDefault(); set(fontRef.current + (e.deltaY < 0 ? 1 : -1)); };
    const gesture = (e: Event) => e.preventDefault(); // Safari (iPhone/iPad): que el pellizco no amplíe toda la página
    el.addEventListener('touchstart', start, { passive: true });
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('gesturestart', gesture); el.addEventListener('gesturechange', gesture);
    return () => {
      el.removeEventListener('touchstart', start); el.removeEventListener('touchmove', move);
      el.removeEventListener('touchend', end); el.removeEventListener('touchcancel', end);
      el.removeEventListener('wheel', wheel); el.removeEventListener('gesturestart', gesture); el.removeEventListener('gesturechange', gesture);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const changeFontSize = (delta: number) => {
    const fontSizePx = clampSongFontSize(prefs.fontSizePx + delta);
    update({ fontSizePx });
    toast(tx(`Tamaño de letra: ${fontSizePx}px`));
  };
  const onFav = () => { if (!toggleFavorite(song.id)) toast(tx(`Límite de ${FREE_FAVORITES_LIMIT} favoritos alcanzado en la versión gratis. Activa PRO para ilimitados.`)); };

  // Escritorio: dos columnas solo si así la canción entera cabe en la pantalla. Si no cabe, una columna, para que el
  // autoscroll, la Banda y «Seguir letra» bajen siempre en línea recta.
  useLayoutEffect(() => {
    const fit = () => {
      const el = lyricsRef.current; if (!el) return;
      el.style.columnCount = '';
      const room = window.innerHeight - DESK_CHROME;
      if (!desktop || el.clientWidth < 620 || el.offsetHeight <= room) return;
      el.style.columnCount = '2';
      if (el.offsetHeight > room || el.scrollWidth > el.clientWidth + 1) el.style.columnCount = '';
    };
    fit();
    window.addEventListener('resize', fit);
    void document.fonts?.ready.then(fit);
    return () => window.removeEventListener('resize', fit);
  }, [desktop, layout, fsL, fsC, chordsOnly, prefs.notation, fullscreen]);

  const verAuthor = version.submittedBy || song.submittedBy || '';
  const chordToken = (ch: string, shown: string, key: string | number) => (
    <span key={key} className="chord-token" data-ch={ch} role="button" tabIndex={0} onClick={() => setModalChord(ch)}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setModalChord(ch); } }}>{shown}</span>
  );
  // Banda, Seguir letra y Micro: solo uno abierto a la vez. En el móvil se lleva la vista hasta su panel.
  const showPanel = (which: 'band' | 'follow' | 'mic') => {
    const on = which === 'band' ? !bandOpen : which === 'follow' ? !followOpen : !micOpen;
    if (which === 'band') prefetchBand();
    setBandOpen(which === 'band' && on); setFollowOpen(which === 'follow' && on); setMicOpen(which === 'mic' && on);
    setSheet(false);
    if (on && desktop) panelsRef.current?.parentElement?.scrollTo?.({ top: 0 });
    if (on && !desktop) setTimeout(() => window.scrollTo({ top: Math.max(0, (panelsRef.current?.getBoundingClientRect().top ?? 0) + window.scrollY - 64), behavior: 'smooth' }), 60);
  };
  const toggleLeftHanded = () => { const on = !prefs.leftHanded; update({ leftHanded: on }); toast(t(on ? 'leftHandOn' : 'leftHandOff')); };

  const ib = (icon: string, label: string, run: () => void, cls = '', pressed?: boolean) => (
    <button type="button" onClick={run} title={tx(label)} aria-label={tx(label)} aria-pressed={pressed} className={`lt-ib ${cls}`}><i className={icon} aria-hidden="true"></i></button>
  );
  const bt = (icon: string, label: string, run: () => void, o: { id?: string; cls?: string; on?: boolean; open?: boolean; tip?: string } = {}) => (
    <button type="button" id={o.id} onClick={run} title={o.tip ? tx(o.tip) : undefined} aria-pressed={o.on} aria-expanded={o.open} className={`lt-bt ${o.cls ?? ''}`}><i className={icon} aria-hidden="true"></i><span>{tx(label)}</span></button>
  );
  const tutorial = <a href={youtubeSearchUrl(song)} target="_blank" rel="noopener noreferrer" className="lt-bt" title={tx('Tutorial en YouTube')}><i className="fa-brands fa-youtube" aria-hidden="true"></i><span>{tx('Tutorial')}</span></a>;
  const speedText = `${speed.toFixed(2).replace(/0$/, '')}x`;
  const toneText = capo ? `${tx('Suena en')} ${show(targetKey(version.key || song.key || 'C', transpose).key)} · ${tx('Cejilla')} ${capo} (${tx('formas de')} ${show(tk.key)})` : `${tx('Tono')} ${show(tk.key)}`;
  const panels = (
    <div ref={panelsRef} className="lt-panels">
      {followOpen && <FollowPanel songId={song.id} contentRef={contentRef} onClose={() => setFollowOpen(false)} />}
      {micOpen && <MicFollowPanel contentRef={contentRef} capo={capo} onClose={() => setMicOpen(false)} />}
      {bandOpen && <BandPanel songId={song.id} capo={capo} contentRef={contentRef} onClose={() => setBandOpen(false)} />}
    </div>
  );
  const strip = (
    <section id="chord-strip" data-collapsed={hideStrip ? '1' : undefined}>
      <div className="lt-cnt"><span>{tx('Acordes')} <small>· {tx('Toca para oír')}</small></span><span className="lt-sp"></span>
        <button type="button" onClick={() => setHideStrip((v) => !v)} aria-expanded={!hideStrip} className="lt-bt tx" title={tx('Mostrar u ocultar diagramas')}><i className={`fa-solid ${hideStrip ? 'fa-eye' : 'fa-eye-slash'}`} aria-hidden="true"></i>{hideStrip ? tx('Mostrar') : tx('Ocultar')}</button>
      </div>
      {!hideStrip && (
        <div className="lt-chs no-scrollbar">
          {layout.uniqueChords.map((ch) => (
            <button key={ch} type="button" onClick={() => setModalChord(ch)} aria-label={show(ch)} className="lt-card">
              <b>{show(ch)}</b><ChordDiagram chord={ch} inst={instrument} compact leftHanded={prefs.leftHanded} accentKey={prefs.accentTheme} />
            </button>
          ))}
        </div>
      )}
    </section>
  );
  const suggestions = <SongSuggestions tags={song.tags} chords={layout.chordSequence} collapsed={howShut} onCollapse={setHowShut} />;
  const trainerPanel = trainerOpen && (
    <div className="lt-card flex items-center gap-2 py-1.5 pr-1.5 pl-3.5">
      <b className="lt-g lt-em" aria-live="polite">{trainerIdx >= 0 && trainerChords[trainerIdx % trainerChords.length] ? show(trainerChords[trainerIdx % trainerChords.length]!) : tx('Entrenador listo')}</b>
      <button type="button" onClick={stepTrainer} className="lt-bt">{tx('Siguiente')}</button>
      <button type="button" onClick={() => setTrainerAuto((v) => !v)} aria-pressed={trainerAuto} className="lt-bt">{tx('Auto 4s')}</button>
    </div>
  );
  const groupTono = (
    <section className="lt-grp">
      <h3>{tx('Tono y cejilla')}</h3>
      <div className="lt-two">
        <Stepper label={tx('Tono')} value={show(tk.key)} less="−½" more="+½" lessLabel={tx('Bajar medio tono')} moreLabel={tx('Subir medio tono')} onLess={() => setTranspose((n) => n - 1)} onMore={() => setTranspose((n) => n + 1)} />
        <Stepper label={tx('Cejilla')} value={capo} lessLabel={tx('Bajar cejilla')} moreLabel={tx('Subir cejilla')} onLess={() => changeCapo(-1)} onMore={() => changeCapo(1)} />
        {bt('fa-solid fa-seedling', 'Fácil', toggleEasy, { on: easy, tip: 'Versión fácil: acordes sencillos y cejilla sugerida' })}
        {bt('fa-solid fa-microphone-lines', 'Mi tono', () => setVoiceOpen(true), { tip: 'Busca el tono que mejor le va a tu voz' })}
      </div>
      {capo > 0 && <p className="lt-small">{toneText}</p>}
    </section>
  );
  const groupPrac = (
    <section className="lt-grp">
      <h3>{tx('Practicar')}</h3>
      <div className="lt-two">
        {!desktop && bt('fa-solid fa-drum', 'Banda', () => showPanel('band'), { cls: 'go', tip: 'Tocar con la Banda: batería, bajo, guitarras, teclados y más' })}
        {bt('fa-solid fa-closed-captioning', 'Seguir letra', () => showPanel('follow'), { id: 'song-follow-btn', on: followOpen, tip: 'La letra avanza sola, acorde a acorde, al tempo que elijas' })}
        {bt('fa-solid fa-microphone', 'Micro', () => showPanel('mic'), { id: 'song-mic-btn', on: micOpen, tip: 'El micro te escucha y la letra avanza cuando tocas bien cada acorde' })}
        {bt('fa-solid fa-stopwatch', 'Entrenador', () => { setTrainerOpen((v) => !v); if (trainerOpen) setTrainerAuto(false); }, { open: trainerOpen })}
        {desktop && bt('fa-solid fa-book-open', 'Diccionario', () => openView('diccionario'), { id: 'song-chords-dict-btn', tip: 'Diccionario de acordes' })}
      </div>
      {trainerPanel}
      {!desktop && <Metronome tx={tx} />}
    </section>
  );
  const groupVer = (
    <section className="lt-grp">
      <div id="instrument-tabs" className="lt-seg" role="group" aria-label={t('defaultInstrument')}>
        {INSTRUMENTS.map((i) => <button key={i.value} type="button" onClick={() => setInstrument(i.value)} aria-pressed={instrument === i.value}>{t(i.value) !== i.value ? t(i.value) : tx(i.es)}</button>)}
      </div>
      <div className="lt-two">
        <Stepper label={tx('Letra')} value={prefs.fontSizePx} less="A−" more="A+" lessLabel={tx('Reducir letra')} moreLabel={tx('Aumentar letra')} onLess={() => changeFontSize(-1)} onMore={() => changeFontSize(1)} />
        <div className="lt-stp"><span className="lb">{t('notationLabel')}</span>
          <div className="lt-seg" role="group" aria-label={tx('Cambiar notación')}>
            <button type="button" aria-pressed={prefs.notation === 'english'} onClick={() => update({ notation: 'english' })}>C D E</button>
            <button type="button" aria-pressed={prefs.notation !== 'english'} onClick={() => update({ notation: 'latin' })}>Do Re</button>
          </div>
        </div>
        {bt('fa-solid fa-align-left', 'Solo acordes', () => setChordsOnly((v) => !v), { on: chordsOnly })}
        <button type="button" onClick={toggleLeftHanded} aria-pressed={prefs.leftHanded} className="lt-bt"><i className="fa-solid fa-hand" aria-hidden="true"></i><span>{t('leftHandTitle')}</span></button>
      </div>
      {!desktop && bt('fa-solid fa-book-open', 'Diccionario de acordes', () => openView('diccionario'), { id: 'song-chords-dict-btn', cls: 'w-full', tip: 'Diccionario de acordes' })}
    </section>
  );
  const groupSong = (
    <section className="lt-grp">
      <div className="flex items-center gap-1">
        <select value={version.id} onChange={(e) => setVersionId(e.target.value)} aria-label={tx('Versiones')} className="lt-sel flex-1 min-w-0">
          {song.versions.map((v, idx) => {
            const sc = versionVoteScore(v);
            return <option key={v.id} value={v.id}>{`${v.label || `${t('versionWord')} ${idx + 1}`} (${sc >= 0 ? '+' + sc : sc})`}</option>;
          })}
        </select>
        {ib(`fa-${myVote === 1 ? 'solid' : 'regular'} fa-thumbs-up`, 'Pulgar arriba', () => voteVersion(song.id, version.id, 1), myVote === 1 ? 'act' : 'q', myVote === 1)}
        <span data-testid="version-score" className="lt-small tabular-nums font-bold">{verScore > 0 ? '+' + verScore : verScore}</span>
        {ib(`fa-${myVote === -1 ? 'solid' : 'regular'} fa-thumbs-down`, 'Pulgar abajo', () => voteVersion(song.id, version.id, -1), myVote === -1 ? 'act' : 'q', myVote === -1)}
        <button type="button" onClick={() => onNewVersion({ title: song.title || '', artist: song.artist || '', key: version.key || song.key || 'Am', tags: song.tags.join(', '), content: version.content || '', versionLabel: '' })} className="lt-bt shrink-0" title={tx('Nueva versión')}><i className="fa-solid fa-plus" aria-hidden="true"></i>{t('versionWord')}</button>
      </div>
      <div className="lt-tags">
        {song.tags.map((tg) => (
          <span key={tg} className="tg" style={{ paddingInlineEnd: 0 }}>#{tg}<button type="button" onClick={() => setSongTags(song.id, removeTag(song.tags, tg))} className="lt-ib q" aria-label={tx(`Quitar etiqueta ${tg}`)}><i className="fa-solid fa-xmark text-xs" aria-hidden="true"></i></button></span>
        ))}
        <form className="lt-addtag" onSubmit={(e) => { e.preventDefault(); addSongTag(); }}>
          <input type="text" value={tagInput} onChange={(e) => setTagInput(e.target.value)} placeholder={tx('+ Tag...')} aria-label={tx('Nueva etiqueta')} className="lt-sel" />
          <button type="submit" className="lt-ib act" aria-label={tx('Añadir etiqueta')}><i className="fa-solid fa-plus" aria-hidden="true"></i></button>
        </form>
      </div>
      <div className="lt-thr">
        {!desktop && bt('fa-solid fa-list-ul', 'Setlist', () => { setSheet(false); onAddToSetlist(song); }, { tip: 'Añadir a setlist' })}
        {!desktop && bt('fa-solid fa-share-nodes', 'Compartir', () => setShare(shareSong(song, version)))}
        {bt('fa-solid fa-note-sticky', 'Notas', () => setNotesOpen((v) => !v), { open: notesOpen })}
        {bt('fa-solid fa-copy', 'Copiar', () => void copySong())}
        {bt('fa-solid fa-print', 'Imprimir', () => { setSheet(false); setTimeout(() => window.print(), 50); })}
        {!desktop && tutorial}
      </div>
      {notesOpen && (
        <div>
          <label htmlFor="song-notes-input" className="lt-small block mb-1">{tx('Notas personales')}</label>
          <textarea id="song-notes-input" rows={3} value={notes[String(song.id)] ?? ''} onChange={(e) => setNote(song.id, e.target.value)} placeholder={tx('Ej. Rasgueo ab-ab-ar-ar-ab...')} className="lt-sel w-full p-2.5"></textarea>
        </div>
      )}
      {!song.isDemo && bt('fa-regular fa-flag', 'Denunciar', () => { setSheet(false); setReporting(true); }, { cls: 'tx' })}
    </section>
  );
  const tabBtn = (k: Pane, label: string) => <button key={k} type="button" role="tab" aria-selected={desktop && k === 'tono' ? pane === 'tono' || pane === 'practicar' : pane === k} onClick={() => setPane(k)}>{tx(label)}</button>;
  const onPlay = desktop && (pane === 'tono' || pane === 'practicar');
  // Los grupos que no se ven siguen montados (el metrónomo no se corta) y los diagramas salen siempre al imprimir.
  const slot = (key: string, on: boolean, body: ReactNode, print = false) => <div key={key} className={on ? undefined : print ? 'lt-off lt-onprint' : 'lt-off'}>{body}</div>;
  const scrollCtl = (big: boolean) => (
    <div id="header-scroll-group" className="lt-asx" role="group" aria-label={tx('Velocidad del auto-scroll')}>
      {big && <button type="button" onClick={() => setScrolling((v) => !v)} aria-pressed={scrolling} className="lt-bt pr"><i className={`fa-solid ${scrolling ? 'fa-pause' : 'fa-play'}`} aria-hidden="true"></i>Autoscroll</button>}
      <div>
        <button type="button" onClick={() => changeScrollSpeed(-0.25)} disabled={speed <= 0.25} title={tx('Reducir velocidad scroll')} aria-label={tx('Reducir velocidad scroll')}>−</button>
        {big ? <output>{speedText}</output> : <button type="button" onClick={() => setScrolling((v) => !v)} aria-pressed={scrolling} className="pl" title="Auto-Scroll" aria-label={tx('Desplazamiento automático')}><i className={`fa-solid ${scrolling ? 'fa-pause' : 'fa-play'}`} aria-hidden="true"></i></button>}
        <button type="button" onClick={() => changeScrollSpeed(0.25)} disabled={speed >= 3} title={tx('Aumentar velocidad scroll')} aria-label={tx('Aumentar velocidad scroll')}>+</button>
      </div>
      {!big && <small>Autoscroll {speedText}</small>}
    </div>
  );
  const dockBtn = (icon: string, label: string, run: () => void, on?: boolean) => <button type="button" onClick={run} aria-pressed={on} className="dk"><i className={`fa-solid ${icon}`} aria-hidden="true"></i><span>{tx(label)}</span></button>;

  return (
    <div id="view-song" className="flex-1 flex flex-col">
      <header className="lt-sh">
        {ib('fa-solid fa-arrow-left rtl:rotate-180', 'Volver', onBack)}
        <div className="lt-g lt-cut">
          <h2>{displaySongTitle(song)}</h2>
          <small className="block">{(song.artist || '') + (song.submittedBy ? ` · ${t('sentBy')} ${song.submittedBy}` : '')}</small>
        </div>
        {desktop ? (<>
          {bt(`fa-${isFav ? 'solid' : 'regular'} fa-star`, 'Favorita', onFav, { on: isFav })}
          {bt('fa-solid fa-list-ul', 'Setlist', () => onAddToSetlist(song), { tip: 'Añadir a setlist' })}
          {bt('fa-solid fa-share-nodes', 'Compartir', () => setShare(shareSong(song, version)))}
          {tutorial}
          {bt('fa-solid fa-expand', 'Modo escenario', () => setFullscreen(true), { cls: 'pr', tip: 'Pantalla completa' })}
        </>) : (<>
          {ib(`fa-${isFav ? 'solid' : 'regular'} fa-star`, 'Favorita', onFav, isFav ? 'act' : '', isFav)}
          {ib('fa-solid fa-expand', 'Pantalla completa', () => setFullscreen(true))}
          {ib('fa-solid fa-ellipsis-vertical', 'Más opciones', () => openSheet('cancion'))}
        </>)}
      </header>

      {gig && (
        <div className="lt-gig">
          <button type="button" onClick={() => gig.step(-1)} disabled={gig.pos <= 0} className="px-2 py-0.5 rounded-lg bg-zinc-950 text-amber-300 disabled:opacity-40 text-[11px] font-extrabold flex items-center gap-1 transition">
            <i className="fa-solid fa-chevron-left" aria-hidden="true"></i><span>{tx('Ant.')}</span>
          </button>
          <div className="text-center min-w-0 flex-1">
            <div className="text-[10px] font-extrabold uppercase tracking-wider truncate">{`${tx('Modo Bolo')} · ${gig.name}`}</div>
            <div className="font-mono text-[11px] font-extrabold">{gig.pos + 1} / {gig.total}
              {gig.group && <button type="button" id="gig-follow-btn" onClick={gig.group.toggle} className="ml-1.5 px-1.5 rounded bg-zinc-950/80 text-amber-300 text-[9px] font-extrabold align-middle" title={tx(gig.group.follow ? 'Sigues al grupo: cambiarás de canción con ellos' : 'Vas por libre en este bolo')}>
                <i className={`fa-solid ${gig.group.follow ? 'fa-link' : 'fa-link-slash'} mr-0.5`} aria-hidden="true"></i>{tx(gig.group.follow ? 'Sigo al grupo' : 'Por libre')}</button>}
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button type="button" id="gig-lyrics-btn" onClick={() => { setBandOpen(false); setFollowOpen((o) => !o); }} aria-pressed={followOpen} title={tx('La letra avanza sola, acorde a acorde, al tempo que elijas')}
              className={'px-2 py-0.5 rounded-lg text-[11px] font-extrabold flex items-center gap-1 transition ' + (followOpen ? 'bg-violet-600 text-white' : 'bg-zinc-950 text-amber-300')}>
              <i className="fa-solid fa-closed-captioning" aria-hidden="true"></i><span className="hidden sm:inline">{tx('Seguir letra')}</span>
            </button>
            <button type="button" onClick={() => gig.step(1)} disabled={gig.pos >= gig.total - 1} className="px-2 py-0.5 rounded-lg bg-zinc-950 text-amber-300 disabled:opacity-40 text-[11px] font-extrabold flex items-center gap-1 transition">
              <span>{tx('Sig.')}</span><i className="fa-solid fa-chevron-right" aria-hidden="true"></i>
            </button>
            <button type="button" onClick={gig.exit} className="px-2 py-0.5 rounded-lg bg-amber-200 hover:bg-amber-100 text-zinc-950 text-[10px] font-extrabold transition" title={tx('Salir de Modo Bolo')}>{tx('Salir')}</button>
          </div>
        </div>
      )}

      <div className="lt-sv">
        <div className="lt-sv-side">
          {desktop && <SideResizer tx={tx} />}
          {desktop ? (<>
            {panels}
            <div className="lt-seg" role="tablist" aria-label={tx('Controles')}>{tabBtn('tono', 'Tocar')}{tabBtn('ver', 'Ver')}{tabBtn('cancion', 'Esta canción')}</div>
            {slot('tocar', onPlay, <>{strip}{groupTono}{groupPrac}{suggestions}</>, true)}
            {slot('ver', pane === 'ver', groupVer)}
            {slot('cancion', pane === 'cancion', groupSong)}
          </>) : (<>
            <div className="lt-qk no-scrollbar">
              <button type="button" onClick={() => openSheet('tono')}>{tx('Tono')} <b>{show(tk.key)}</b></button>
              <button type="button" onClick={() => openSheet('tono')}>{tx('Cejilla')} <b>{capo}</b></button>
              <button type="button" onClick={toggleEasy} aria-pressed={easy}><i className="fa-solid fa-seedling" aria-hidden="true"></i>{tx('Fácil')}</button>
              <button type="button" onClick={() => setHowShut(!howShut)} aria-expanded={!howShut}><i className="fa-solid fa-lightbulb" aria-hidden="true"></i>{tx('Cómo tocarla')}</button>
            </div>
            {capo > 0 && <p className="lt-small pt-1">{toneText}</p>}
            {panels}
            {suggestions}
            {strip}
          </>)}
        </div>

        <main id="song-content" ref={contentRef} className="lt-sv-main">
          <div ref={lyricsRef} dir={/[\u0590-\u08ff]/.test(version.content || '') ? 'rtl' : 'ltr'} className="lt-lyr">
          {layout.lines.map((line) => {
            if (line.kind === 'section') return <div key={line.index} className="lt-part">{line.name}</div>;
            if (line.kind === 'text') return chordsOnly ? null : <div key={line.index} className="lyric-line" style={{ fontSize: fsL }}>{line.text || ' '}</div>;
            if (!chordsOnly && line.lyric.trim()) {
              return (
                <div key={line.index} className="song-seg-line mb-2">
                  {line.segments.map((s, i) => (
                    <span key={i} className={s.lyric && !/\s$/.test(s.lyric) && /^\S/.test(line.segments[i + 1]?.lyric ?? '') ? 'seg seg-mid' : 'seg'}>
                      <span className="chord-line seg-ch" style={{ fontSize: fsC }}>{s.chord ? chordToken(s.chord, show(s.chord), 0) : ' '}</span>
                      <span className="lyric-line seg-ly" style={{ fontSize: fsL }}>{s.lyric || ' '}</span>
                    </span>
                  ))}
                </div>
              );
            }
            return (
              <div key={line.index} className="mb-2">
                <div className="chord-line" style={{ fontSize: fsC }}>
                  {chordRowPieces(line.segments, show).map((p, i) => <span key={i}>{p.pad}{chordToken(p.chord, p.shown, 0)}</span>)}
                </div>
                {!chordsOnly && <div className="lyric-line" style={{ fontSize: fsL }}>{line.lyric}</div>}
              </div>
            );
          })}
          </div>
          <div className="lt-foot">
            <span className="lt-small lt-g">
              {verAuthor ? `${version.label || tx('Versión')} · ${t('sentBy')} ${verAuthor}` : (version.label || '')}
              {isSongUnreviewed(song) && <> · <span className="lt-em">{tx('sin revisar')}</span></>}
            </span>
            {!song.isDemo && <SongAdminActions song={song} onRemoved={onBack} />}
            {!song.isDemo && bt('fa-regular fa-flag', 'Denunciar', () => setReporting(true), { cls: 'tx' })}
          </div>
          {!song.isDemo && !!verAuthor && verAuthor !== 'Trasteo' && (
            <p id="song-transcriber-note" className="lt-small">{tx('Esta transcripción la ha hecho un usuario de Trasteo y refleja su manera personal de entender y tocar la canción. Se comparte solo para uso personal y de aprendizaje: no está permitido copiarla, redistribuirla ni usarla con fines comerciales.')}</p>
          )}
          {!song.isDemo && !gig && <div className="print:hidden lt-panels"><SongComments songId={String(song.id)} onOpenAccount={onOpenAccount} /></div>}
        </main>
      </div>

      {!desktop && (
        <div className={`lt-sheet lt-noprint${sheet ? '' : ' lt-off'}`} onClick={(e) => { if (e.target === e.currentTarget) setSheet(false); }}>
          <div role={sheet ? 'dialog' : undefined} aria-labelledby="song-sheet-title">
            <div className="hd"><h2 id="song-sheet-title">{tx('Controles')}</h2>{ib('fa-solid fa-xmark', 'Cerrar', () => setSheet(false))}</div>
            <div className="lt-seg" role="tablist" aria-label={tx('Controles')}>{tabBtn('tono', 'Tono')}{tabBtn('practicar', 'Practicar')}{tabBtn('ver', 'Ver')}{tabBtn('cancion', 'Canción')}</div>
            {slot('tono', pane === 'tono', groupTono)}
            {slot('practicar', pane === 'practicar', groupPrac)}
            {slot('ver', pane === 'ver', groupVer)}
            {slot('cancion', pane === 'cancion', groupSong)}
          </div>
        </div>
      )}
      <nav className="lt-dock lt-noprint" aria-label={tx('Controles')}>
        {desktop ? (<>
          {scrollCtl(true)}<span className="lt-sp"></span><Metronome tx={tx} />
          <button type="button" id="song-band-btn" onClick={() => showPanel('band')} aria-expanded={bandOpen} className="lt-bt go" title={tx('Tocar con la Banda: batería, bajo, guitarras, teclados y más')}><i className="fa-solid fa-drum" aria-hidden="true"></i>{tx('Banda')}</button>
        </>) : (<>
          {dockBtn('fa-sliders', 'Controles', () => (sheet ? setSheet(false) : openSheet(pane)), sheet)}
          {dockBtn('fa-drum', 'Banda', () => showPanel('band'), bandOpen)}
          {scrollCtl(false)}
          {dockBtn('fa-closed-captioning', 'Letra', () => showPanel('follow'), followOpen)}
          {dockBtn('fa-microphone', 'Micro', () => showPanel('mic'), micOpen)}
        </>)}
      </nav>
      {fullscreen && createPortal(
        <div id="fullscreen-floating-bar" className="fixed left-1/2 -translate-x-1/2 z-[70] bg-black/90 text-white border border-zinc-700 rounded-2xl px-2.5 py-2 shadow-xl flex flex-col items-center gap-1.5 max-w-[calc(100vw-16px)]" style={{ bottom: 'calc(12px + env(safe-area-inset-bottom))' }}>
          <div className="flex items-center gap-1.5" role="group" aria-label={tx('Velocidad del auto-scroll')}>
            <span className="text-[12px] font-bold text-zinc-300 mr-0.5"><i className="fa-solid fa-gauge-high mr-1" aria-hidden="true"></i>{tx('Velocidad')}</span>
            <button type="button" onClick={() => changeScrollSpeed(-0.25)} disabled={speed <= 0.25} className="w-11 h-11 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 font-bold text-sm" aria-label={tx('Más lento')}>−</button>
            <span id="fs-scroll-speed" className="min-w-[3.2rem] text-center font-mono text-xs font-extrabold text-amber-300" aria-live="polite">{speed.toFixed(2).replace(/0$/, '')}x</span>
            <button type="button" onClick={() => changeScrollSpeed(0.25)} disabled={speed >= 3} className="w-11 h-11 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 font-bold text-sm" aria-label={tx('Más rápido')}>+</button>
          </div>
          <div className="flex items-center gap-1">
          <button type="button" onClick={() => changeFontSize(-1)} className="w-11 h-11 rounded-xl bg-zinc-800 hover:bg-zinc-700 font-bold text-xs" aria-label={tx('Reducir letra')}>A-</button>
          <button type="button" onClick={() => changeFontSize(1)} className="w-11 h-11 rounded-xl bg-zinc-800 hover:bg-zinc-700 font-bold text-xs" aria-label={tx('Aumentar letra')}>A+</button>
          <button type="button" onClick={() => setTranspose((n) => n - 1)} className="w-11 h-11 rounded-xl bg-zinc-800 hover:bg-zinc-700 font-bold text-xs" aria-label={tx('Bajar medio tono')}>-½</button>
          <button type="button" onClick={() => setTranspose((n) => n + 1)} className="w-11 h-11 rounded-xl bg-zinc-800 hover:bg-zinc-700 font-bold text-xs" aria-label={tx('Subir medio tono')}>+½</button>
          <button type="button" onClick={() => setScrolling((v) => !v)} className="w-11 h-11 rounded-xl bg-amber-500 text-zinc-950 font-bold text-sm flex items-center justify-center" aria-label={tx('Iniciar o pausar el desplazamiento')}>
            <i className={`fa-solid ${scrolling ? 'fa-pause' : 'fa-play'}`} aria-hidden="true"></i>
          </button>
          <button type="button" onClick={() => setFullscreen(false)} className="px-3 h-11 rounded-xl bg-zinc-700 hover:bg-zinc-600 text-xs font-bold"><i className="fa-solid fa-compress mr-1" aria-hidden="true"></i>{tx('Salir')}</button>
          </div>
        </div>, document.body,
      )}
      <ShareModal payload={share} onClose={() => setShare(null)} />
      <ReportModal target={reporting ? { song, version } : null} onClose={() => setReporting(false)} />
      <ChordModal chord={modalChord} instrument={instrument} onClose={() => setModalChord(null)} />
      <VoiceRangeModal open={voiceOpen} onClose={() => setVoiceOpen(false)} songTitle={song.title} songKey={version.key || song.key || 'C'} content={version.content}
        onApply={(tp, cp) => {
          // applyVoiceKey: tono y cejilla, y aviso. (Como en la actual, no cambia el modo «Fácil».)
          setTranspose(tp); setCapo(cp); setVoiceOpen(false);
          toast(tx(cp ? `Tono ajustado a tu voz: pon la cejilla en el traste ${cp} y toca los mismos acordes` : 'Tono ajustado a tu voz: los acordes ya están cambiados'));
        }} />
    </div>
  );
}
