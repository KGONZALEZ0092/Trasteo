import { useCallback, useEffect, useState } from 'react';
import { LibraryProvider, useLibrary } from './state/library';
import { PrefsProvider } from './state/prefs';
import { ListView } from './ui/list/ListView';
import { SettingsModal } from './ui/settings/SettingsModal';
import { SongView } from './ui/song/SongView';
import { Toast } from './ui/Toast';

// Navegación como en la app actual: al abrir una canción se añade una entrada al historial
// ({ trasteo: 'song', id }), así el botón «Atrás» del móvil vuelve a la lista.
function readSongFromHistory(): string | null {
  const st = (window.history.state ?? {}) as { trasteo?: string; id?: string | number };
  return st.trasteo === 'song' && st.id != null ? String(st.id) : null;
}

function Shell() {
  const { songs, recordOpened } = useLibrary();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [songId, setSongId] = useState<string | null>(readSongFromHistory);
  const song = songId ? songs.find((s) => String(s.id) === songId) : undefined;

  useEffect(() => {
    const onPop = () => setSongId(readSongFromHistory());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const openSong = useCallback((id: string | number) => {
    recordOpened(id);
    window.history.pushState({ trasteo: 'song', id }, '');
    setSongId(String(id));
  }, [recordOpened]);

  const back = useCallback(() => {
    if (readSongFromHistory()) window.history.back();
    else setSongId(null);
  }, []);

  return (
    <div id="app-shell" className="w-full max-w-md lg:max-w-6xl min-h-screen bg-[#FFFDF9] flex flex-col relative shadow-sm border-x border-[#E6DEC8] mx-auto">
      {song ? (
        <SongView key={String(song.id)} song={song} onBack={back} />
      ) : (
        <ListView onOpenSong={openSong} onOpenSettings={() => setSettingsOpen(true)} />
      )}
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <Toast />
    </div>
  );
}

export function App() {
  return (
    <PrefsProvider>
      <LibraryProvider>
        <Shell />
      </LibraryProvider>
    </PrefsProvider>
  );
}
