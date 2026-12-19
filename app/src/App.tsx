import { useState } from 'react';
import { PrefsProvider, usePrefs } from './state/prefs';
import { BrandMark } from './ui/BrandMark';
import { SettingsModal } from './ui/settings/SettingsModal';
import { Toast } from './ui/Toast';

// Vista previa de la Fase 1. Solo se muestran controles que ya funcionan; la app completa sigue en la
// dirección de siempre.
function Shell() {
  const { tr, saveFailed } = usePrefs();
  const [settingsOpen, setSettingsOpen] = useState(false);
  // Dirección de la app actual: por defecto la carpeta superior (/Trasteo/); se puede fijar al compilar.
  const currentApp = import.meta.env.VITE_LEGACY_APP_URL || new URL('../', window.location.href).href;
  return (
    <div className="w-full min-h-screen flex flex-col">
      <header className="app-bar relative z-20 bg-black text-white border-b border-zinc-800 px-3 lg:px-6 py-2">
        <div className="flex items-center justify-between gap-2">
          <BrandMark />
          {/* En la app actual este botón solo se ve en escritorio y en el móvil se llega por el menú «Más»;
              hasta trasladar ese menú, aquí se muestra en todos los tamaños. */}
          <button type="button" onClick={() => setSettingsOpen(true)}
            className="flex w-7 h-7 rounded-lg bg-zinc-900 hover:bg-zinc-800 active:scale-95 items-center justify-center text-zinc-100 border border-zinc-700 transition text-xs"
            title={tr.t('settings')} aria-label={tr.t('settings')}>
            <i className="fa-solid fa-gear text-amber-300" aria-hidden="true"></i>
          </button>
        </div>
      </header>
      <main className="flex-1 px-4 py-8 lg:px-6 max-w-2xl w-full mx-auto">
        <div className="bg-white border border-[#EFE9DC] rounded-2xl p-5">
          <h2 className="font-extrabold text-lg text-stone-900">Trasteo 3.0 · vista previa técnica</h2>
          <p className="mt-2 text-sm text-stone-600 leading-relaxed">
            Aquí se está construyendo la nueva versión de Trasteo. Las funciones se trasladan una a una hasta igualar a
            la versión actual. Ya funciona <strong>Ajustes</strong> (botón del engranaje): idioma, instrumento, notación,
            tamaños de texto, fuente, modo zurdos, modo oscuro, seguir el sistema, manos libres y tema de color. Se
            guardan en el mismo sitio que la app actual, así que los verás también allí.
          </p>
          {saveFailed && (
            <p role="alert" className="mt-3 text-xs font-semibold text-red-700">
              Este navegador no deja guardar los ajustes (modo privado o almacenamiento lleno): se perderán al cerrar.
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-sm font-bold">
              <i className="fa-solid fa-gear text-amber-300" aria-hidden="true"></i>
              {tr.t('settings')}
            </button>
            <a href={currentApp} className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold">
              <i className="fa-solid fa-guitar" aria-hidden="true"></i>
              Abrir Trasteo
            </a>
          </div>
        </div>
      </main>
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <Toast />
    </div>
  );
}

export function App() {
  return (
    <PrefsProvider>
      <Shell />
    </PrefsProvider>
  );
}
