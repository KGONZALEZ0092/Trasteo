// Pestaña «Usuarios» del panel de administración: cuántas cuentas hay y quién se ha registrado últimamente.
import { useEffect, useState } from 'react';
import { userStats, type AdminUserStats } from '../../data/admin';

const fmt = (iso: string | null) => {
  if (!iso) return '—';
  const d = new Date(iso); if (isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
};

export function UsersTab({ tx }: { tx(s: string): string }) {
  const [data, setData] = useState<AdminUserStats | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [limit, setLimit] = useState(50);
  useEffect(() => {
    let off = false;
    void userStats(limit).then((r) => { if (off) return; if ('error' in r) setErr(r.error); else { setErr(null); setData(r); } });
    return () => { off = true; };
  }, [limit]);
  if (err) return <div id="admin-users-error" className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2 py-1.5">{tx('Error')}: {err}{/admin_user_stats/.test(err) ? ` · ${tx('Falta ejecutar en Supabase el archivo 20261231120000_admin_usuarios.sql.')}` : ''}</div>;
  if (!data) return <p className="text-xs text-stone-500">{tx('Cargando…')}</p>;
  const tiles: [string, number][] = [[tx('Cuentas'), data.total], [tx('Correo confirmado'), data.confirmed], [tx('Hoy'), data.today], [tx('Últimos 7 días'), data.week], [tx('Últimos 30 días'), data.month], [tx('Activos (7 días)'), data.active7]];
  return (
    <div id="admin-users" className="space-y-2">
      <div className="grid grid-cols-3 gap-1.5">
        {tiles.map(([label, n]) => (
          <div key={label} className="rounded-xl border border-stone-200 bg-white px-2 py-1.5">
            <div className="text-lg font-extrabold text-stone-900 leading-tight">{n}</div>
            <div className="text-[10px] font-bold text-stone-500 leading-tight">{label}</div>
          </div>
        ))}
      </div>
      <h4 className="text-[11px] font-extrabold uppercase tracking-wide text-stone-500 pt-1">{tx('Últimos registros')} ({data.recent.length})</h4>
      {!data.recent.length && <p className="text-xs text-stone-500">{tx('Todavía no hay cuentas registradas.')}</p>}
      <ul className="space-y-1">
        {data.recent.map((u, i) => (
          <li key={i} className="rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-xs flex items-center gap-2">
            <i className={`${u.provider === 'google' ? 'fa-brands fa-google text-sky-600' : 'fa-solid fa-envelope text-stone-400'} w-4 text-center`} aria-hidden="true"></i>
            <div className="min-w-0 flex-1">
              <div className="font-bold text-stone-800 truncate">{u.name} <span className="font-normal text-stone-400">{u.email}</span></div>
              <div className="text-[10px] text-stone-500">{tx('Alta')}: {fmt(u.createdAt)} · {tx('Último acceso')}: {fmt(u.lastSignIn)}</div>
            </div>
            {u.confirmed
              ? <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-1.5 py-0.5 shrink-0">{tx('Confirmado')}</span>
              : <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5 shrink-0">{tx('Sin confirmar')}</span>}
          </li>
        ))}
      </ul>
      {data.recent.length >= limit && limit < 500 && <button type="button" onClick={() => setLimit((l) => Math.min(500, l + 100))} className="w-full py-1.5 rounded-lg bg-stone-100 text-xs font-bold text-stone-700">{tx('Ver más')}</button>}
    </div>
  );
}
