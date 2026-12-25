// Logotipo y nombre de la cabecera: misma estructura y clases que la app actual (index.html, #header-brand-group).
export function BrandMark() {
  return (
    <span className="relative inline-flex items-center gap-1.5 min-w-0 shrink-0">
      <span className="w-9 h-9 rounded-xl bg-zinc-950 border border-amber-400/60 shadow-[0_0_16px_rgb(var(--ac-400)/0.6)] flex items-center justify-center shrink-0 overflow-hidden" title="Trasteo">
        <svg viewBox="0 0 64 64" className="w-8 h-8" aria-hidden="true">
          <rect x="1" y="1" width="62" height="62" rx="14" fill="#09090B" />
          <g className="lg-a" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="32" cy="32" r="20" strokeWidth="3.2" />
            <circle cx="32" cy="32" r="14.5" strokeWidth="2" className="lg-b" />
            {[23.5, 26.9, 30.3, 33.7, 37.1, 40.5].map((x) => (
              <line key={x} x1={x} y1="3" x2={x} y2="61" strokeWidth="1.7" className="lg-c" />
            ))}
          </g>
        </svg>
      </span>
      <h1 className="brand-title brand-calm text-[19px] font-extrabold uppercase leading-none whitespace-nowrap">Trasteo</h1>
    </span>
  );
}
