// «Púa de neón»: animación de la mano derecha en Ritmos. Una púa cruza las seis cuerdas en el sentido de cada golpe.
const Y = [22, 40, 58, 76, 94, 112]; // de la 6ª cuerda (grave, arriba) a la 1ª
const CX = 600, TOP = 4, BOTTOM = 128, REST = 67;
const PICK = 'M0 22C-7 16-19 1-19-9C-19-18-10-21 0-21S19-18 19-9C19 1 7 16 0 22Z';

export function pickAnimSvg(id: string, tx: (s: string) => string): string {
  const strings = Y.map((y, i) => { const w = 3 - i * 0.38; return `<g class="pk-l" data-y="${y}"><line class="pk-g" x1="0" x2="1200" y1="${y}" y2="${y}" stroke-width="${w + 6}"/><line class="pk-s" x1="0" x2="1200" y1="${y}" y2="${y}" stroke-width="${w}"/></g>`; }).join('');
  return `<svg id="pick-${id}" class="pk" viewBox="0 -24 1200 182" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${tx('Animación de la mano derecha')}">${strings}
    <g style="transform: translate(${CX}px, ${REST}px)"><circle class="pk-r" r="44"/></g><rect class="pk-tr" x="${CX - 13}" y="${TOP}" width="26" height="${BOTTOM - TOP}" rx="13"/>
    <g class="pk-p" style="transform: translate(${CX}px, ${REST}px)"><circle class="pk-h" r="33" opacity=".12"/><circle class="pk-h" r="26" opacity=".2"/><path class="pk-b" d="${PICK}"/><text class="pk-t" y="0" text-anchor="middle" font-size="13"></text></g>
    <g class="pk-c" visibility="hidden" transform="translate(${CX + 102}, ${REST})"><rect x="-56" y="-24" width="112" height="48" rx="14"/><text class="pk-w" text-anchor="middle" y="-3" font-size="15"></text><text class="pk-f" text-anchor="middle" y="15" font-size="13"></text></g></svg>`;
}

const WORD: Record<string, string> = { D: 'Abajo', a: 'Abajo', p: 'Abajo', U: 'Arriba', u: 'Arriba', X: 'Golpe', P: 'Pulgar', R: 'Rasgueo', A: 'Abanico' };
const FINGER: Record<string, string> = { D: 'i/m', U: 'i', P: 'p', R: 'e-a-m-i', A: 'p-a-i', a: 'a', p: 'p', u: 'i' };
const pending = new WeakMap<Element, number[]>();

/** Mueve la púa de la tarjeta `id` según el golpe `ch` (D, U, X, P, R, A…), que dura `stepSec` segundos. */
export function animatePick(id: string, ch: string, stepSec: number, finger: string | null, tx: (s: string) => string): void {
  const svg = document.getElementById('pick-' + id);
  const pick = svg?.querySelector<SVGGElement>('.pk-p');
  if (!svg || !pick || !WORD[ch]) return;
  (pending.get(svg) ?? []).forEach((t) => clearTimeout(t));
  const timers: number[] = []; pending.set(svg, timers);
  const later = (ms: number, f: () => void) => { timers.push(window.setTimeout(f, ms)); };
  const lines = Array.from(svg.querySelectorAll<SVGGElement>('.pk-l'));
  lines.forEach((l) => l.classList.remove('on'));
  const move = (y: number, ms: number) => { pick.style.transition = ms ? `transform ${ms}ms cubic-bezier(.35,0,.4,1)` : 'none'; pick.style.transform = `translate(${CX}px, ${y}px)`; };
  const light = (i: number) => { const l = lines[i]; if (!l) return; l.classList.remove('on'); void l.getBoundingClientRect(); l.classList.add('on'); later(190, () => l.classList.remove('on')); };
  const trail = svg.querySelector<SVGRectElement>('.pk-tr')!;
  const sweep = (down: boolean, ms: number, n = 6) => {
    const from = down ? TOP : BOTTOM, to = down ? (n < 6 ? Y[n - 1]! + 8 : BOTTOM) : TOP;
    move(from, 0); void pick.getBoundingClientRect(); move(to, ms);
    for (let k = 0; k < n; k++) { const i = down ? k : 5 - k; later(ms * (Math.abs(Y[i]! - from) / Math.abs(to - from)), () => light(i)); }
    trail.setAttribute('y', String(Math.min(from, to))); trail.setAttribute('height', String(Math.abs(to - from)));
    trail.style.transition = 'none'; trail.style.opacity = '.4'; void trail.getBoundingClientRect(); trail.style.transition = `opacity ${ms + 160}ms ease-in`; trail.style.opacity = '0';
  };
  const dur = Math.max(70, Math.min(230, stepSec * 650));
  if (ch === 'X') {
    move(REST, 50);
    const ring = svg.querySelector('.pk-r')!; ring.classList.remove('on'); void ring.getBoundingClientRect(); ring.classList.add('on');
  } else if (ch === 'P') sweep(true, dur, 2);
  else if (ch === 'R' || ch === 'A') { const one = Math.max(45, Math.min(110, stepSec * 300)); sweep(true, one); later(one + 10, () => sweep(ch === 'R', one)); later(2 * (one + 10), () => sweep(true, one)); }
  else sweep(ch === 'D' || ch === 'a' || ch === 'p', dur);
  const f = finger || FINGER[ch] || '';
  svg.querySelector('.pk-t')!.textContent = ch === 'X' ? '✕' : f.length <= 3 ? f : '';
  svg.querySelector('.pk-w')!.textContent = tx(WORD[ch]!);
  svg.querySelector('.pk-f')!.textContent = f.length > 3 ? f : ({ D: '↓', a: '↓', p: '↓', P: '↓', U: '↑', u: '↑' } as Record<string, string>)[ch] ?? '';
  svg.querySelector('.pk-c')!.setAttribute('visibility', 'visible');
}

/** Al parar: la púa vuelve al centro y se apagan las cuerdas. */
export function resetPicks(): void {
  document.querySelectorAll<SVGSVGElement>('.pk').forEach((svg) => {
    (pending.get(svg) ?? []).forEach((t) => clearTimeout(t));
    svg.querySelectorAll('.pk-l, .pk-r').forEach((l) => l.classList.remove('on'));
    svg.querySelector('.pk-c')?.setAttribute('visibility', 'hidden');
    const p = svg.querySelector<SVGGElement>('.pk-p'); if (p) { p.style.transition = 'transform .2s'; p.style.transform = `translate(${CX}px, ${REST}px)`; }
    const t = svg.querySelector('.pk-t'); if (t) t.textContent = '';
  });
}
