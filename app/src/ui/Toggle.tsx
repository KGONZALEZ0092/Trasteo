// Interruptor con las mismas clases que updateSwitchUI() de la app actual.
export function Toggle({ on, onChange, label, dimmed = false }: { on: boolean; onChange(): void; label: string; dimmed?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onChange}
      className={`w-11 h-6 rounded-full ${on ? 'bg-amber-500' : 'bg-stone-300'} relative transition-colors shrink-0`}
      style={dimmed ? { opacity: 0.55 } : undefined}
    >
      <span
        className="w-5 h-5 rounded-full bg-white shadow-sm absolute top-0.5 left-0.5 transition-transform"
        style={{ transform: on ? 'translateX(20px)' : 'translateX(0px)' }}
      />
    </button>
  );
}
