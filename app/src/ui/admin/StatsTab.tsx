// Pestaña «Estadísticas» del panel de administración: qué se usa más (contadores anónimos por día).
import { useEffect, useMemo, useState } from 'react';
import { listUsage, type UsageRow } from '../../data/admin';
import type { Song } from '../../data/types';
import { fetchRequests, type SongRequest } from '../../data/requests';
import { getSupabase } from '../../data/supabase';

const NAMES: Record<string, string> = {
  'tool:tuner': 'Afinador', 'tool:scales': 'Escalas y círculo de quintas', 'tool:mastil': 'Héroe del Mástil', 'tool:eco': 'Eco rítmico', 'tool:dosmanos': 'Dos manos',
  'learn:path': 'Aprende · Camino', 'learn:theory': 'Aprende · Teoría', 'learn:rhythms': 'Aprende · Ritmos', 'learn:changes': 'Aprende · Cambios', 'learn:ear': 'Aprende · Oído', 'learn:arpeggios': 'Aprende · Arpegios',
  'panel:dictionary': 'Diccionario de acordes', 'panel:playable': '¿Qué puedo tocar?',
  band: 'Banda (en canción)', follow: 'Seguir letra', gig: 'Modo Bolo', setlists: 'Setlists', composer: 'Componer', create_song: 'Subir canción', requests: 'Peticiones', song: 'Canciones abiertas',
};
const DAYS = [7, 30, 90];

export function StatsTab({ tx, songs }: { tx(s: string): string; songs: Song[] }) {
  const [days, setDays] = useState(7);
  const [rows, setRows] = useState<UsageRow[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [reqs, setReqs] = useState<SongRequest[] | null>(null);
  useEffect(() => { void fetchRequests(getSupabase(), null).then((r) => setReqs(r.ok ? r.value.rows.filter((x) => !x.fulfilled_at).slice(0, 10) : [])); }, []);
  useEffect(() => { setRows(null); setErr(null); void listUsage(days).then((r) => { if (Array.isArray(r)) setRows(r); else setErr(r.error); }); }, [days]);

  const data = useMemo(() => {
    if (!rows) return null;
    const features = new Map<string, number>(); const songCount = new Map<string, number>(); const visits = new Map<string, number>();
    for (const r of rows) {
      if (r.event === 'visit') { visits.set(r.day, (visits.get(r.day) ?? 0) + r.count); continue; }
      if (r.event === 'song') songCount.set(r.key, (songCount.get(r.key) ?? 0) + r.count);
      const id = r.event === 'tool' || r.event === 'learn' || r.event === 'panel' ? `${r.event}:${r.key}` : r.event;
      features.set(id, (features.get(id) ?? 0) + r.count);
    }
    const sort = (m: Map<string, number>) => [...m.entries()].sort((a, b) => b[1] - a[1]);
    const dayList: [string, number][] = [];
    for (let i = days - 1; i >= 0; i--) { const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10); dayList.push([d, visits.get(d) ?? 0]); }
    return { features: sort(features), songs: sort(songCount).slice(0, 15), days: dayList, totalVisits: dayList.reduce((a, [, n]) => a + n, 0) };
  }, [rows, days]);
  const songName = (id: string) => { const s = songs.find((x) => String(x.id) === id); return s ? `${s.title} · ${s.artist}` : `#${id}`; };

  const Bars = ({ list, name }: { list: [string, number][]; name(k: string): string }) => {
    const max = Math.max(1, ...list.map(([, n]) => n));
    return <div className="space-y-1">{list.map(([k, n]) => (
      <div key={k} className="text-[11px]">
        <div className="flex justify-between gap-2"><span className="truncate text-stone-800">{name(k)}</span><span className="font-mono font-bold text-stone-900">{n}</span></div>
        <div className="h-1.5 rounded bg-stone-100"><div className="h-1.5 rounded bg-amber-500" style={{ width: `${(n / max) * 100}%` }} /></div>
      </div>))}</div>;
  };

  return (
    <div id="admin-stats" className="space-y-3">
      <div className="flex gap-1">{DAYS.map((d) => <button key={d} type="button" onClick={() => setDays(d)} className={`px-2 py-1 rounded-lg text-[11px] font-bold ${days === d ? 'bg-stone-900 text-white' : 'bg-stone-100 text-stone-600'}`}>{d} {tx('días')}</button>)}</div>
      {err && <div className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2 py-1.5">{tx('Error')}: {err}</div>}
      {!data && !err && <p className="text-xs text-stone-500">{tx('Cargando…')}</p>}
      {data && (<>
        <div className="bg-white border border-[#E6DEC8] rounded-xl p-2.5">
          <div className="text-[11px] font-extrabold uppercase tracking-wide text-stone-500 mb-1">{tx('Visitas por día')} · {data.totalVisits}</div>
          <div className="flex items-end gap-px h-16">{data.days.map(([d, n]) => { const max = Math.max(1, ...data.days.map(([, x]) => x)); return <div key={d} title={`${d}: ${n}`} className="flex-1 bg-amber-500/80 rounded-t" style={{ height: `${Math.max(2, (n / max) * 100)}%` }} />; })}</div>
          <div className="flex justify-between text-[10px] text-stone-400 mt-0.5"><span>{data.days[0]?.[0]}</span><span>{data.days[data.days.length - 1]?.[0]}</span></div>
        </div>
        <div className="bg-white border border-[#E6DEC8] rounded-xl p-2.5">
          <div className="text-[11px] font-extrabold uppercase tracking-wide text-stone-500 mb-1.5">{tx('Lo más usado')}</div>
          {data.features.length ? <Bars list={data.features} name={(k) => tx(NAMES[k] ?? k)} /> : <p className="text-xs text-stone-500">{tx('Todavía no hay datos.')}</p>}
        </div>
        <div className="bg-white border border-[#E6DEC8] rounded-xl p-2.5">
          <div className="text-[11px] font-extrabold uppercase tracking-wide text-stone-500 mb-1.5">{tx('Canciones más abiertas')}</div>
          {data.songs.length ? <Bars list={data.songs} name={songName} /> : <p className="text-xs text-stone-500">{tx('Todavía no hay datos.')}</p>}
        </div>
        <div id="admin-top-requests" className="bg-white border border-[#E6DEC8] rounded-xl p-2.5">
          <div className="text-[11px] font-extrabold uppercase tracking-wide text-stone-500 mb-1.5">{tx('Canciones más pedidas')}</div>
          {reqs && reqs.length ? <Bars list={reqs.map((r) => [`${r.title} · ${r.artist}`, Number(r.votes) || 1] as [string, number])} name={(k) => k} />
            : <p className="text-xs text-stone-500">{reqs ? tx('No hay peticiones pendientes.') : tx('Cargando…')}</p>}
        </div>
        <p className="text-[10px] text-stone-400">{tx('Datos anónimos: solo se cuenta cuántas veces se usa cada parte, sin saber quién.')}</p>
      </>)}
    </div>
  );
}
