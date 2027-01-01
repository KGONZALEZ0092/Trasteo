// Tarjeta para compartir el resultado de un juego (formato historia, 1080×1920): se dibuja en un lienzo y se comparte
// como imagen (o se descarga si el navegador no puede compartir archivos).
import { useState } from 'react';
import { appBase } from '../../features/song/songUrl';

export interface CardData {
  game: string;        // «Héroe del Mástil»
  subtitle?: string;   // ritmo o patrón
  big: string;         // nota (S, A…) o puntos
  bigLabel?: string;   // «puntos»
  stars?: number;      // 0-3
  stats: string;       // «92 % · racha 41»
  cta: string;         // «¿Me superas?»
  footer: string;      // «Juega gratis en trasteo.app»
}

const loadImg = (src: string) => new Promise<HTMLImageElement | null>((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });

export async function drawCard(d: CardData): Promise<HTMLCanvasElement> {
  const W = 1080, H = 1920, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d')!;
  // Letra del logo (Syne 800, licencia OFL) incluida en la app: así la imagen sale igual aunque no cargue Google Fonts.
  try { const f = new FontFace('TrasteoLogo', `url(${appBase()}fonts/syne-800.woff2)`, { weight: '800' }); document.fonts.add(await f.load()); } catch { /* letra del sistema */ }
  try { await Promise.all(['800 60px Inter', '600 44px Inter'].map((f) => document.fonts.load(f))); } catch { /* fuentes del sistema */ }
  const bg = x.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#2E3238'); bg.addColorStop(1, '#22252A');
  x.fillStyle = bg; x.fillRect(0, 0, W, H);
  const glow = x.createRadialGradient(W / 2, 820, 40, W / 2, 820, 700); glow.addColorStop(0, 'rgba(245,158,11,0.35)'); glow.addColorStop(1, 'rgba(245,158,11,0)');
  x.fillStyle = glow; x.fillRect(0, 0, W, H);
  x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  // Logo
  const icon = await loadImg(`${appBase()}icons/icon-512.png`);
  if (icon) { x.save(); x.shadowColor = 'rgba(251,191,36,0.55)'; x.shadowBlur = 40; x.drawImage(icon, W / 2 - 90, 150, 180, 180); x.restore(); }
  x.save(); x.translate(W / 2, 470); x.scale(0.76, 1);
  // Igual que el logo de la cabecera: Syne 800, letras juntas (-0.11em), estrechado al 76 % y degradado ámbar con brillo blanco.
  const lg = x.createLinearGradient(-330, 0, 330, 0);
  [[0, '#f59e0b'], [0.22, '#fde68a'], [0.36, '#ffffff'], [0.55, '#fbbf24'], [0.78, '#fcd34d'], [1, '#d97706']].forEach(([o, c]) => lg.addColorStop(o as number, c as string));
  x.font = '800 136px TrasteoLogo, Syne, sans-serif'; (x as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '-15px'; x.fillStyle = lg; x.shadowColor = 'rgba(245,158,11,0.45)'; x.shadowBlur = 24;
  x.fillText('TRASTEO', 0, 0); x.restore();
  // Juego
  x.fillStyle = '#ffffff'; x.font = '800 72px Inter, system-ui, sans-serif'; x.fillText(d.game, W / 2, 640);
  if (d.subtitle) { x.fillStyle = '#a1a1aa'; x.font = '600 46px Inter, system-ui, sans-serif'; x.fillText(d.subtitle.length > 34 ? d.subtitle.slice(0, 33) + '…' : d.subtitle, W / 2, 715); }
  // Resultado
  const isGrade = d.big.length <= 2;
  x.save(); x.shadowColor = 'rgba(251,191,36,0.8)'; x.shadowBlur = 60; x.fillStyle = isGrade ? '#fcd34d' : '#34d399';
  x.font = `800 ${isGrade ? 400 : 230}px Inter, system-ui, sans-serif`; x.fillText(d.big, W / 2, isGrade ? 1110 : 1010); x.restore();
  if (d.bigLabel) { x.fillStyle = '#d4d4d8'; x.font = '700 56px Inter, system-ui, sans-serif'; x.fillText(d.bigLabel, W / 2, 1090); }
  let y = 1230;
  if (typeof d.stars === 'number') {
    x.font = '120px system-ui, sans-serif';
    for (let i = 0; i < 3; i++) { x.fillStyle = i < d.stars ? '#fbbf24' : '#3f3f46'; x.fillText('★', W / 2 + (i - 1) * 150, y + 20); }
    y += 120;
  }
  x.fillStyle = '#e4e4e7'; x.font = '600 50px Inter, system-ui, sans-serif'; x.fillText(d.stats, W / 2, y + 40);
  x.fillStyle = '#f59e0b'; x.font = '800 96px Inter, system-ui, sans-serif'; x.fillText(d.cta, W / 2, 1560);
  // Pie (por encima de la zona de respuesta de las historias)
  x.fillStyle = 'rgba(245,158,11,0.15)'; const fw = 760; x.beginPath(); x.roundRect(W / 2 - fw / 2, 1630, fw, 110, 55); x.fill();
  x.strokeStyle = 'rgba(245,158,11,0.7)'; x.lineWidth = 3; x.stroke();
  x.fillStyle = '#fde68a'; x.font = '700 50px Inter, system-ui, sans-serif'; x.fillText(d.footer, W / 2, 1702);
  return c;
}

/** Comparte la tarjeta (menú de compartir del móvil) o la descarga. Devuelve lo que ha pasado. */
export async function shareCard(d: CardData, text: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const c = await drawCard(d);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
  if (!blob) return 'cancelled';
  const file = new File([blob], 'trasteo-resultado.png', { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?(d: ShareData): boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try { await nav.share({ files: [file], text }); return 'shared'; } catch (e) { if ((e as { name?: string })?.name === 'AbortError') return 'cancelled'; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'trasteo-resultado.png';
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return 'downloaded';
}

/** Botón «Compartir imagen» para la pantalla de resultado de un juego. */
export function ShareCardButton({ data, text, tx, toast, className }: { data: CardData; text: string; tx(s: string): string; toast(s: string): void; className?: string }) {
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try { const r = await shareCard(data, text); if (r === 'downloaded') toast(tx('Imagen guardada: súbela a tus historias')); }
    catch { toast(tx('No se pudo crear la imagen')); }
    finally { setBusy(false); }
  };
  return (
    <button type="button" id="share-card" onClick={() => void go()} disabled={busy} className={className ?? 'flex-1 py-2 rounded-xl bg-gradient-to-r from-fuchsia-600 to-amber-500 hover:brightness-110 text-white font-extrabold text-xs disabled:opacity-60'}>
      <i className="fa-brands fa-instagram mr-1.5" aria-hidden="true"></i>{busy ? tx('Creando…') : tx('Compartir en historias')}
    </button>
  );
}
