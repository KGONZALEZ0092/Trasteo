import { useCallback, useEffect, useMemo, useState } from 'react';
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
import { SongView } from './ui/song/SongView';
import { Toast } from './ui/Toast';
import { BottomNav } from './ui/nav/BottomNav';
import { AuthProvider } from './state/auth';
import { AuthModal, WelcomePopup } from './ui/account/AuthModal';
import { CreateSongModal, EMPTY_DRAFT, type SongDraft } from './ui/contrib/CreateSongModal';
import { RequestsModal } from './ui/contrib/RequestsModal';
import type { SongRequest } from './data/requests';
import { useDailyCheckin } from './features/progress/useDailyCheckin';
import { useUsageMinutes } from './features/progress/usageMinutes';
import { useDailyReminder } from './features/progress/reminder';
import { setNativeViews, type LegacyView } from './ui/nav/legacy';
import { TunerView } from './ui/tools/TunerView';
import { ScalesView } from './ui/tools/ScalesView';
import { ChordExplorerModal, type Tab as ExplorerTab } from './ui/tools/ChordExplorerModal';
import { LessonsModal, type LearnTab } from './ui/learn/LessonsModal';
import { PlayableModal } from './ui/discover/PlayableModal';

// Navegación como en la app actual: al abrir una canción se añade una entrada al historial
// ({ trasteo: 'song', id }), así el botón «Atrás» del móvil vuelve a la lista.
function readSongFromHistory(): string | null {
  const st = (window.history.state ?? {}) as { trasteo?: string; id?: string | number };
  return st.trasteo === 'song' && st.id != null ? String(st.id) : null;
}

// Pantallas de herramientas que ya tiene la v3, con su dirección (?vista=…), igual que en la app actual.
type Tool = 'tuner' | 'scales';
const TOOL_SLUG: Record<Tool, LegacyView> = { tuner: 'afinador', scales: 'escalas' };
const SLUG_TOOL: Partial<Record<LegacyView, Tool>> = { afinador: 'tuner', escalas: 'scales' };
function readToolFromHistory(): Tool | null {
  const st = (window.history.state ?? {}) as { trasteo?: string; id?: string };
  return st.trasteo === 'view' && st.id && st.id in TOOL_SLUG ? (st.id as Tool) : null;
}
const basePath = () => window.location.pathname;

// Al entrar con ?vista=afinador se abre esa pantalla encima de la lista, así «Atrás» vuelve a la lista.
function bootToolFromUrl(): void {
  const tool = SLUG_TOOL[new URLSearchParams(window.location.search).get('vista') as LegacyView];
  if (!tool || readToolFromHistory()) return;
  try {
    window.history.replaceState(null, '', basePath());
    window.history.pushState({ trasteo: 'view', id: tool }, '', `${basePath()}?vista=${TOOL_SLUG[tool]}`);
  } catch { /* sin historial */ }
}

// Ventanas de la v3 que se abren con ?vista=… (como en la app actual: se abren y la dirección vuelve a la de inicio).
type Panel = 'dictionary' | 'playable';
const SLUG_PANEL: Partial<Record<LegacyView, Panel>> = { diccionario: 'dictionary', tocar: 'playable' };
function bootPanelFromUrl(): Panel | null {
  const panel = SLUG_PANEL[new URLSearchParams(window.location.search).get('vista') as LegacyView];
  if (!panel) return null;
  try { window.history.replaceState(window.history.state, '', basePath()); } catch { /* sin historial */ }
  return panel;
}

// «Aprende» (openLessons de la app actual): se abre con su entrada en el historial (?vista=aprende-pestaña), así
// «Atrás» la cierra.
const NATIVE_LEARN: LearnTab[] = ['path', 'theory', 'rhythms', 'changes', 'ear', 'arpeggios'];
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
    window.history.pushState({ trasteo: 'view', id: 'lessons', tab: t }, '', `${basePath()}?vista=aprende-${t}`);
  } catch { /* sin historial */ }
  return t;
}

function Shell() {
  const { songs, recordOpened, setlists } = useLibrary();
  const { tr, toast, store } = usePrefs();
  const [tab, setTab] = useState<ListTab>('all');
  const [activeSetlistId, setActiveSetlistId] = useState<string | null>(null);
  const [setlistTarget, setSetlistTarget] = useState<Song | null>(null);
  // Contexto de apertura: desde qué setlist se abrió (para su tono) y si estamos en Modo Bolo.
  const [fullscreen, setFullscreen] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [ctx, setCtx] = useState<{ setlistId: string; gig: boolean } | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [createPrefill, setCreatePrefill] = useState<SongDraft>(EMPTY_DRAFT);
  // Versión con la que se abre la canción (la recién publicada); si no, la más votada.
  const [openVersion, setOpenVersion] = useState<string | undefined>(undefined);
  const [requestsOpen, setRequestsOpen] = useState(false);
  const [panel, setPanel] = useState<Panel | null>(bootPanelFromUrl);
  const [dictTab, setDictTab] = useState<ExplorerTab | undefined>(undefined);
  const [learn, setLearn] = useState<LearnTab | null>(bootLearnFromUrl);
  const openLearn = useCallback((t: LearnTab) => {
    const url = `${basePath()}?vista=aprende-${t}`;
    try {
      if (readLearnFromHistory()) window.history.replaceState({ trasteo: 'view', id: 'lessons', tab: t }, '', url);
      else window.history.pushState({ trasteo: 'view', id: 'lessons', tab: t }, '', url);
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
  const reminderToast = useCallback((m: string) => toast(tr.tx(m)), [toast, tr]);
  useDailyReminder(store, reminderToast);
  const [songId, setSongId] = useState<string | null>(readSongFromHistory);
  const song = songId ? songs.find((s) => String(s.id) === songId) : undefined;
  const [tool, setTool] = useState<Tool | null>(() => { bootToolFromUrl(); return readToolFromHistory(); });

  const openTool = useCallback((t: Tool) => {
    if (readToolFromHistory() === t) return;
    try { window.history.pushState({ trasteo: 'view', id: t }, '', `${basePath()}?vista=${TOOL_SLUG[t]}`); } catch { /* sin historial */ }
    setTool(t);
  }, []);
  const closeTool = useCallback(() => {
    if (readToolFromHistory()) window.history.back();
    else setTool(null);
  }, []);
  useEffect(() => {
    setNativeViews((v) => {
      const p = SLUG_PANEL[v];
      if (p) { setDictTab(undefined); setPanel(p); return true; }
      const lt = learnTabFromSlug(v);
      if (lt) { openLearn(lt); return true; }
      const t = SLUG_TOOL[v]; if (!t) return false; openTool(t); return true;
    });
    return () => setNativeViews(null);
  }, [openTool, openLearn]);

  useEffect(() => {
    const onPop = () => { setSongId(readSongFromHistory()); setTool(readToolFromHistory()); setLearn(readLearnFromHistory()); };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const openSong = useCallback((id: string | number, versionId?: string) => {
    setOpenVersion(versionId);
    if (readSongFromHistory() === String(id)) return; // ya está abierta: solo cambia la versión
    recordOpened(id);
    window.history.pushState({ trasteo: 'song', id }, '');
    setSongId(String(id));
  }, [recordOpened]);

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

  const gigIds = ctx?.gig ? playableIds(ctxSetlist, catalogIds) : [];
  const gigPos = songId ? gigIds.findIndex((id) => String(id) === songId) : -1;
  const gig = ctx?.gig && ctxSetlist && gigPos >= 0 ? {
    name: ctxSetlist.name, pos: gigPos, total: gigIds.length,
    step: (d: number) => {
      const next = gigIds[gigPos + d];
      if (next == null) return;
      recordOpened(next);
      window.history.replaceState({ trasteo: 'song', id: next }, '');
      setSongId(String(next));
    },
    exit: () => { setFullscreen(false); setTab('setlists'); setActiveSetlistId(ctxSetlist.id); back(); },
  } : null;

  const nav: ListNav = { tab, setTab, activeSetlistId, setActiveSetlistId, openFromSetlist, startGig, addToSetlist: setSetlistTarget, favoritesOnly, setFavoritesOnly };

  // Barra inferior (bnGo): «Canciones» quita el filtro de favoritas y vuelve a la lista; «Favoritos» lo alterna.
  const toList = () => { if (tool) closeTool(); else if (songId) back(); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const bnSongs = () => { setFavoritesOnly(false); toList(); };
  const bnFavs = () => { const on = !favoritesOnly; setFavoritesOnly(on); if (on) setTab('all'); toList(); };

  return (
    <div id="app-shell" className="w-full max-w-md lg:max-w-6xl min-h-screen bg-[#FFFDF9] flex flex-col relative shadow-sm border-x border-[#E6DEC8] mx-auto">
      {tool === 'tuner' ? (
        <TunerView onBack={closeTool} />
      ) : tool === 'scales' ? (
        <ScalesView onBack={closeTool} />
      ) : song ? (
        <SongView key={`${song.id}|${openVersion ?? ''}`} song={song} onBack={back} initialVersionId={openVersion} onNewVersion={openCreate}
          initialTranspose={ctxSetlist ? songTranspose(ctxSetlist, song.id) : 0}
          gig={gig} onAddToSetlist={setSetlistTarget} fullscreen={fullscreen} setFullscreen={setFullscreen} />
      ) : (
        <ListView onOpenSong={openSong} onOpenSettings={() => setSettingsOpen(true)} onOpenAccount={() => setAccountOpen(true)} onCreateSong={() => openCreate()} onOpenRequests={() => setRequestsOpen(true)} nav={nav} />
      )}
      <BottomNav hidden={fullscreen || !!gig} favoritesOnly={favoritesOnly} current={learn ? 'learn' : tool === 'tuner' ? 'tuner' : tool === 'scales' ? 'tools' : undefined} onSongs={bnSongs} onFavs={bnFavs} onSettings={() => setSettingsOpen(true)} onAccount={() => setAccountOpen(true)} onRequests={() => setRequestsOpen(true)} />
      <AddToSetlistModal song={setlistTarget} onClose={() => setSetlistTarget(null)} />
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <AuthModal open={accountOpen} onClose={() => setAccountOpen(false)} />
      <WelcomePopup />
      <CreateSongModal open={createOpen} prefill={createPrefill} onClose={() => setCreateOpen(false)} onReopen={() => setCreateOpen(true)}
        onPublished={(id, versionId) => openSong(id, versionId)} pendingRequest={pendingRequest} onRequestDone={() => setPendingRequest(null)} />
      <RequestsModal open={requestsOpen} onClose={() => setRequestsOpen(false)} onOpenSong={(id) => openSong(id)} onOpenAccount={() => setAccountOpen(true)}
        onFulfil={(r) => openCreate({ ...EMPTY_DRAFT, title: r.title, artist: r.artist }, r)} />
      <PlayableModal open={panel === 'playable'} onClose={() => setPanel(null)} onOpenSong={openSong} />
      <ChordExplorerModal open={panel === 'dictionary'} openTab={dictTab} onClose={() => setPanel(null)} />
      <LessonsModal tab={learn} onTab={openLearn} onClose={closeLearn}
        onOpenArpeggios={() => {
          // Arpegios: se cierra Aprende y se abre el diccionario en esa pestaña (setLearnTab('arpeggios')).
          if (readLearnFromHistory()) { try { window.history.replaceState(null, '', basePath()); } catch { /* sin historial */ } }
          setLearn(null); setDictTab('arpeggios'); setPanel('dictionary');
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
