// Insignia desbloqueada: traslado fiel de showBadgeUnlock / nextBadgeUnlock / playBadgeChime de index.html
// (medalla con confeti a pantalla completa; se cierra al tocar o a los 5,2 s). Los estilos están en legacy.css.
import { ensureAudio } from '../audio/synth';
import { accentHex } from '../music/diagram';
import type { Achievement } from '../features/learn/learn';

type Overlay = HTMLDivElement & { _t?: number };
const queue: Achievement[] = [];
let showing = false;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

function playBadgeChime(): void {
  try {
    const ctx = ensureAudio(); if (!ctx) return;
    const t0 = ctx.currentTime + 0.05;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle'; o.frequency.value = f;
      const t = t0 + i * 0.09;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 1);
    });
  } catch { /* sin audio */ }
}

export function showBadgeUnlock(list: Achievement[], tx: (s: string) => string = (s) => s): void {
  queue.push(...list);
  if (!showing) next(tx);
}

function next(tx: (s: string) => string): void {
  const a = queue.shift();
  if (!a) { showing = false; return; }
  showing = true;
  const gold = !!a.founder;
  const c1 = gold ? '#FDE68A' : accentHex(300), c2 = gold ? '#F59E0B' : accentHex(500);
  let ov = document.getElementById('badge-unlock-overlay') as Overlay | null;
  if (!ov) { ov = document.createElement('div') as Overlay; ov.id = 'badge-unlock-overlay'; document.body.appendChild(ov); }
  const o = ov;
  o.className = 'badge-ov';
  o.style.setProperty('--b1', c1); o.style.setProperty('--b2', c2);
  const confetti = Array.from({ length: 28 }, (_, i) => {
    const ang = (i / 28) * Math.PI * 2 + Math.random() * 0.3;
    const dist = 120 + Math.random() * 110;
    const colors = [c1, c2, '#FFFFFF', '#34D399', '#FB7185', '#60A5FA'];
    return `<span class="badge-conf" style="--dx:${(Math.cos(ang) * dist).toFixed(0)}px;--dy:${(Math.sin(ang) * dist).toFixed(0)}px;--r:${Math.round(Math.random() * 540 - 270)}deg;background:${colors[i % colors.length]};animation-delay:${(0.25 + Math.random() * 0.15).toFixed(2)}s"></span>`;
  }).join('');
  o.innerHTML = `
                <div class="badge-card" role="dialog" aria-label="${esc(tx('Insignia desbloqueada'))}">
                    <div class="badge-stage">
                        <div class="badge-rays"></div>
                        <div class="badge-ring"></div>
                        ${confetti}
                        <div class="badge-medal"><i class="fa-solid ${a.icon}"></i></div>
                    </div>
                    <div class="badge-kicker">${esc(tx('¡Insignia desbloqueada!'))}</div>
                    <div class="badge-name">${esc(tx(a.name))}</div>
                    <div class="badge-desc">${esc(tx(a.desc))}</div>
                    <button type="button" class="badge-btn">${esc(tx(queue.length ? 'Siguiente' : '¡Genial!'))}</button>
                </div>`;
  const close = () => {
    if (!o.classList.contains('badge-ov')) return;
    o.classList.add('badge-out');
    clearTimeout(o._t);
    setTimeout(() => { o.className = ''; o.innerHTML = ''; next(tx); }, 260);
  };
  o.onclick = close;
  o._t = window.setTimeout(close, 5200);
  playBadgeChime();
  try { navigator.vibrate?.([30, 40, 60]); } catch { /* sin vibración */ }
}
