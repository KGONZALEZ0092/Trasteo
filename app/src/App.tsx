import { setPercStart } from './features/games/percussion';
import { track, trackVisit } from './features/analytics/usage';
import { EcoView } from './ui/games/EcoView';
import { DosManosView } from './ui/games/DosManosView';
import { FretNotesView } from './ui/games/FretNotesView';
import { KidsHome, type KidsGame } from './ui/kids/KidsHome';
import { kidsOn } from './features/kids/kids';
import { setFretNotesPreset } from './features/games/fretNotes';
import { TWO_LANE_PRESETS } from './features/games/percussion';
import { bootChallengeFromUrl } from './features/games/challenge';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getSupabase } from './data/supabase';
import { sharedName, syncCountry } from './features/games/scores';
import { useOptionalAuth } from './state/auth';
import type { Song } from './data/types';
import { playableIds, songTranspose } from './features/library/setlists';
import type { ListTab } from './features/library/filterSongs';
import { AddToSetlistModal } from './ui/setlists/AddToSetlistModal';
import type { ListNav } from './ui/list/ListView';
import { usePrefs } from './state/prefs';
import { LibraryProvider, useLibrary } from './state/library';
import { PrefsProvider } from './state/prefs';
import { ListView } from './ui/list/ListView';
import { SettingsModal } from './ui/settings/SettingsModal';
import { NewPasswordModal } from './ui/account/NewPasswordModal';
import { decodeShareToken, findSharedSong, songBySlug, songFromShared, type SharedSongItem } from './features/song/share';
import { OPEN_PRO_EVENT, ProModal } from './ui/settings/MoreOptions';
import { SongView } from './ui/song/SongView';
import { Toast } from './ui/Toast';
import { MainNav, type Hub, type NavKey } from './ui/nav/MainNav';
import { HubPage } from './ui/nav/HubPage';
import { AuthProvider } from './state/auth';
import { AuthModal, WelcomePopup } from './ui/account/AuthModal';
import { CreateSongModal, EMPTY_DRAFT, type SongDraft } from './ui/contrib/CreateSongModal';
import { RequestsModal } from './ui/contrib/RequestsModal';
import { WeekModal } from './ui/profile/WeekModal';
import { LegalModal } from './ui/legal/LegalModal';
import type { SongRequest } from './data/requests';
import { useDailyCheckin } from './features/progress/useDailyCheckin';
import { useFounderBadge } from './features/progress/useFounderBadge';
import { SongInvite } from './ui/home/SongInvite';
import { useUsageMinutes } from './features/progress/usageMinutes';
import { useDailyReminder } from './features/progress/reminder';
import { setNativeViews, type LegacyView } from './ui/nav/legacy';
import { ProfileModal, type ProfileTarget } from './ui/profile/ProfileModal';
import type { ClassTask } from './ui/profile/ClassesTab';
import type { Difficulty as MastilDifficulty } from './features/games/mastil';
import { ComposerModal } from './ui/compose/ComposerModal';
import { ChordMapModal } from './ui/tools/ChordMapModal';
import { TunerView } from './ui/tools/TunerView';
import { ScalesView } from './ui/tools/ScalesView';
import { ChordExplorerModal, presetDictionaryChord, type Tab as ExplorerTab } from './ui/tools/ChordExplorerModal';
import { MetronomeModal } from './ui/tools/MetronomeModal';
import { chordFromSlug, scaleSlug } from './music/chordSlug';
import { SCALE_TYPES } from './music/scales';
import { SHARP_NOTES } from './music/notes';
import { presetScale } from './ui/tools/ScalesView';
import { focusRhythm } from './ui/learn/RhythmsTab';
import { EXPLORER_QUALITIES, explorerChordList } from './music/arpeggios';
import { LessonsModal, type LearnTab } from './ui/learn/LessonsModal';
import { PlayableModal } from './ui/discover/PlayableModal';
import { MastilView, type MastilStart } from './ui/games/MastilView';
import { DEMO_SONG, practiceFromRhythm, registerRhythmStyle, rhythmForSaltoRef, songChordsForGame, takeRhythmPractice, type RhythmPractice, type SongChords } from './features/games/mastil';
import { playingSong } from './features/games/songContext';
import { bestVotedVersion } from './features/library/filterSongs';
import { transposeChord } from './music/notes';
import { PATH_NODES } from './features/learn/learn';
import { RHYTHM_LIBRARY } from './features/learn/rhythmData';
import { weeklyState } from './features/progress/weekly';
import type { Difficulty } from './features/games/mastil';
import { appBase, findSongBySlug, slugFromPath, songPath } from './features/song/songUrl';

// Navegación como en la app actual: al abrir una canción se añade una entrada al historial
// ({ trasteo: 'song', id }), así el botón «Atrás» del móvil vuelve a la lista.
function readSongFromHistory(): string | null {
  const st = (window.history.state ?? {}) as { trasteo?: string; id?: string | number };
  return st.trasteo === 'song' && st.id != null ? String(st.id) : null;
}

// Cada entrada del historial lleva su profundidad (d): así «Canciones» vuelve de una vez a la lista desde cualquier sitio.
type ViewState = { trasteo: string; id?: string | number; tab?: string; d?: number; m?: string };
const histDepth = (): number => Number(((window.history.state ?? {}) as ViewState).d) || 0;
const settingsInHistory = (): boolean => ((window.history.state ?? {}) as ViewState).m === 'settings';
const winInHistory = (): boolean => ((window.history.state ?? {}) as ViewState).m === 'win';
const pushView = (st: ViewState, url?: string): void => window.history.pushState({ ...st, d: histDepth() + 1 }, '', url);
const replaceView = (st: ViewState, url?: string): void => window.history.replaceState({ ...st, d: Math.max(1, histDepth()) }, '', url);

// Páginas con menú propio: Útiles, Juegos y Tú.
const HUB_SLUG: Record<Hub, string> = { tools: 'utiles', games: 'juegos', me: 'tu' };
function readHubFromHistory(): Hub | null {
  const st = (window.history.state ?? {}) as ViewState;
  const h = st.trasteo === 'hub' ? (st.id as Hub) : null;
  return h && h in HUB_SLUG ? h : null;
}
function bootHubFromUrl(): Hub | null {
  const v = new URLSearchParams(window.location.search).get('vista');
  const h = (Object.keys(HUB_SLUG) as Hub[]).find((k) => HUB_SLUG[k] === v);
  if (h && !readHubFromHistory()) {
    try { window.history.replaceState(null, '', basePath()); pushView({ trasteo: 'hub', id: h }, `${basePath()}?vista=${v}`); } catch { /* sin historial */ }
  }
  return readHubFromHistory();
}

// Un enlace de reto (?reto=…) abre directamente su juego.
bootChallengeFromUrl();

// Pantallas de herramientas que ya tiene la v3, con su dirección (?vista=…), igual que en la app actual.
type Tool = 'tuner' | 'scales' | 'mastil' | 'eco' | 'dosmanos' | 'notas';
const TOOL_SLUG: Record<Tool, LegacyView> = { tuner: 'afinador', scales: 'escalas', mastil: 'mastil', eco: 'eco', dosmanos: 'dosmanos', notas: 'notas' };
const SLUG_TOOL: Partial<Record<LegacyView, Tool>> = { afinador: 'tuner', escalas: 'scales', mastil: 'mastil', eco: 'eco', dosmanos: 'dosmanos', notas: 'notas' };
function readToolFromHistory(): Tool | null {
  const st = (window.history.state ?? {}) as { trasteo?: string; id?: string };
  return st.trasteo === 'view' && st.id && st.id in TOOL_SLUG ? (st.id as Tool) : null;
}
const basePath = () => appBase();
// Páginas para buscadores (afinador/, metronomo/, acordes/ y acordes/<acorde>/): abren esa herramienta o ese acorde.
(function routeSeoPaths() {
  const p = window.location.pathname.slice(appBase().length).replace(/\/+$/, '');
  let vista: string | null = null;
  if (p === 'afinador') vista = 'afinador';
  else if (p === 'metronomo') vista = 'metronomo';
  else if (p === 'acordes') vista = 'diccionario';
  else if (p === 'ukelele/acordes' || p === 'ukelele') { presetDictionaryChord(null, 'ukulele'); vista = 'diccionario'; }
  else if (p === 'ritmos') vista = 'aprende-rhythms';
  else if (p === 'escalas') vista = 'escalas';
  else if (/^ritmos\/[a-z0-9-]+$/.test(p)) { focusRhythm(p.slice(7)); vista = 'aprende-rhythms'; }
  else if (/^escalas\/[a-z0-9-]+$/.test(p)) {
    const want = p.slice(8);
    for (const [t] of SCALE_TYPES) for (const r of SHARP_NOTES) if (scaleSlug(r, t) === want) presetScale(r, t);
    vista = 'escalas';
  } else if (/^ukelele\/acordes\/[a-z0-9-]+$/.test(p)) {
    const c = chordFromSlug(p.slice(16), EXPLORER_QUALITIES.filter(([q]) => q !== 'Mm').flatMap(([q]) => explorerChordList(q)));
    presetDictionaryChord(c, 'ukulele'); vista = 'diccionario';
  } else {
    const m = /^acordes\/([a-z0-9-]+)$/.exec(p);
    if (m) {
      const c = chordFromSlug(m[1]!, EXPLORER_QUALITIES.filter(([q]) => q !== 'Mm').flatMap(([q]) => explorerChordList(q)));
      if (c) presetDictionaryChord(c);
      vista = 'diccionario';
    }
  }
  if (vista) { try { window.history.replaceState(null, '', `${appBase()}?vista=${vista}`); } catch { /* sin historial */ } }
})();
// Si se entra por la dirección de una canción (cancion/…), se abre al cargar el catálogo, encima de la lista.
const bootSongSlug = slugFromPath(window.location.pathname);
if (bootSongSlug) { try { window.history.replaceState(null, '', appBase() + window.location.search + window.location.hash); } catch { /* */ } }

// Al entrar con ?vista=afinador se abre esa pantalla encima de la lista, así «Atrás» vuelve a la lista.
function bootToolFromUrl(): void {
  const tool = SLUG_TOOL[new URLSearchParams(window.location.search).get('vista') as LegacyView];
  if (!tool || readToolFromHistory()) return;
  try {
    window.history.replaceState(null, '', basePath());
    pushView({ trasteo: 'view', id: tool }, `${basePath()}?vista=${TOOL_SLUG[tool]}`);
  } catch { /* sin historial */ }
}

// Ventanas de la v3 que se abren con ?vista=… (como en la app actual: se abren y la dirección vuelve a la de inicio).
type Panel = 'dictionary' | 'playable' | 'metronome' | 'chordmap';
const SLUG_PANEL: Partial<Record<LegacyView, Panel>> = { diccionario: 'dictionary', tocar: 'playable', metronomo: 'metronome', 'mapa-acordes': 'chordmap' };
function bootPanelFromUrl(): Panel | null {
  const panel = SLUG_PANEL[new URLSearchParams(window.location.search).get('vista') as LegacyView];
  if (!panel) return null;
  try { window.history.replaceState(window.history.state, '', basePath()); } catch { /* sin historial */ }
  return panel;
}

// «Aprende» (openLessons de la app actual): se abre con su entrada en el historial (?vista=aprende-pestaña), así
// «Atrás» la cierra.
const NATIVE_LEARN: LearnTab[] = ['path', 'theory', 'rhythms', 'riffs', 'changes', 'ear', 'arpeggios'];
function learnTabFromSlug(v: string): LearnTab | null {
  if (v !== 'aprende' && !v.startsWith('aprende-')) return null;
  const t = (v.split('-')[1] || 'path') as LearnTab;
  return NATIVE_LEARN.includes(t) ? t : null;
}
function readLearnFromHistory(): LearnTab | null {
  const st = (window.history.state ?? {}) as { trasteo?: string; id?: string; tab?: LearnTab };
  return st.trasteo === 'view' && st.id === 'lessons' ? (st.tab ?? 'path') : null;
}
function bootLearnFromUrl(): LearnTab | null {
  const t = learnTabFromSlug(new URLSearchParams(window.location.search).get('vista') || '');
  if (!t || readLearnFromHistory()) return readLearnFromHistory();
  try {
    window.history.replaceState(null, '', basePath());
    pushView({ trasteo: 'view', id: 'lessons', tab: t }, `${basePath()}?vista=aprende-${t}`);
  } catch { /* sin historial */ }
  return t;
}

function Shell() {
  const { songs, recordOpened, setlists } = useLibrary();
  const songsUrlRef = useRef(songs); songsUrlRef.current = songs;
  const urlForSong = (id: string | number): string | undefined => { const s = songsUrlRef.current.find((x) => String(x.id) === String(id)); return s ? songPath(s) : undefined; };
  const auth = useOptionalAuth();
  const { tr, toast, store } = usePrefs();
  // Título de la pestaña en el idioma elegido.
  useEffect(() => { document.title = tr.tx('Trasteo — Acordes, cancionero y estudio de guitarra'); }, [tr]);
  const [tab, setTab] = useState<ListTab>(() => new URLSearchParams(window.location.search).get('vista') === 'setlists' ? 'setlists' : 'all');
  const [activeSetlistId, setActiveSetlistId] = useState<string | null>(null);
  const [setlistTarget, setSetlistTarget] = useState<Song | null>(null);
  // Contexto de apertura: desde qué setlist se abrió (para su tono) y si estamos en Modo Bolo.
  const [fullscreen, setFullscreen] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [ctx, setCtx] = useState<{ setlistId: string; gig: boolean } | null>(null);
  const bootVista = useRef(new URLSearchParams(window.location.search).get('vista')).current;
  // Páginas públicas de la política de privacidad y las condiciones (trasteo.app/privacidad/ y /condiciones/):
  // abren la app con esa parte del aviso legal a la vista. También ?vista=privacidad|condiciones|aviso-legal.
  const [legalBoot, setLegalBoot] = useState<null | 'privacidad' | 'condiciones' | 'aviso'>(() => {
    const p = window.location.pathname.replace(/\/+$/, '').split('/').pop() || '';
    const v = ['privacidad', 'condiciones', 'aviso-legal'].includes(p) ? p : bootVista;
    return v === 'privacidad' ? 'privacidad' : v === 'condiciones' ? 'condiciones' : v === 'aviso-legal' ? 'aviso' : null;
  });
  const [settingsOpen, setSettingsOpen] = useState(bootVista === 'ajustes');
  // Ajustes se abre encima de lo que haya: su entrada del historial conserva el estado de debajo, así «Atrás» solo lo cierra.
  const openSettings = useCallback(() => {
    if (!settingsInHistory()) { try { pushView({ ...((window.history.state ?? {}) as ViewState), m: 'settings' }); } catch { /* sin historial */ } }
    setSettingsOpen(true);
  }, []);
  const closeSettings = useCallback(() => { if (settingsInHistory()) window.history.back(); else setSettingsOpen(false); }, []);
  const [accountOpen, setAccountOpen] = useState(bootVista === 'cuenta');
  const [proReason, setProReason] = useState<string | null>(null);
  useEffect(() => {
    const on = (e: Event) => setProReason(String((e as CustomEvent).detail || ''));
    window.addEventListener(OPEN_PRO_EVENT, on); return () => window.removeEventListener(OPEN_PRO_EVENT, on);
  }, []);
  const [createOpen, setCreateOpen] = useState(false);
  const [createPrefill, setCreatePrefill] = useState<SongDraft>(EMPTY_DRAFT);
  // Versión con la que se abre la canción (la recién publicada); si no, la más votada.
  const [openVersion, setOpenVersion] = useState<string | undefined>(undefined);
  const [requestsOpen, setRequestsOpen] = useState(bootVista === 'peticiones');
  const [requestPrefill, setRequestPrefill] = useState('');
  const [weekOpen, setWeekOpen] = useState(bootVista === 'semana');
  useEffect(() => { const h = () => { setProfile(null); setSettingsOpen(false); setAccountOpen(true); }; window.addEventListener('trasteo:open-account', h); return () => window.removeEventListener('trasteo:open-account', h); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const h = () => setWeekOpen(true); window.addEventListener('trasteo:open-week', h); return () => window.removeEventListener('trasteo:open-week', h); }, []);
  useEffect(() => { if (weekOpen) track('panel', 'week'); }, [weekOpen]);
  const [panel, setPanel] = useState<Panel | null>(bootPanelFromUrl);
  const [dictTab, setDictTab] = useState<ExplorerTab | undefined>(undefined);
  const [learn, setLearn] = useState<LearnTab | null>(bootLearnFromUrl);
  const [hub, setHub] = useState<Hub | null>(bootHubFromUrl);
  const openLearn = useCallback((t: LearnTab) => {
    const url = `${basePath()}?vista=aprende-${t}`;
    try {
      // Del Camino a un área se añade una entrada, así «Atrás» vuelve al Camino; entre áreas, se sustituye.
      const cur = readLearnFromHistory();
      if (cur && !(cur === 'path' && t !== 'path')) replaceView({ trasteo: 'view', id: 'lessons', tab: t }, url);
      else pushView({ trasteo: 'view', id: 'lessons', tab: t }, url);
    } catch { /* sin historial */ }
    setLearn(t);
  }, []);
  const closeLearn = useCallback(() => {
    if (readLearnFromHistory()) window.history.back();
    else setLearn(null);
  }, []);
  const [pendingRequest, setPendingRequest] = useState<SongRequest | null>(null);
  const openCreate = useCallback((draft: SongDraft = { ...EMPTY_DRAFT }, req: SongRequest | null = null) => { setPendingRequest(req); setCreatePrefill(draft); setCreateOpen(true); }, []);
  useDailyCheckin();
  useUsageMinutes(store);
  useFounderBadge(auth?.user?.id ?? null);
  useEffect(() => { const id = auth?.user?.id; if (id) void syncCountry(getSupabase(), id, store); }, [auth?.user?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const reminderToast = useCallback((m: string) => toast(tr.tx(m)), [toast, tr]);
  useDailyReminder(store, reminderToast);
  const [songId, setSongId] = useState<string | null>(readSongFromHistory);
  // El aviso «El cancionero está creciendo» solo sale al volver a la lista después de haber abierto una canción.
  const [openedSong, setOpenedSong] = useState(false);
  useEffect(() => { if (songId) setOpenedSong(true); }, [songId]);
  const song = songId ? songs.find((s) => String(s.id) === songId) : undefined;
  const [tool, setTool] = useState<Tool | null>(() => { bootToolFromUrl(); return readToolFromHistory(); });

  const [kids, setKids] = useState(kidsOn);
  useEffect(() => { const h = () => setKids(kidsOn()); window.addEventListener('trasteo:kids', h); return () => window.removeEventListener('trasteo:kids', h); }, []);
  const openTool = useCallback((t: Tool) => {
    if (readToolFromHistory() === t) return;
    try {
      // Desde Aprende (Ritmos o el Camino), la pantalla sustituye a la ventana, como en la clásica (closeLessons).
      const st = { trasteo: 'view', id: t }, url = `${basePath()}?vista=${TOOL_SLUG[t]}`;
      if (readLearnFromHistory()) replaceView(st, url); else pushView(st, url);
    } catch { /* sin historial */ }
    setLearn(null); setSettingsOpen(false);
    setTool(t);
  }, []);
  // El Mástil: acordes de la canción abierta (o de la primera) y, desde retos, Ritmos o el Camino, su estilo y meta.
  const [mastil, setMastil] = useState<{ song: SongChords; fromSong: boolean; start: MastilStart | null } | null>(null);
  const mastilSong = useCallback((): { song: SongChords; fromSong: boolean } => {
    const ps = playingSong();
    const target = (ps && songs.find((s) => String(s.id) === ps.songId)) || songs[0];
    if (!target) return { song: DEMO_SONG, fromSong: false };
    const ver = (ps && target.versions.find((v) => v.id === ps.versionId)) || bestVotedVersion(target);
    const shift = ps && String(target.id) === ps.songId ? ps.shift : 0;
    const title = `${target.title}${target.artist ? ' — ' + target.artist : ''}`;
    return { song: songChordsForGame(ver.content || '', shift, transposeChord, title, ver.key || target.key || 'Am'), fromSong: !!ps };
  }, [songs]);
  const [composerKey, setComposerKey] = useState(0);
  const [composerOpen, setComposerOpen] = useState(() => new URLSearchParams(window.location.search).get('vista') === 'componer');
  // ?vista=perfil / ?vista=ranking-semana: se abre el perfil encima de la lista (como la clásica).
  const [profile, setProfile] = useState<ProfileTarget | null>(() => {
    const v = new URLSearchParams(window.location.search).get('vista');
    return v === 'perfil' ? { tab: 'profile' } : v === 'ranking-semana' ? { tab: 'ranking', kind: 'weekly' } : null;
  });
  // Tu propio perfil solo con la sesión iniciada: sin ella, se abre la pantalla de iniciar sesión (el ranking sigue abierto a todos).
  useEffect(() => {
    if (!profile || profile.userId || (profile.tab && profile.tab !== 'profile') || auth?.user) return;
    setProfile(null); setAccountOpen(true); toast(tr.tx('Inicia sesión para ver tu perfil'));
  }, [profile, auth?.user]); // eslint-disable-line react-hooks/exhaustive-deps
  // Diccionario, Mapa, ¿Qué puedo tocar?, Componer, Perfil y Peticiones son páginas encima de lo que haya: solo hay una
  // abierta y, como Ajustes, tiene su entrada en el historial, así «Atrás» vuelve a lo de debajo.
  const win: NavKey | null = panel === 'dictionary' ? 'diccionario' : panel === 'chordmap' ? 'mapa-acordes' : panel === 'playable' ? 'tocar' : composerOpen ? 'componer' : profile ? 'perfil' : requestsOpen ? 'requests' : null;
  const winOpen = useRef(false);
  winOpen.current = win !== null;
  const closeWins = useCallback(() => { setPanel(null); setComposerOpen(false); setProfile(null); setRequestsOpen(false); }, []);
  const openRequests = (title = '') => { closeWins(); setSettingsOpen(false); setRequestPrefill(title); setRequestsOpen(true); };
  useEffect(() => {
    try {
      if (win && !winInHistory()) pushView({ ...((window.history.state ?? {}) as ViewState), m: 'win' });
      else if (!win && winInHistory()) window.history.back();
    } catch { /* sin historial */ }
  }, [win !== null]); // eslint-disable-line react-hooks/exhaustive-deps
  const openMastil = useCallback((start: MastilStart | null = null) => {
    setMastil({ ...mastilSong(), start });
    openTool('mastil');
  }, [mastilSong, openTool]);
  // ?vista=ajustes|cuenta|peticiones|setlists ya se abren arriba; aquí se limpia la dirección. ?ritmo=: practicar ese
  // ritmo en el Mástil (enlaces «ritmo-salto-…» de la clásica).
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const ritmo = q.get('ritmo');
    if (ritmo) {
      const r = rhythmForSaltoRef(ritmo);
      if (r) { const pr = practiceFromRhythm(r, tr.tx(r.name)); const seq = pr.chords.length ? pr.chords : ['C']; openMastil({ style: registerRhythmStyle(pr), chords: true, bpm: pr.bpm, song: { title: pr.name, chords: seq.filter((c, i) => seq.indexOf(c) === i), sequence: seq } }); }
    }
    if (['ajustes', 'cuenta', 'peticiones', 'setlists'].includes(q.get('vista') || '')) { try { window.history.replaceState(window.history.state, '', basePath()); } catch { /* */ } }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const closeTool = useCallback(() => {
    if (readToolFromHistory()) window.history.back();
    else setTool(null);
  }, []);
  useEffect(() => {
    setNativeViews((v) => {
      if (v !== 'metronomo') closeWins();
      const p = SLUG_PANEL[v];
      if (p) { setDictTab(undefined); setPanel(p); return true; }
      const lt = learnTabFromSlug(v);
      if (lt) { openLearn(lt); return true; }
      if (v === 'perfil') { setProfile({ tab: 'profile' }); return true; }
      if (v === 'componer') { setComposerOpen(true); return true; }
      if (v === 'ranking-semana') { setProfile({ tab: 'ranking', kind: 'weekly' }); return true; }
      const GOAL = 'Meta: al menos 20 golpes con un 65% de precisión';
      if (v === 'mastil' || v === 'salto') { openMastil(); return true; }
      if (v === 'ajustes') { openSettings(); return true; }
      if (v === 'cuenta') { setAccountOpen(true); return true; }
      if (v === 'peticiones') { setRequestsOpen(true); return true; }
      if (v === 'setlists') { setFavoritesOnly(false); setTab('setlists'); toList(); return true; }
      const reto = /^reto-mastil-([a-z0-9]+)$/.exec(v);
      if (reto) {
        if (weeklyState(store.readScores(), new Date()).done['mastil:' + reto[1]]) { toast(tr.tx('Esta prueba ya está superada')); return true; }
        openMastil({ style: reto[1], chords: true, goal: GOAL }); return true;
      }
      // El Salto ya no existe: sus pasos (Camino, rutina, reto semanal) se practican en el Mástil con ese mismo ritmo.
      const playRhythm = (p: RhythmPractice, goal: string, difficulty?: Difficulty) => {
        const seq = p.chords.length ? p.chords : ['C'];
        openMastil({ style: registerRhythmStyle(p), chords: true, bpm: p.bpm, difficulty, song: { title: p.name, chords: seq.filter((c, i) => seq.indexOf(c) === i), sequence: seq }, goal });
      };
      const dd = /^reto-dosdedos-([a-z0-9]+)$/.exec(v);
      if (dd || v === 'reto-eco') {
        setPercStart({ game: dd ? 'dosmanos' : 'eco', ref: dd ? dd[1]! : '', goal: 'Reto semanal: termina la partida con un 70% de precisión' });
        openTool(dd ? 'dosmanos' : 'eco'); return true;
      }
      const salto = /^(ritmo|reto)-salto-([a-z0-9]+)$/.exec(v);
      if (salto) {
        if (salto[1] === 'reto' && weeklyState(store.readScores(), new Date()).done['salto:' + salto[2]]) { toast(tr.tx('Esta prueba ya está superada')); return true; }
        const r = rhythmForSaltoRef(salto[2]!); if (!r) return true;
        playRhythm(practiceFromRhythm(r, tr.tx(r.name)), GOAL); return true;
      }
      const ritmo = /^ritmo-mastil-([a-z0-9]+)$/.exec(v);
      if (ritmo) {
        // Desde Ritmos: el ritmo elegido (con su variación, progresión y velocidad) se entrena tal cual en el Mástil.
        const r = RHYTHM_LIBRARY.find((x) => x.id === ritmo[1]); if (!r) return true;
        const p = takeRhythmPractice();
        if (p && p.id === r.id) {
          const seq = p.chords.length ? p.chords : ['C'];
          openMastil({ style: registerRhythmStyle(p), chords: true, bpm: p.bpm, song: { title: p.name, chords: seq.filter((c, i) => seq.indexOf(c) === i), sequence: seq }, goal: 'Toca el ritmo con tu guitarra siguiendo las flechas de cada nota' });
        } else if (r.mastil) openMastil({ style: r.mastil, chords: true });
        return true;
      }
      const camino = /^camino-(\d+)$/.exec(v);
      if (camino) {
        const n = PATH_NODES[Number(camino[1])];
        if (n?.type === 'eco' || n?.type === 'dosmanos') { setPercStart({ game: n.type, ref: n.ref, goal: 'Meta: termina la partida con un 70% de precisión' }); openTool(n.type); return true; }
        if (n?.type === 'salto') { const r = rhythmForSaltoRef(n.ref); if (r) playRhythm(practiceFromRhythm(r, tr.tx(r.name)), GOAL, (n.diff || 'normal') as Difficulty); return true; }
        if (n?.type !== 'mastil') return false;
        openMastil({ style: n.ref, chords: true, difficulty: (n.diff || 'normal') as Difficulty, goal: GOAL }); return true;
      }
      const t = SLUG_TOOL[v]; if (!t) return false; openTool(t); return true;
    });
    return () => setNativeViews(null);
  }, [openTool, openLearn, openMastil, closeWins, store, toast, tr]);

  useEffect(() => {
    const onPop = () => {
      // Una entrada de una página que ya se cerró (por ejemplo, al abrir una canción desde ella) se salta.
      if (winInHistory() && !winOpen.current) { window.history.back(); return; }
      if (!winInHistory()) closeWins();
      setSongId(readSongFromHistory()); setTool(readToolFromHistory()); setLearn(readLearnFromHistory()); setHub(readHubFromHistory()); setSettingsOpen(settingsInHistory());
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const openSong = useCallback((id: string | number, versionId?: string) => {
    setOpenVersion(versionId);
    if (readSongFromHistory() === String(id)) return; // ya está abierta: solo cambia la versión
    recordOpened(id);
    pushView({ trasteo: 'song', id }, urlForSong(id));
    setSongId(String(id)); setHub(null); setLearn(null); setTool(null);
  }, [recordOpened]); // eslint-disable-line react-hooks/exhaustive-deps

  // Título de la pestaña (y para buscadores): el de la canción abierta.
  useEffect(() => {
    const base = 'Trasteo — Acordes, cancionero y estudio de guitarra';
    const s = songId ? songs.find((x) => String(x.id) === songId) : undefined;
    document.title = s ? `${s.title}${s.artist ? ` — ${s.artist}` : ''} · Acordes | Trasteo` : base;
  }, [songId, songs]);

  const bootSongDone = useRef(false);
  useEffect(() => {
    if (!bootSongSlug || bootSongDone.current || !songs.length) return;
    const s = findSongBySlug(songs, bootSongSlug);
    if (!s) return;
    bootSongDone.current = true;
    openSong(s.id);
  }, [songs, openSong]);

  const back = useCallback(() => {
    if (readSongFromHistory()) window.history.back();
    else setSongId(null);
  }, []);

  const catalogIds = useMemo(() => new Set(songs.map((s) => String(s.id))), [songs]);
  const ctxSetlist = ctx ? setlists.find((s) => s.id === ctx.setlistId) : undefined;

  const openFromSetlist = useCallback((setlistId: string, id: string | number) => {
    setCtx({ setlistId, gig: false });
    openSong(id);
  }, [openSong]);

  const startGig = useCallback((setlistId: string) => {
    const ids = playableIds(setlists.find((s) => s.id === setlistId), catalogIds);
    if (!ids.length) { toast(tr.tx('Añade canciones a este setlist para empezar el bolo')); return; }
    setCtx({ setlistId, gig: true });
    setFullscreen(true);
    openSong(ids[0]!);
  }, [setlists, catalogIds, openSong, toast, tr]);

  // Al volver a la lista se pierde el contexto de setlist (como en la app actual).
  useEffect(() => { setSetlistTarget(null); if (!songId) { setCtx(null); setFullscreen(false); } }, [songId]);

  // Modo Bolo sincronizado (setlists de grupo): al pasar de canción se avisa al grupo por Realtime (broadcast) y,
  // si sigues al grupo, cambias de canción con ellos (gigSyncChannelFor / gigSyncBroadcast de la clásica).
  // Estadísticas anónimas de uso (Panel de administración).
  useEffect(() => { trackVisit(); }, []);
  useEffect(() => { if (songId) { track('song', songId); } }, [songId]);
  useEffect(() => { if (tool) track('tool', tool); }, [tool]);
  useEffect(() => { if (learn) track('learn', learn); }, [learn]);
  useEffect(() => { if (panel) track('panel', panel); }, [panel]);
  useEffect(() => { if (ctx?.gig) track('gig'); }, [ctx?.gig]);
  useEffect(() => { if (tab === 'setlists') track('setlists'); }, [tab]);
  useEffect(() => { if (composerOpen) track('composer'); }, [composerOpen]);
  useEffect(() => { if (createOpen) track('create_song'); }, [createOpen]);
  useEffect(() => { if (requestsOpen) track('requests'); }, [requestsOpen]);
  const [followGroup, setFollowGroup] = useState(true);
  const gigRid = ctx?.gig ? ctxSetlist?.shared?.remoteId ?? null : null;
  const gigChan = useRef<ReturnType<ReturnType<typeof getSupabase>['channel']> | null>(null);
  const followRef = useRef(followGroup); followRef.current = followGroup;
  const songsRefApp = useRef(songs); songsRefApp.current = songs;
  useEffect(() => {
    if (!gigRid || !auth?.user) return;
    const sb = getSupabase();
    const ch = sb.channel('gig-' + gigRid, { config: { broadcast: { self: false } } });
    ch.on('broadcast', { event: 'song' }, ({ payload }) => {
      const p = payload as { songId?: string | number; by?: string } | undefined;
      if (!p?.songId || !followRef.current) return;
      const song = songsRefApp.current.find((s) => String(s.id) === String(p.songId));
      if (!song) return;
      replaceView({ trasteo: 'song', id: p.songId }, urlForSong(p.songId));
      setSongId(String(p.songId)); window.scrollTo(0, 0);
      if (p.by) toast(`${p.by} → ${song.title}`);
    }).subscribe();
    gigChan.current = ch;
    return () => { gigChan.current = null; void sb.removeChannel(ch); };
  }, [gigRid, auth?.user, toast]);

  const gigIds = ctx?.gig ? playableIds(ctxSetlist, catalogIds) : [];
  const gigPos = songId ? gigIds.findIndex((id) => String(id) === songId) : -1;
  const gig = ctx?.gig && ctxSetlist && gigPos >= 0 ? {
    name: ctxSetlist.name, pos: gigPos, total: gigIds.length,
    step: (d: number) => {
      const next = gigIds[gigPos + d];
      if (next == null) return;
      recordOpened(next);
      replaceView({ trasteo: 'song', id: next }, urlForSong(next));
      setSongId(String(next));
      try { void gigChan.current?.send({ type: 'broadcast', event: 'song', payload: { songId: next, by: auth?.user ? sharedName(auth.user.name) : 'Un miembro' } }); } catch { /* sin conexión */ }
    },
    group: gigRid ? { follow: followGroup, toggle: () => { const v = !followGroup; setFollowGroup(v); toast(tr.tx(v ? 'Sigues al grupo: cambiarás de canción con ellos' : 'Vas por libre en este bolo')); } } : undefined,
    exit: () => { setFullscreen(false); setTab('setlists'); setActiveSetlistId(ctxSetlist.id); back(); },
  } : null;

  // «Practicar» una tarea de clase (startClassTask de la clásica). El Salto ya no existe: los ritmos se practican en el Mástil.
  const { addSong } = useLibrary();
  const [classShift, setClassShift] = useState<{ id: string; shift: number } | null>(null);
  const practiceClassTask = useCallback((a: ClassTask) => {
    const p = (a.payload || {}) as Record<string, unknown>;
    const diff = (['easy', 'normal', 'hard', 'master'] as const).includes(p.difficulty as MastilDifficulty) ? p.difficulty as MastilDifficulty : undefined;
    const bpm = Number(p.bpm) || undefined;
    if (a.kind === 'song') {
      const id = p.id as string | number | undefined;
      if (id == null) return;
      if (!songs.some((s) => String(s.id) === String(id)) && p.content) addSong({ id, slug: '', url: '', title: String(p.title || 'Canción'), artist: String(p.artist || ''), submittedBy: '', submittedById: null, key: String(p.key || 'C'), content: String(p.content), tags: ['clase'], versions: [{ id: 'v-1', label: 'De la clase', key: String(p.key || 'C'), content: String(p.content), votes: {} }] });
      else if (!songs.some((s) => String(s.id) === String(id))) { toast(tr.tx('No encuentro esa canción')); return; }
      openSong(id);
      setClassShift(p.transpose ? { id: String(id), shift: Number(p.transpose) } : null);
    } else if (a.kind === 'rhythm') {
      const r = rhythmForSaltoRef(String(p.pattern || ''));
      if (r) { const pr = practiceFromRhythm(r, tr.tx(r.name)); const seq = pr.chords.length ? pr.chords : ['C']; openMastil({ style: registerRhythmStyle(pr), chords: true, difficulty: diff, bpm: bpm ?? pr.bpm, song: { title: pr.name, chords: seq.filter((c, i) => seq.indexOf(c) === i), sequence: seq } }); }
      else openMastil({ difficulty: diff, bpm });
    } else openMastil({ style: String(p.style || 'pop'), difficulty: diff, bpm });
    if (a.note) setTimeout(() => toast(String(a.note)), 600);
  }, [songs, addSong, openSong, openMastil, toast, tr]);

  // Enlaces que antes abría la clásica: ?trasteo_share=… (canción o setlist compartido) y ?cancion=<ruta>.
  const { status: libStatus, keepLocalSongs, updateSetlists } = useLibrary();
  const linkDone = useRef(false);
  useEffect(() => {
    if (linkDone.current || libStatus.kind === 'loading') return;
    linkDone.current = true;
    const q = new URLSearchParams(location.search);
    const token = q.get('trasteo_share'), slug = q.get('cancion');
    if (!token && !slug) return;
    q.delete('trasteo_share'); q.delete('cancion');
    try { history.replaceState(history.state, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); } catch { /* */ }
    if (slug) { const s = songBySlug(slug, songs); if (s) openSong(s.id); else toast(tr.tx('No encuentro esa canción')); return; }
    const data = decodeShareToken(token!);
    if (!data) { toast(tr.tx('El enlace compartido no es válido')); return; }
    const fresh: Song[] = [];
    const idOf = (item: SharedSongItem): string | number | null => {
      const found = findSharedSong(item, [...songs, ...fresh]); if (found) return found.id;
      const n = songFromShared(item); if (!n) return null; fresh.push(n); return n.id;
    };
    if (data.kind === 'song' && data.song) {
      const id = idOf(data.song as SharedSongItem);
      keepLocalSongs(fresh);
      if (id != null) { setTimeout(() => openSong(id), 0); toast(tr.tx(`Canción importada: ${String((data.song as SharedSongItem).title)}`)); }
    } else if (data.kind === 'setlist' && Array.isArray(data.songs)) {
      const ids = (data.songs as SharedSongItem[]).map(idOf).filter((x): x is string | number => x != null);
      keepLocalSongs(fresh);
      const name = String(data.setlistName || 'Setlist compartido').slice(0, 40);
      updateSetlists((cur) => [{ id: 'sl-' + Date.now(), name, songIds: ids, songMeta: {} }, ...cur]);
      toast(tr.tx(`Setlist importado: ${name}`));
    }
  }, [libStatus.kind, songs, keepLocalSongs, updateSetlists, openSong, toast, tr]);

  const nav: ListNav = { tab, setTab, activeSetlistId, setActiveSetlistId, openFromSetlist, startGig, addToSetlist: setSetlistTarget, favoritesOnly, setFavoritesOnly };

  // ---------- Menús (pestañas del móvil y menú lateral) ----------
  const syncView = () => { setSongId(readSongFromHistory()); setTool(readToolFromHistory()); setLearn(readLearnFromHistory()); setHub(readHubFromHistory()); };
  const toList = () => {
    setSettingsOpen(false); closeWins();
    if (winInHistory()) window.history.replaceState({ ...window.history.state, m: undefined }, '');
    const d = histDepth();
    if (d) window.history.go(-d);
    else { if (window.history.state) window.history.replaceState(null, '', basePath()); syncView(); }
    window.scrollTo({ top: 0 });
  };
  // Un menú sustituye a la pantalla abierta: «Atrás» no acumula las idas y venidas entre pestañas.
  const toSection = (st: ViewState, slug: string) => {
    setSettingsOpen(false); closeWins();
    try { (histDepth() ? replaceView : pushView)(st, `${basePath()}?vista=${slug}`); } catch { /* sin historial */ }
    syncView(); window.scrollTo({ top: 0 });
  };
  const navSongs = () => { setFavoritesOnly(false); setTab('all'); toList(); };
  const navFavs = () => { setFavoritesOnly(true); setTab('all'); toList(); };
  const navSetlists = () => { setFavoritesOnly(false); setTab('setlists'); toList(); };
  const navLearn = () => toSection({ trasteo: 'view', id: 'lessons', tab: 'path' }, 'aprende-path');
  const navHub = (h: Hub) => toSection({ trasteo: 'hub', id: h }, HUB_SLUG[h]);

  const inGame = tool === 'mastil' || tool === 'eco' || tool === 'dosmanos' || tool === 'notas';
  const immersive = kids || inGame;
  const navKey: NavKey = win ?? (settingsOpen ? 'settings' : learn ? 'learn' : tool === 'tuner' ? 'tuner' : tool === 'scales' ? 'scales' : hub ?? (favoritesOnly ? 'favs' : tab === 'setlists' ? 'setlists' : 'songs'));

  return (
    <div id="app-shell" className={`w-full min-h-screen flex flex-col relative ${immersive ? 'lt-immersive max-w-md lg:max-w-6xl xl:max-w-7xl bg-[#FFFDF9] shadow-sm border-x border-[#E6DEC8] mx-auto' : 'lt-shell'}`}>
      {tool === 'tuner' ? (
        <TunerView onBack={closeTool} />
      ) : tool === 'mastil' ? (
        <MastilView key={mastil ? 'm' : 'b'} onBack={closeTool} {...(mastil ?? { ...mastilSong(), start: null })} />
      ) : tool === 'scales' ? (
        <ScalesView onBack={closeTool} />
      ) : tool === 'eco' ? (
        <EcoView onBack={closeTool} />
      ) : tool === 'dosmanos' ? (
        <DosManosView onBack={closeTool} />
      ) : tool === 'notas' ? (
        <FretNotesView onBack={closeTool} />
      ) : kids ? (
        <KidsHome onOpenGame={(g: KidsGame) => {
          if (g === 'notas') setFretNotesPreset({ mode: 'name', range: 'open', strings: [0, 1, 2, 3, 4, 5], naturals: true });
          if (g === 'eco') setPercStart({ game: 'eco', ref: 'facil', bpm: 70 });
          if (g === 'dosmanos') setPercStart({ game: 'dosmanos', ref: TWO_LANE_PRESETS[0]!.id, bpm: 70 });
          openTool(g === 'tuner' ? 'tuner' : g);
        }} />
      ) : song ? (
        <SongView key={`${song.id}|${openVersion ?? ''}`} song={song} onBack={back} initialVersionId={openVersion} onNewVersion={openCreate}
          initialTranspose={ctxSetlist ? songTranspose(ctxSetlist, song.id) : classShift?.id === String(song.id) ? classShift.shift : 0}
          gig={gig} onAddToSetlist={setSetlistTarget} fullscreen={fullscreen} setFullscreen={setFullscreen} onOpenAccount={() => setAccountOpen(true)} />
      ) : hub ? (
        <HubPage hub={hub} onSettings={openSettings} onAccount={() => setAccountOpen(true)} onRequests={() => openRequests()} onCreateSong={() => openCreate()} />
      ) : (
        <ListView onOpenSong={openSong} onCreateSong={() => openCreate()} onAddMissing={(title) => openCreate({ ...EMPTY_DRAFT, title })} onOpenRequests={(q) => openRequests(q)} nav={nav} />
      )}
      <MainNav tabsHidden={immersive || fullscreen || !!gig || (!!song && !tool && !learn && !settingsOpen && !win)} sideHidden={immersive || fullscreen || !!gig} current={navKey}
        onSongs={navSongs} onFavs={navFavs} onSetlists={navSetlists} onLearn={navLearn} onHub={navHub} onSettings={() => { closeWins(); openSettings(); }} onAccount={() => setAccountOpen(true)} onRequests={() => openRequests()} />
      <AddToSetlistModal song={setlistTarget} onClose={() => setSetlistTarget(null)} />
      <SettingsModal open={settingsOpen} onClose={closeSettings} />
      <NewPasswordModal tx={tr.tx} />
      {proReason !== null && <ProModal reason={proReason} onClose={() => setProReason(null)} onSignIn={() => { setSettingsOpen(false); setAccountOpen(true); }} tr={tr} toast={toast} />}
      <AuthModal open={accountOpen} onClose={() => setAccountOpen(false)} />
      <WelcomePopup />
      <SongInvite signedIn={!!auth?.user} onUpload={() => openCreate()}
        ready={openedSong && libStatus.kind !== 'loading' && !kids && !tool && !hub && !songId && !bootSongSlug && !learn && !panel && !settingsOpen && !accountOpen && !createOpen && !requestsOpen && !weekOpen && !profile && !composerOpen && !legalBoot && proReason === null && !setlistTarget} />
      <CreateSongModal open={createOpen} prefill={createPrefill} onClose={() => setCreateOpen(false)} onReopen={() => setCreateOpen(true)}
        onPublished={(id, versionId) => openSong(id, versionId)} pendingRequest={pendingRequest} onRequestDone={() => setPendingRequest(null)} />
      <RequestsModal open={requestsOpen} prefillTitle={requestPrefill} onClose={() => setRequestsOpen(false)} onOpenSong={(id) => openSong(id)} onOpenAccount={() => setAccountOpen(true)}
        onFulfil={(r) => openCreate({ ...EMPTY_DRAFT, title: r.title, artist: r.artist }, r)} />
      {legalBoot && <LegalModal initial={legalBoot} onClose={() => { setLegalBoot(null); if (/\/(privacidad|condiciones|aviso-legal)\/?$/.test(window.location.pathname)) window.history.replaceState(null, '', import.meta.env.BASE_URL || '/'); }} />}
      <WeekModal open={weekOpen && !!auth?.user} onClose={() => setWeekOpen(false)} onOpenSong={(id) => openSong(id)} />
      <PlayableModal open={panel === 'playable'} onClose={() => setPanel(null)} onOpenSong={openSong} />
      {composerOpen && <ComposerModal key={composerKey} onClose={() => setComposerOpen(false)} onToSong={(x) => { setComposerOpen(false); openCreate({ ...EMPTY_DRAFT, title: x.title, content: x.content, key: x.key }); }} />}
      {profile && <ProfileModal target={profile} onClose={() => setProfile(null)} onOpenSong={(id) => openSong(id)} onPractice={practiceClassTask} onSignIn={() => setAccountOpen(true)} />}
      <ChordExplorerModal open={panel === 'dictionary'} openTab={dictTab} onClose={() => setPanel(null)} />
      <MetronomeModal open={panel === 'metronome'} onClose={() => setPanel(null)} />
      <ChordMapModal open={panel === 'chordmap'} onClose={() => setPanel(null)} onCompose={() => { setPanel(null); setComposerKey((k) => k + 1); setComposerOpen(true); }} />
      <LessonsModal tab={learn} nested={!!song || !!hub} onTab={openLearn} onClose={closeLearn}
        onOpenArpeggios={() => {
          // Arpegios: se cierra Aprende y se abre el diccionario en esa pestaña (setLearnTab('arpeggios')).
          // Desde los botones de Aprende, el diccionario se abre encima y al cerrarlo se sigue donde se estaba.
          if (learn === 'arpeggios') {
            setTimeout(() => { if (readLearnFromHistory()) replaceView({ trasteo: 'list', m: 'win' }, basePath()); setLearn(null); setDictTab('arpeggios'); setPanel('dictionary'); }, 0);
            return;
          }
          setDictTab('arpeggios'); setPanel('dictionary');
        }} />
      <Toast />
    </div>
  );
}

export function App() {
  return (
    <PrefsProvider>
      <AuthProvider>
        <LibraryProvider>
          <Shell />
        </LibraryProvider>
      </AuthProvider>
    </PrefsProvider>
  );
}
