// Vista de canción: traslado de #view-song y renderSongView() de index.html (mismo marcado y clases).
// Incluye lo que ya funciona en la v3: transposición, cejilla, versión fácil, notación, tamaño de letra,
// «Solo acordes», versiones y favorita. El resto de controles llega en sus bloques (ver informe).
import { track } from '../../features/analytics/usage';
import { Metronome } from './Metronome';
import { openView } from '../nav/legacy';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { playChordAudio } from '../../audio/chordSound';
import { songCopyText } from '../../features/song/copyText';
import { shareSong, type SharePayload } from '../../features/song/share';
import { addTag, cleanTagLabel, removeTag } from '../../features/song/tags';
import { SongSuggestions } from './SongSuggestions';
import { VoiceRangeModal } from './VoiceRangeModal';
import { BandPanel } from './BandPanel';
import { MicFollowPanel } from './MicFollowPanel';
import { FollowPanel } from './FollowPanel';
import { prefetchBand } from '../../audio/band';
import { tagTone } from '../tagTone';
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

const HDR_BTN = 'w-7 h-7 rounded-lg bg-zinc-900 hover:bg-zinc-800 active:scale-95 flex items-center justify-center border border-zinc-700 transition text-[11px]';
const SMALL = 'px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-white text-stone-800 border border-[#DED5C1] hover:bg-stone-100';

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
  const [metaOpen, setMetaOpen] = useState(false);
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

  // En el móvil los controles van plegados bajo «Controles» (preferencia compartida con la app actual).
  const [collapsed, setCollapsed] = useState(() => {
    try { const v = window.localStorage.getItem('trasteo_song_controls_collapsed'); return v === null ? true : v === '1'; } catch { return true; }
  });
  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    try { window.localStorage.setItem('trasteo_song_controls_collapsed', next ? '1' : '0'); } catch { /* sin almacenamiento */ }
  };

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
  const changeFontSize = (delta: number) => {
    const fontSizePx = clampSongFontSize(prefs.fontSizePx + delta);
    update({ fontSizePx });
    toast(tx(`Tamaño de letra: ${fontSizePx}px`));
  };
  const onFav = () => { if (!toggleFavorite(song.id)) toast(tx(`Límite de ${FREE_FAVORITES_LIMIT} favoritos alcanzado en la versión gratis. Activa PRO para ilimitados.`)); };

  const verAuthor = version.submittedBy || song.submittedBy || '';
  const chordToken = (ch: string, shown: string, key: string | number) => (
    <span key={key} className="chord-token" data-ch={ch} role="button" tabIndex={0} onClick={() => setModalChord(ch)}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setModalChord(ch); } }}>{shown}</span>
  );
  const toggleLeftHanded = () => { const on = !prefs.leftHanded; update({ leftHanded: on }); toast(t(on ? 'leftHandOn' : 'leftHandOff')); };

  return (
    <div id="view-song" className="flex-1 flex flex-col">
      <header className="app-bar sticky top-0 z-20 bg-black text-white border-b border-zinc-800 px-2 lg:px-6 py-1.5 flex flex-wrap lg:flex-nowrap items-center justify-start lg:justify-between gap-1">
        <button type="button" onClick={onBack} className={`${HDR_BTN} text-zinc-100 shrink-0`} title={tx('Volver')} aria-label={tx('Volver')}>
          <i className="fa-solid fa-arrow-left" aria-hidden="true"></i>
        </button>
        <div className="min-w-0 order-last w-full lg:order-none lg:w-auto lg:flex-1 px-1 pt-0.5 lg:pt-0">
          <div className="flex items-baseline gap-1.5 truncate">
            <h2 className="text-[13px] lg:text-base font-bold truncate leading-none">{displaySongTitle(song)}</h2>
            <span className="text-[11px] text-zinc-400 truncate leading-none">{(song.artist || '') + (song.submittedBy ? ` · ${t('sentBy')} ${song.submittedBy}` : '')}</span>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0 ml-auto lg:ml-0">
          <button type="button" onClick={() => setShare(shareSong(song, version))} className={`${HDR_BTN} text-emerald-400`} title={tx('Compartir')} aria-label={tx('Compartir')}>
            <i className="fa-solid fa-share-nodes" aria-hidden="true"></i>
          </button>
          <button type="button" onClick={() => onAddToSetlist(song)} className={`${HDR_BTN} text-zinc-200`} title={tx('Añadir a setlist')} aria-label={tx('Añadir a setlist')}>
            <i className="fa-solid fa-list-ul" aria-hidden="true"></i>
          </button>
          <button type="button" onClick={onFav} className={`${HDR_BTN} text-zinc-300`} title={tx('Favorita')} aria-label={tx('Favorita')} aria-pressed={isFav}>
            <i className={`fa-${isFav ? 'solid' : 'regular'} fa-star ${isFav ? 'text-amber-400' : ''}`} aria-hidden="true"></i>
          </button>
          <div className="flex items-center bg-zinc-900 border border-zinc-700 rounded-lg overflow-hidden">
            <button type="button" onClick={() => changeScrollSpeed(-0.25)} className="w-5 h-7 hover:bg-zinc-800 text-zinc-300 font-bold text-[11px] flex items-center justify-center" title={tx('Reducir velocidad scroll')} aria-label={tx('Reducir velocidad scroll')}>-</button>
            <button type="button" onClick={() => setScrolling((v) => !v)} aria-pressed={scrolling} className={`h-7 px-1.5 hover:bg-zinc-800 active:scale-95 flex items-center justify-center gap-1 text-zinc-100 transition text-[11px] ${scrolling ? 'bg-amber-500/25' : ''}`} title="Auto-Scroll" aria-label={tx('Desplazamiento automático')}>
              <i className="fa-solid fa-angles-down text-amber-400 text-[10px]" aria-hidden="true"></i>
              <span className="font-bold text-[11px] text-amber-300 tabular-nums">{speed.toFixed(1)}x</span>
            </button>
            <button type="button" onClick={() => changeScrollSpeed(0.25)} className="w-5 h-7 hover:bg-zinc-800 text-zinc-300 font-bold text-[11px] flex items-center justify-center" title={tx('Aumentar velocidad scroll')} aria-label={tx('Aumentar velocidad scroll')}>+</button>
          </div>
          <a href={youtubeSearchUrl(song)} target="_blank" rel="noopener noreferrer" className="w-7 h-7 rounded-lg bg-red-600 hover:bg-red-700 active:scale-95 text-white flex items-center justify-center transition text-[11px]" title={tx('Tutorial en YouTube')} aria-label={tx('Tutorial en YouTube')}>
            <i className="fa-brands fa-youtube" aria-hidden="true"></i>
          </a>
          <button type="button" onClick={() => setFullscreen(true)} className={`${HDR_BTN} text-amber-400`} title={tx('Pantalla completa')} aria-label={tx('Pantalla completa')}>
            <i className="fa-solid fa-expand" aria-hidden="true"></i>
          </button>
        </div>
      </header>

      {gig && (
        <div className="bg-amber-500 text-zinc-950 px-3 lg:px-6 py-1.5 flex items-center justify-between gap-2 border-b border-amber-600">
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

      <div className="flex-1 flex flex-col lg:grid lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-5 lg:order-2 lg:sticky lg:top-10 lg:max-h-[calc(100vh-2.5rem)] lg:overflow-y-auto lg:border-l lg:border-[#E6DEC8] bg-[#FAF7F2]/60">
          <div id="song-controls-bar" className={`bg-[#F7F4EE] border-b border-[#E6DEC8] px-2 py-1 space-y-1 ${collapsed ? 'ctl-collapsed' : ''}`}>
            <div id="song-controls-mini" className="flex items-center gap-1.5">
              <button type="button" onClick={toggleCollapsed} aria-expanded={!collapsed} className="flex items-center gap-1.5 px-2.5 rounded-lg bg-white border border-[#DED5C1] text-stone-800 font-bold">
                <i className="fa-solid fa-sliders text-amber-700" aria-hidden="true"></i><span>{tx('Controles')}</span>
                <i className={`fa-solid fa-chevron-${collapsed ? 'down' : 'up'} text-[10px] text-stone-500`} aria-hidden="true"></i>
              </button>
              <span className="flex-1 min-w-0 truncate text-stone-600 font-semibold">{capo ? `${tx('Suena en')} ${show(targetKey(version.key || song.key || 'C', transpose).key)} · ${tx('Cejilla')} ${capo} (${tx('formas de')} ${show(tk.key)})` : `${tx('Tono')} ${show(tk.key)}`}</span>
            </div>
            <div id="song-ctl-flow" className="space-y-1">
            <div className="ctl-row flex flex-wrap lg:flex-nowrap items-center justify-start lg:justify-between gap-1">
              <div id="instrument-tabs" className="flex items-center gap-1 flex-1 overflow-x-auto no-scrollbar" role="group" aria-label={t('defaultInstrument')}>
                {INSTRUMENTS.map((i) => (
                  <button key={i.value} type="button" onClick={() => setInstrument(i.value)} aria-pressed={instrument === i.value}
                    className={instrument === i.value ? 'inst-btn px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-amber-600 text-white shrink-0' : 'inst-btn px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-white text-stone-700 border border-[#DED5C1] shrink-0'}>
                    {t(i.value) !== i.value ? t(i.value) : tx(i.es)}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button type="button" onClick={() => openView('diccionario')} id="song-chords-dict-btn" title={tx('Diccionario de acordes y arpegios')}
                  className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 hover:bg-amber-200">
                  <i className="fa-solid fa-book-open mr-0.5" aria-hidden="true"></i><span id="song-chords-dict-label">{t('chords')}</span>
                </button>
                <button type="button" onClick={() => update({ notation: prefs.notation === 'english' ? 'latin' : 'english' })} className={SMALL} title={tx('Cambiar notación')}>
                  {prefs.notation === 'english' ? 'C D E' : 'Do Re Mi'}
                </button>
                <button type="button" onClick={toggleLeftHanded} aria-pressed={prefs.leftHanded} title={t('leftHandTitle')} aria-label={t('leftHandTitle')}
                  className={prefs.leftHanded ? 'px-2 py-0.5 rounded-lg text-[11px] font-bold bg-amber-600 text-white border border-amber-700' : 'px-2 py-0.5 rounded-lg text-[11px] font-bold bg-white text-stone-700 border border-[#DED5C1] hover:bg-stone-100'}>
                  <i className="fa-solid fa-hand" aria-hidden="true"></i>
                </button>
              </div>
            </div>
            <div className="ctl-row flex flex-wrap lg:flex-nowrap items-center justify-start lg:justify-between gap-1 text-[11px]">
              <div className="flex items-center gap-0.5 bg-white border border-[#DED5C1] rounded-md px-0.5 py-0.5 shrink-0">
                <button type="button" onClick={() => setTranspose((n) => n - 1)} className="w-4 h-5 rounded hover:bg-stone-100 font-bold text-stone-700 text-[10px]" title={tx('Bajar medio tono')} aria-label={tx('Bajar medio tono')}>-½</button>
                <span className="font-bold text-amber-700 min-w-[1.8rem] text-center text-[10px]" aria-live="polite">{show(tk.key)}</span>
                <button type="button" onClick={() => setTranspose((n) => n + 1)} className="w-4 h-5 rounded hover:bg-stone-100 font-bold text-stone-700 text-[10px]" title={tx('Subir medio tono')} aria-label={tx('Subir medio tono')}>+½</button>
              </div>
              <div className="flex items-center gap-0.5 bg-white border border-[#DED5C1] rounded-md px-1 py-0.5 shrink-0">
                <span className="text-[9px] text-stone-500 font-semibold">Capo</span>
                <button type="button" onClick={() => changeCapo(-1)} className="w-3.5 h-5 rounded hover:bg-stone-100 font-bold text-stone-700 text-[10px]" aria-label={tx('Bajar cejilla')}>-</button>
                <span className="font-bold text-stone-800 w-3 text-center text-[10px]">{capo}</span>
                <button type="button" onClick={() => changeCapo(1)} className="w-3.5 h-5 rounded hover:bg-stone-100 font-bold text-stone-700 text-[10px]" aria-label={tx('Subir cejilla')}>+</button>
              </div>
              <button type="button" onClick={toggleEasy} aria-pressed={easy} title={tx('Versión fácil: acordes sencillos y cejilla sugerida')}
                className={`flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold shrink-0 border transition ${easy ? 'bg-emerald-600 border-emerald-600 text-white' : 'bg-white border-[#DED5C1] text-stone-700'}`}>
                <i className="fa-solid fa-seedling" aria-hidden="true"></i><span>{tx('Fácil')}</span>
              </button>
              <button type="button" id="song-band-btn" onClick={() => { prefetchBand(); setFollowOpen(false); setMicOpen(false); setBandOpen((o) => !o); }} aria-pressed={bandOpen} title={tx('Tocar con la Banda: batería, bajo, guitarras, teclados y más')}
                className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold shrink-0 bg-emerald-600 hover:bg-emerald-700 text-white">
                <i className="fa-solid fa-drum" aria-hidden="true"></i><span>{tx('Banda')}</span>
              </button>
              <button type="button" id="song-follow-btn" onClick={() => { setBandOpen(false); setFollowOpen((o) => !o); }} aria-pressed={followOpen} title={tx('La letra avanza sola, acorde a acorde, al tempo que elijas')}
                className={`flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold shrink-0 border transition ${followOpen ? 'bg-violet-600 border-violet-600 text-white' : 'bg-white border-[#DED5C1] text-stone-700'}`}>
                <i className="fa-solid fa-closed-captioning" aria-hidden="true"></i><span>{tx('Seguir letra')}</span>
              </button>
              <button type="button" id="song-mic-btn" onClick={() => { setBandOpen(false); setFollowOpen(false); setMicOpen((o) => !o); }} aria-pressed={micOpen} title={tx('El micro te escucha y la letra avanza cuando tocas bien cada acorde')}
                className={`flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold shrink-0 border transition ${micOpen ? 'bg-sky-600 border-sky-600 text-white' : 'bg-white border-[#DED5C1] text-stone-700'}`}>
                <i className="fa-solid fa-microphone" aria-hidden="true"></i><span>{tx('Micro')}</span>
              </button>
              <button type="button" onClick={() => setVoiceOpen(true)} title={tx('Busca el tono que mejor le va a tu voz')}
                className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold shrink-0 border bg-white border-[#DED5C1] text-stone-700">
                <i className="fa-solid fa-microphone-lines" aria-hidden="true"></i><span>{tx('Mi tono')}</span>
              </button>
              <div className="flex items-center gap-0.5 bg-white border border-[#DED5C1] rounded-md px-0.5 py-0.5 shrink-0">
                <button type="button" onClick={() => changeFontSize(-1)} className="w-4 h-5 rounded hover:bg-stone-100 font-bold text-stone-700 text-[10px]" title={tx('Reducir letra')} aria-label={tx('Reducir letra')}>A-</button>
                <button type="button" onClick={() => changeFontSize(1)} className="w-4 h-5 rounded hover:bg-stone-100 font-bold text-stone-700 text-[10px]" title={tx('Aumentar letra')} aria-label={tx('Aumentar letra')}>A+</button>
              </div>
              <button type="button" onClick={() => setChordsOnly((v) => !v)} aria-pressed={chordsOnly} title={tx('Solo acordes')}
                className={`px-1.5 py-0.5 rounded-md border font-semibold text-[10px] shrink-0 ${chordsOnly ? 'bg-amber-500 text-zinc-950 border-amber-500' : 'bg-white border-[#DED5C1] text-stone-700'}`}>{tx('Acordes')}</button>
            </div>
            <div className="ctl-row flex flex-wrap lg:flex-nowrap items-center justify-between gap-1 text-[10px]">
              <Metronome tx={tx} />
              <div className="flex items-center gap-1 shrink-0">
                <button type="button" onClick={() => setMetaOpen((v) => !v)} aria-expanded={metaOpen} title={tx('Versiones y etiquetas')}
                  className={metaOpen ? 'px-1.5 py-0.5 rounded-md bg-amber-600 border border-amber-700 text-white font-bold flex items-center gap-1 transition' : 'px-1.5 py-0.5 rounded-md bg-white border border-[#DED5C1] text-stone-700 font-bold flex items-center gap-1 hover:bg-amber-50 transition'}>
                  <i className={`fa-solid fa-sliders text-[9px] ${metaOpen ? '' : 'text-amber-700'}`} aria-hidden="true"></i><span>{tx('Más')}</span>
                </button>
                <button type="button" onClick={() => { setTrainerOpen((v) => !v); if (trainerOpen) setTrainerAuto(false); }} aria-expanded={trainerOpen} className="w-5 h-5 rounded-md bg-white border border-[#DED5C1] text-stone-700 font-semibold flex items-center justify-center" title={tx('Entrenador')} aria-label={tx('Entrenador')}><i className="fa-solid fa-stopwatch text-[9px]" aria-hidden="true"></i></button>
                <button type="button" onClick={() => setNotesOpen((v) => !v)} aria-expanded={notesOpen} className="w-5 h-5 rounded-md bg-white border border-[#DED5C1] text-stone-700 font-semibold flex items-center justify-center" title={tx('Notas')} aria-label={tx('Notas')}><i className="fa-solid fa-note-sticky text-[9px]" aria-hidden="true"></i></button>
                <button type="button" onClick={copySong} className="w-5 h-5 rounded-md bg-white border border-[#DED5C1] text-stone-700 font-semibold flex items-center justify-center" title={tx('Copiar')} aria-label={tx('Copiar')}><i className="fa-solid fa-copy text-[9px]" aria-hidden="true"></i></button>
                <button type="button" onClick={() => window.print()} className="w-5 h-5 rounded-md bg-white border border-[#DED5C1] text-stone-700 font-semibold flex items-center justify-center" title={tx('Imprimir')} aria-label={tx('Imprimir')}><i className="fa-solid fa-print text-[9px]" aria-hidden="true"></i></button>
              </div>
            </div>
            </div>
          </div>

          {followOpen && <div className="px-2 pt-1"><FollowPanel songId={song.id} contentRef={contentRef} onClose={() => setFollowOpen(false)} /></div>}
          {micOpen && <div className="px-2 pt-1"><MicFollowPanel contentRef={contentRef} capo={capo} onClose={() => setMicOpen(false)} /></div>}
          {bandOpen && <div className="px-2 pt-1"><BandPanel songId={song.id} capo={capo} contentRef={contentRef} onClose={() => setBandOpen(false)} /></div>}
          {(metaOpen || trainerOpen || notesOpen) && (
            <div id="song-extra-panels" className="px-2 pt-1 space-y-1">
              {metaOpen && (
                <div className="space-y-1">
                  <div className="bg-[#F7F4EE] border border-[#E6DEC8] rounded-lg px-2 py-1 flex items-center justify-between gap-1.5 text-[10px]">
                    <div className="flex items-center gap-1 flex-1 min-w-0">
                      <i className="fa-solid fa-code-branch text-amber-700 text-[10px] shrink-0" aria-hidden="true"></i>
                      <select value={version.id} onChange={(e) => setVersionId(e.target.value)} aria-label={tx('Versiones')}
                        className="flex-1 min-w-0 bg-white border border-[#DED5C1] rounded-lg px-1.5 py-0.5 text-[11px] font-bold text-stone-800 truncate focus:outline-none focus:border-amber-600">
                        {song.versions.map((v, idx) => {
                          const sc = versionVoteScore(v);
                          return <option key={v.id} value={v.id}>{`${v.label || `${t('versionWord')} ${idx + 1}`} (${sc >= 0 ? '+' + sc : sc})`}</option>;
                        })}
                      </select>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button type="button" onClick={() => voteVersion(song.id, version.id, 1)} aria-pressed={myVote === 1}
                        className={`px-1.5 py-0.5 rounded-md border text-[10px] font-extrabold inline-flex items-center transition ${myVote === 1 ? 'bg-emerald-600 text-white border-emerald-700' : 'bg-white border-[#DED5C1] text-stone-700 hover:bg-emerald-50'}`} title={tx('Pulgar arriba')} aria-label={tx('Pulgar arriba')}>
                        <i className={`fa-${myVote === 1 ? 'solid' : 'regular'} fa-thumbs-up`} aria-hidden="true"></i>
                      </button>
                      <button type="button" onClick={() => voteVersion(song.id, version.id, -1)} aria-pressed={myVote === -1}
                        className={`px-1.5 py-0.5 rounded-md border text-[10px] font-extrabold inline-flex items-center transition ${myVote === -1 ? 'bg-rose-600 text-white border-rose-700' : 'bg-white border-[#DED5C1] text-stone-700 hover:bg-rose-50'}`} title={tx('Pulgar abajo')} aria-label={tx('Pulgar abajo')}>
                        <i className={`fa-${myVote === -1 ? 'solid' : 'regular'} fa-thumbs-down`} aria-hidden="true"></i>
                      </button>
                      <span data-testid="version-score" className={`font-mono text-[10px] font-extrabold px-0.5 min-w-[1.2rem] text-center ${verScore > 0 ? 'text-emerald-700' : verScore < 0 ? 'text-rose-600' : 'text-stone-600'}`}>{verScore > 0 ? '+' + verScore : verScore}</span>
                      <button type="button" onClick={() => onNewVersion({ title: song.title || '', artist: song.artist || '', key: version.key || song.key || 'Am', tags: song.tags.join(', '), content: version.content || '', versionLabel: '' })}
                        className="px-1.5 py-0.5 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-bold" title={tx('Nueva versión')}>+ {t('versionWord')}</button>
                    </div>
                  </div>
                  <div className="bg-[#F7F4EE] border border-[#E6DEC8] rounded-lg px-2 py-1 flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1 overflow-x-auto no-scrollbar flex-1 min-w-0">
                      {song.tags.length ? song.tags.map((tg) => (
                        <span key={tg} data-tone={tagTone(tg)} className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-950 border border-amber-300 text-[9px] font-bold shrink-0">
                          <span>#{tg}</span>
                          <button type="button" onClick={() => setSongTags(song.id, removeTag(song.tags, tg))} className="hover:text-rose-700" aria-label={tx(`Quitar etiqueta ${tg}`)}><i className="fa-solid fa-xmark text-[8px]" aria-hidden="true"></i></button>
                        </span>
                      )) : <span className="text-[10px] text-stone-400">{tx('Sin tags')}</span>}
                    </div>
                    <form className="flex items-center gap-1 shrink-0" onSubmit={(e) => { e.preventDefault(); addSongTag(); }}>
                      <input type="text" value={tagInput} onChange={(e) => setTagInput(e.target.value)} placeholder={tx('+ Tag...')} aria-label={tx('Nueva etiqueta')} className="w-16 bg-white border border-[#DED5C1] rounded px-1.5 py-0.5 text-[10px] focus:outline-none focus:border-amber-600" />
                      <button type="submit" className="px-1.5 py-0.5 rounded bg-stone-900 hover:bg-stone-800 text-white text-[10px] font-bold" aria-label={tx('Añadir etiqueta')}>+</button>
                    </form>
                  </div>
                </div>
              )}
              {trainerOpen && (
                <div className="bg-amber-100/70 border border-amber-300 rounded-lg px-2.5 py-1.5 text-[11px] flex items-center justify-between gap-2">
                  <span className="font-bold text-amber-950" aria-live="polite">{trainerIdx >= 0 && trainerChords[trainerIdx % trainerChords.length] ? show(trainerChords[trainerIdx % trainerChords.length]!) : tx('Entrenador listo')}</span>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={stepTrainer} className="px-2 py-0.5 rounded bg-amber-600 text-white font-semibold">{tx('Siguiente')}</button>
                    <button type="button" onClick={() => setTrainerAuto((v) => !v)} aria-pressed={trainerAuto} className={`px-2 py-0.5 rounded border font-semibold ${trainerAuto ? 'bg-amber-600 border-amber-700 text-white' : 'bg-white border-amber-400 text-amber-900'}`}>{tx('Auto 4s')}</button>
                  </div>
                </div>
              )}
              {notesOpen && (
                <div className="bg-[#F7F4EE] border border-[#E6DEC8] rounded-lg p-2">
                  <label htmlFor="song-notes-input" className="block text-[10px] font-bold text-stone-600 mb-1">{tx('Notas personales')}</label>
                  <textarea id="song-notes-input" rows={2} value={notes[String(song.id)] ?? ''} onChange={(e) => setNote(song.id, e.target.value)} placeholder={tx('Ej. Rasgueo ab-ab-ar-ar-ab...')} className="w-full bg-white border border-[#DED5C1] rounded-lg p-1.5 text-xs focus:outline-none focus:border-amber-600"></textarea>
                </div>
              )}
            </div>
          )}

          <div id="chord-strip" data-collapsed={hideStrip ? "1" : undefined} className="px-2 py-1 border-b lg:border-b-0 border-[#EFE9DC] bg-[#FFFDF9] lg:bg-transparent">
            <div className="flex items-center justify-between gap-2 mb-0.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[9px] font-bold uppercase tracking-wider text-stone-500">{tx('Acordes')}</span>
                <span className="text-[9px] text-stone-400 truncate">· {tx('Toca para oír')}</span>
              </div>
              <button type="button" onClick={() => setHideStrip((v) => !v)} aria-expanded={!hideStrip}
                className="px-1.5 py-0.2 rounded bg-[#F7F4EE] hover:bg-amber-50 border border-[#DED5C1] text-[9px] font-bold text-stone-700 shrink-0 transition" title={tx('Mostrar u ocultar diagramas')}>
                <i className={hideStrip ? 'fa-solid fa-eye mr-0.5' : 'fa-solid fa-eye-slash mr-0.5'} aria-hidden="true"></i><span>{hideStrip ? tx('Mostrar') : tx('Ocultar')}</span>
              </button>
            </div>
            {!hideStrip && (
              <div className="flex lg:flex-wrap gap-1 overflow-x-auto lg:overflow-visible no-scrollbar">
                {layout.uniqueChords.map((ch) => (
                  <button key={ch} type="button" onClick={() => setModalChord(ch)} aria-label={show(ch)}
                    className="p-1.5 rounded-lg border border-[#E6DEC8] bg-white hover:border-amber-400 cursor-pointer flex flex-col items-center shrink-0 transition">
                    <span className="text-[11px] font-extrabold text-amber-800 mb-0.5 leading-none">{show(ch)}</span>
                    <ChordDiagram chord={ch} inst={instrument} compact leftHanded={prefs.leftHanded} accentKey={prefs.accentTheme} />
                  </button>
                ))}
              </div>
            )}
          </div>
          {!fullscreen && <SongSuggestions tags={song.tags} chords={layout.chordSequence} />}
        </div>

        <main id="song-content" ref={contentRef} className="lg:col-span-7 lg:order-1 flex-1 px-3.5 lg:px-8 py-3 lg:py-6 overflow-x-auto">
          {layout.lines.map((line) => {
            if (line.kind === 'section') return <div key={line.index} className="mt-4 mb-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-700">{line.name}</div>;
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
          <div className="mt-8 pt-3 border-t border-[#EFE9DC] flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-500">
            <span>
              {verAuthor ? `${version.label || tx('Versión')} · ${t('sentBy')} ${verAuthor}` : (version.label || '')}
              {isSongUnreviewed(song) && <> · <span className="text-sky-700 font-bold">{tx('sin revisar')}</span></>}
            </span>
            {!song.isDemo && <SongAdminActions song={song} onRemoved={onBack} />}
            {!song.isDemo && (
              <button type="button" onClick={() => setReporting(true)} className="text-stone-400 hover:text-rose-600"><i className="fa-regular fa-flag mr-1" aria-hidden="true"></i>{tx('Denunciar')}</button>
            )}
          </div>
          {!song.isDemo && !!verAuthor && verAuthor !== 'Trasteo' && (
            <p id="song-transcriber-note" className="mt-2 text-[10px] leading-snug text-stone-400 italic">{tx('Esta transcripción la ha hecho un usuario de Trasteo y refleja su manera personal de entender y tocar la canción. Se comparte solo para uso personal y de aprendizaje: no está permitido copiarla, redistribuirla ni usarla con fines comerciales.')}</p>
          )}
          {!song.isDemo && !gig && <div className="print:hidden"><SongComments songId={String(song.id)} onOpenAccount={onOpenAccount} /></div>}
        </main>
      </div>
      {fullscreen && createPortal(
        <div id="fullscreen-floating-bar" className="fixed left-1/2 -translate-x-1/2 z-[70] bg-black/90 text-white border border-zinc-700 rounded-2xl px-2.5 py-2 shadow-xl flex flex-col items-center gap-1.5 max-w-[calc(100vw-16px)]" style={{ bottom: 'calc(12px + env(safe-area-inset-bottom))' }}>
          <div className="flex items-center gap-1.5" role="group" aria-label={tx('Velocidad del auto-scroll')}>
            <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wide mr-0.5"><i className="fa-solid fa-gauge-high mr-1" aria-hidden="true"></i>{tx('Velocidad')}</span>
            <button type="button" onClick={() => changeScrollSpeed(-0.25)} disabled={speed <= 0.25} className="w-8 h-8 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 font-bold text-sm" aria-label={tx('Más lento')}>−</button>
            <span id="fs-scroll-speed" className="min-w-[3.2rem] text-center font-mono text-xs font-extrabold text-amber-300" aria-live="polite">{speed.toFixed(2).replace(/0$/, '')}x</span>
            <button type="button" onClick={() => changeScrollSpeed(0.25)} disabled={speed >= 3} className="w-8 h-8 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 font-bold text-sm" aria-label={tx('Más rápido')}>+</button>
          </div>
          <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => changeFontSize(-1)} className="w-8 h-8 rounded-xl bg-zinc-800 hover:bg-zinc-700 font-bold text-xs" aria-label={tx('Reducir letra')}>A-</button>
          <button type="button" onClick={() => changeFontSize(1)} className="w-8 h-8 rounded-xl bg-zinc-800 hover:bg-zinc-700 font-bold text-xs" aria-label={tx('Aumentar letra')}>A+</button>
          <button type="button" onClick={() => setTranspose((n) => n - 1)} className="w-8 h-8 rounded-xl bg-zinc-800 hover:bg-zinc-700 font-bold text-xs" aria-label={tx('Bajar medio tono')}>-½</button>
          <button type="button" onClick={() => setTranspose((n) => n + 1)} className="w-8 h-8 rounded-xl bg-zinc-800 hover:bg-zinc-700 font-bold text-xs" aria-label={tx('Subir medio tono')}>+½</button>
          <button type="button" onClick={() => setScrolling((v) => !v)} className="w-10 h-10 rounded-xl bg-amber-500 text-zinc-950 font-bold text-sm flex items-center justify-center" aria-label={tx('Iniciar o pausar el desplazamiento')}>
            <i className={`fa-solid ${scrolling ? 'fa-pause' : 'fa-play'}`} aria-hidden="true"></i>
          </button>
          <button type="button" onClick={() => setFullscreen(false)} className="px-3 h-10 rounded-xl bg-zinc-700 hover:bg-zinc-600 text-xs font-bold"><i className="fa-solid fa-compress mr-1" aria-hidden="true"></i>{tx('Salir')}</button>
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
