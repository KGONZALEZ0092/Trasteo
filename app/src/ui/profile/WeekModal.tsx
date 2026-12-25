// Ventana «Mi semana»: el resumen de los últimos 7 días y una imagen para compartir (WhatsApp, Instagram…).
import { useMemo, useState } from 'react';
import { weekSummary, isoWeekTag, type WeekSummary } from '../../features/progress/weekSummary';
import { useLibrary } from '../../state/library';
import { usePrefs } from '../../state/prefs';
import { Modal } from '../Modal';

const DOW = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];

function drawCard(sum: WeekSummary, tx: (s: string) => string): HTMLCanvasElement {
  const W = 1080, H = 1350; const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#1c1917'); bg.addColorStop(1, '#0c0a09'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(W * 0.8, 160, 20, W * 0.8, 160, 520); glow.addColorStop(0, 'rgba(245,158,11,0.35)'); glow.addColorStop(1, 'rgba(245,158,11,0)'); g.fillStyle = glow; g.fillRect(0, 0, W, H);
  const font = (w: number, px: number) => `${w} ${px}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  g.fillStyle = '#f59e0b'; g.font = font(900, 64); g.fillText('TRASTEO', 80, 140);
  g.fillStyle = '#e7e5e4'; g.font = font(700, 44); g.fillText(tx('Mi semana con la guitarra'), 80, 210);
  g.fillStyle = '#fbbf24'; g.font = font(900, 220); g.fillText(String(sum.minutes), 80, 450);
  const mw = g.measureText(String(sum.minutes)).width;
  g.fillStyle = '#d6d3d1'; g.font = font(700, 56); g.fillText(tx('minutos'), 100 + mw, 450);
  g.font = font(600, 38); g.fillStyle = '#a8a29e';
  g.fillText(`${sum.daysPracticed}/7 ${tx('días tocando')}${sum.streak > 1 ? ` · 🔥 ${tx('racha de')} ${sum.streak}` : ''}`, 80, 520);
  // Barras de los 7 días
  const max = Math.max(10, ...sum.days.map((d) => d.min)); const bx = 80, by = 900, bh = 300, bw = 110, gap = 30;
  sum.days.forEach((d, i) => {
    const h = Math.max(6, bh * d.min / max); const x = bx + i * (bw + gap);
    g.fillStyle = d.min ? '#f59e0b' : '#44403c'; g.beginPath(); if (g.roundRect) g.roundRect(x, by - h, bw, h, 18); else g.rect(x, by - h, bw, h); g.fill();
    g.fillStyle = '#a8a29e'; g.font = font(700, 34); g.textAlign = 'center'; g.fillText(DOW[new Date(d.key + 'T12:00').getDay()]!, x + bw / 2, by + 50); g.textAlign = 'left';
  });
  // Datos
  const lines: string[] = [];
  if (sum.bestAcc) lines.push(`🎯 ${tx('Mejor precisión en juegos')}: ${sum.bestAcc}%`);
  if (sum.earPct != null) lines.push(`👂 ${tx('Oído')}: ${sum.earPct}% ${tx('de aciertos')}`);
  if (sum.songs[0]) lines.push(`🎵 ${sum.songs[0].title}`);
  g.fillStyle = '#e7e5e4'; g.font = font(700, 42); lines.slice(0, 3).forEach((l, i) => g.fillText(l.length > 40 ? l.slice(0, 39) + '…' : l, 80, 1060 + i * 70));
  g.fillStyle = '#78716c'; g.font = font(600, 32); g.fillText('kgonzalez0092.github.io/Trasteo', 80, H - 70);
  return c;
}

export function WeekModal({ open, onClose, onOpenSong }: { open: boolean; onClose(): void; onOpenSong(id: string): void }) {
  const { tr, toast, store } = usePrefs();
  const { tx } = tr;
  const { songs, stats } = useLibrary();
  const [busy, setBusy] = useState(false);
  const sum = useMemo(() => (open ? weekSummary(store.readScores(), stats, songs) : null), [open, stats, songs, store]);
  if (!open || !sum) return null;
  const diff = sum.minutes - sum.prevMinutes;
  const max = Math.max(10, ...sum.days.map((d) => d.min));

  const share = async () => {
    setBusy(true);
    try {
      store.writeScores({ ...store.readScores(), weekSummarySeen: isoWeekTag() });
      const blob = await new Promise<Blob | null>((r) => drawCard(sum, tx).toBlob(r, 'image/png'));
      if (!blob) throw new Error('no image');
      const file = new File([blob], 'trasteo-mi-semana.png', { type: 'image/png' });
      const text = `${tx('Esta semana he tocado la guitarra')} ${sum.minutes} ${tx('minutos con Trasteo')} 🎸`;
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text }); }
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast(tx('Imagen descargada')); }
    } catch (e) { if ((e as Error)?.name !== 'AbortError') toast(tx('No se pudo crear la imagen')); }
    setBusy(false);
  };

  return (
    <Modal open={open} onClose={() => { store.writeScores({ ...store.readScores(), weekSummarySeen: isoWeekTag() }); onClose(); }} labelledBy="week-title" panelClassName="bg-[#FFFDF9] rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto p-4 shadow-2xl">
      <div id="week-modal" className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 id="week-title" className="text-base font-extrabold text-stone-900"><i className="fa-solid fa-chart-column text-amber-600 mr-1.5" aria-hidden="true"></i>{tx('Mi semana')}</h3>
            <p className="text-[11px] text-stone-500">{tx('Tus últimos 7 días tocando')}</p>
          </div>
          <button type="button" onClick={onClose} className="w-8 h-8 rounded-lg bg-stone-100 text-stone-700 text-xs" aria-label={tx('Cerrar')}><i className="fa-solid fa-xmark" aria-hidden="true"></i></button>
        </div>
        <div className="rounded-xl bg-stone-900 text-white p-3">
          <div className="flex items-end gap-2"><span id="week-minutes" className="text-4xl font-extrabold text-amber-400 leading-none">{sum.minutes}</span><span className="text-sm font-bold text-stone-300">{tx('minutos')}</span>
            {sum.prevMinutes > 0 && <span className={`ml-auto text-[11px] font-bold ${diff >= 0 ? 'text-emerald-400' : 'text-rose-300'}`}>{diff >= 0 ? '▲' : '▼'} {Math.abs(diff)} {tx('vs. semana anterior')}</span>}
          </div>
          <div className="text-[11px] text-stone-400 mt-1">{sum.daysPracticed}/7 {tx('días tocando')}{sum.streak > 1 ? ` · 🔥 ${tx('racha de')} ${sum.streak}` : ''}</div>
          <div className="flex items-end gap-1.5 h-20 mt-3" aria-hidden="true">
            {sum.days.map((d) => (
              <div key={d.key} className="flex-1 flex flex-col items-center gap-1">
                <div className={`w-full rounded ${d.min ? 'bg-amber-500' : 'bg-stone-700'}`} style={{ height: `${Math.max(4, 64 * d.min / max)}px` }} title={`${d.min} min`} />
                <span className="text-[10px] text-stone-400">{DOW[new Date(d.key + 'T12:00').getDay()]}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="rounded-xl bg-white border border-[#E6DEC8] p-2"><div className="text-lg font-extrabold text-stone-900">{sum.bestAcc ? `${sum.bestAcc}%` : '—'}</div><div className="text-[10px] text-stone-500">{tx('Mejor precisión en juegos')}</div></div>
          <div className="rounded-xl bg-white border border-[#E6DEC8] p-2"><div className="text-lg font-extrabold text-stone-900">{sum.earPct != null ? `${sum.earPct}%` : '—'}</div><div className="text-[10px] text-stone-500">{tx('Oído')} {sum.earCount ? `(${sum.earCount})` : ''}</div></div>
          <div className="rounded-xl bg-white border border-[#E6DEC8] p-2"><div className="text-lg font-extrabold text-stone-900">{sum.songCount}</div><div className="text-[10px] text-stone-500">{tx('Canciones abiertas')}</div></div>
          <div className="rounded-xl bg-white border border-[#E6DEC8] p-2"><div className="text-lg font-extrabold text-stone-900">{sum.maxBpm || '—'}</div><div className="text-[10px] text-stone-500">{tx('Tempo máximo (BPM)')}</div></div>
        </div>
        {sum.songs.length > 0 && (
          <div>
            <div className="text-[11px] font-extrabold uppercase text-stone-500 mb-1">{tx('Lo último que has tocado')}</div>
            {sum.songs.map((s) => (
              <button key={s.id} type="button" onClick={() => { onClose(); onOpenSong(s.id); }} className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-stone-100 text-sm"><span className="font-bold text-stone-800">{s.title}</span> <span className="text-stone-500 text-xs">· {s.artist}</span></button>
            ))}
          </div>
        )}
        {sum.minutes === 0 && <p className="text-xs text-stone-500">{tx('Esta semana aún no hay práctica registrada. ¡Toca un rato y vuelve!')}</p>}
        <button type="button" id="week-share" disabled={busy || sum.minutes === 0} onClick={() => void share()} className="w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-sm font-extrabold flex items-center justify-center gap-2">
          <i className="fa-solid fa-share-nodes" aria-hidden="true"></i>{tx('Compartir imagen')}
        </button>
      </div>
    </Modal>
  );
}
