import { BrandMark } from './ui/BrandMark';

// Vista previa técnica de la Fase 1. Aún no hay pantallas trasladadas: no se muestra ningún control
// que no funcione. La app completa sigue en la dirección de siempre.
export function App() {
  const currentApp = new URL('../', window.location.href).href;
  return (
    <div className="w-full min-h-screen flex flex-col">
      <header className="app-bar relative z-20 bg-black text-white border-b border-zinc-800 px-3 lg:px-6 py-2">
        <BrandMark />
      </header>
      <main className="flex-1 px-4 py-8 lg:px-6 max-w-2xl w-full mx-auto">
        <div className="bg-white border border-[#EFE9DC] rounded-2xl p-5">
          <h2 className="font-extrabold text-lg text-stone-900">Trasteo 3.0 · vista previa técnica</h2>
          <p className="mt-2 text-sm text-stone-600 leading-relaxed">
            Aquí se está construyendo la nueva versión de Trasteo. Todavía no tiene pantallas: las funciones se irán
            trasladando una a una hasta igualar a la versión actual.
          </p>
          <a href={currentApp} className="mt-4 inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold">
            <i className="fa-solid fa-guitar" aria-hidden="true"></i>
            Abrir Trasteo
          </a>
        </div>
      </main>
    </div>
  );
}
