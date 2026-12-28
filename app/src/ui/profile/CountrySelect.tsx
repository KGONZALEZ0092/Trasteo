// Desplegable de país (perfil, registro y filtro del ranking).
import { useMemo } from 'react';
import { countryOptions, flag } from '../../features/profile/countries';

export function CountrySelect({ id, value, onChange, lang, tx, className, emptyLabel = 'Sin indicar' }: { id: string; value: string; onChange(v: string): void; lang: string; tx(s: string): string; className?: string; emptyLabel?: string }) {
  const opts = useMemo(() => countryOptions(lang), [lang]);
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={className} aria-label={tx('País')}>
      <option value="">{tx(emptyLabel)}</option>
      {opts.map((o) => <option key={o.code} value={o.code}>{flag(o.code)} {o.name}</option>)}
    </select>
  );
}
