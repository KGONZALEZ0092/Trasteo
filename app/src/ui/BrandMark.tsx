// Logotipo y nombre de la cabecera: misma estructura y clases que la app actual (index.html, #header-brand-group).
/** Las seis cuerdas, de la más gruesa a la más fina: posición y grosor. */
const STRINGS = [[21, 2.5], [25.4, 2.2], [29.8, 1.9], [34.2, 1.6], [38.6, 1.3], [43, 1.1]] as const;

export function BrandMark() {
  return (
    <span className="relative inline-flex items-center gap-1.5 min-w-0 shrink-0">
      <span className="w-9 h-9 rounded-xl bg-[#2A2D33] shadow-[0_0_16px_rgb(var(--ac-400)/0.6)] flex items-center justify-center shrink-0 overflow-hidden" title="Trasteo">
        <svg viewBox="0 0 64 64" className="w-8 h-8" aria-hidden="true">
          <g fill="none" strokeLinecap="round">
            <g className="lg-a"><circle cx="32" cy="32" r="20" strokeWidth="4" />{STRINGS.map(([x, w]) => <line key={x} x1={x} y1="6" x2={x} y2="58" strokeWidth={w} />)}</g>
            <circle cx="32" cy="32" r="20" strokeWidth="1.3" className="lg-c" />
          </g>
        </svg>
      </span>
      <h1 className="brand-title brand-calm text-[19px] font-extrabold uppercase leading-none whitespace-nowrap">Trasteo</h1>
    </span>
  );
}
