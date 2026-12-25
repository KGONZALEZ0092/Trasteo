// «Tocar con micro» dentro de la canción: el micrófono escucha y el acorde que toca se ilumina; al sonar, se marca en
// verde y se pasa al siguiente (la letra se desplaza sola). Tocar un acorde de la letra salta a ese punto.
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { ensureAudio } from '../../audio/synth';
import { micSource } from '../../audio/micInput';
import { normalizeChordInput } from '../../features/contrib/chordEditor';
import { SongFollower } from '../../features/song/songFollow';
import { micAvailable } from '../../features/tuner/mic';
import { transposeChord, formatChordDisplay } from '../../music/notes';
import { track } from '../../features/analytics/usage';
import { usePrefs } from '../../state/prefs';

export function MicFollowPanel({ contentRef, capo, onClose }: { contentRef: RefObject<HTMLElement | null>; capo: number; onClose(): void }) {
  const { tr, toast, prefs } = usePrefs();
  const { tx } = tr;
  const [running, setRunning] = useState(false);
  const [idx, setIdx] = useState(0);
  const [done, setDone] = useState<Set<number>>(new Set());
  const [level, setLevel] = useState(0);
  const [heard, setHeard] = useState<{ label: string; ok: boolean } | null>(null);
  const [total, setTotal] = useState(0);
  const follower = useRef<SongFollower | null>(null);
  const tokens = useRef<HTMLElement[]>([]);
  const chordsRef = useRef<string[]>([]);
  const show = (c: string) => formatChordDisplay(c, prefs.notation);

  /** Acordes de la letra en orden (lo que suena: forma + cejilla). */
  const collect = useCallback(() => {
    const els = Array.from(contentRef.current?.querySelectorAll<HTMLElement>('.chord-token') ?? []).filter((el) => normalizeChordInput(el.dataset.ch || ''));
    tokens.current = els;
    chordsRef.current = els.map((el) => transposeChord(normalizeChordInput(el.dataset.ch || '')!, capo));
    setTotal(els.length);
    if (follower.current) follower.current.chords = chordsRef.current;
  }, [contentRef, capo]);

  const stop = useCallback(() => { follower.current?.stop(); follower.current = null; setRunning(false); setLevel(0); }, []);
  useEffect(() => () => stop(), [stop]);

  // Marcas en la letra (se repiten en cada render: la letra se vuelve a pintar al transponer).
  useEffect(() => {
    collect();
    tokens.current.forEach((el, i) => { el.classList.toggle('mic-now', running && i === idx); el.classList.toggle('mic-done', done.has(i)); });
    return () => { tokens.current.forEach((el) => el.classList.remove('mic-now', 'mic-done')); };
  });
  useEffect(() => { if (running) tokens.current[idx]?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, [idx, running]);

  // Tocar un acorde de la letra mientras escucha: empezar desde ahí.
  useEffect(() => {
    const root = contentRef.current;
    if (!root || !running) return;
    const onClick = (e: MouseEvent) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('.chord-token');
      const i = el ? tokens.current.indexOf(el) : -1;
      if (i < 0) return;
      e.stopPropagation(); e.preventDefault();
      setIdx(i); if (follower.current) follower.current.idx = i;
    };
    root.addEventListener('click', onClick, true);
    return () => root.removeEventListener('click', onClick, true);
  }, [contentRef, running]);

  const advance = useCallback((from: number, hit = true) => {
    const n = from + 1;
    if (hit) setDone((d) => new Set(d).add(from));
    setIdx(n); if (follower.current) follower.current.idx = n;
    if (n >= chordsRef.current.length) {
      setDone((d) => { toast(`🎉 ${tx('¡Canción completa!')} ${d.size}/${chordsRef.current.length} ${tx('acordes')}`); return d; });
      stop();
    }
  }, [stop, toast, tx]);

  const start = async () => {
    if (!micAvailable()) { toast(tx('Tu navegador no permite usar el micrófono')); return; }
    collect();
    if (!chordsRef.current.length) { toast(tx('Esta canción no tiene acordes')); return; }
    const c = ensureAudio(); if (!c) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      const startIdx = idx >= chordsRef.current.length ? 0 : idx;
      if (startIdx === 0) setDone(new Set());
      setIdx(startIdx);
      follower.current = new SongFollower(c, stream, micSource(c, stream), chordsRef.current, {
        matched: (i) => advance(i),
        heard: (label, ok) => setHeard({ label, ok }),
        level: setLevel,
      });
      follower.current.idx = startIdx;
      setRunning(true); track('tool', 'micsong');
    } catch { toast(tx('No se pudo abrir el micrófono')); }
  };

  const cur = chordsRef.current[idx];
  const next = chordsRef.current.slice(idx + 1).find((c) => c !== cur);
  const pct = total ? Math.round(done.size / total * 100) : 0;

  return (
    <div id="mic-follow-panel" className="rounded-xl border border-sky-300 bg-sky-50 p-2.5 text-stone-800">
      <div className="flex items-center gap-2">
        <i className="fa-solid fa-microphone text-sky-600" aria-hidden="true"></i>
        <span className="text-xs font-extrabold flex-1">{tx('Tocar con micro')}</span>
        <button type="button" onClick={() => { stop(); onClose(); }} className="w-6 h-6 rounded-lg bg-white text-stone-600 text-[11px]" aria-label={tx('Cerrar')}><i className="fa-solid fa-xmark" aria-hidden="true"></i></button>
      </div>
      {!running ? (
        <div className="mt-2 space-y-2">
          <p className="text-[11px] text-stone-600 leading-snug">{tx('Toca la canción: cada acorde que suene bien se marca en verde y la letra avanza sola. Si te pierdes, toca un acorde de la letra para seguir desde ahí.')}</p>
          <p className="text-[10px] text-stone-500 leading-snug">{tx('Mejor sin la Banda ni música sonando: el micro solo debe oír tu guitarra.')}</p>
          <button type="button" id="mic-follow-start" onClick={() => void start()} className="w-full py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5">
            <i className="fa-solid fa-play" aria-hidden="true"></i>{done.size && idx < total ? tx('Seguir') : tx('Empezar')}
          </button>
        </div>
      ) : (
        <div className="mt-2">
          <div className="flex items-center gap-3">
            <div className="text-center">
              <div className="text-[10px] uppercase font-bold text-stone-500">{tx('Toca')}</div>
              <div id="mic-follow-now" className="text-2xl font-extrabold text-sky-700 font-mono leading-tight">{cur ? show(cur) : '—'}</div>
            </div>
            {next && <div className="text-center opacity-60"><div className="text-[10px] uppercase font-bold text-stone-500">{tx('Después')}</div><div className="text-lg font-extrabold font-mono">{show(next)}</div></div>}
            <div className="flex-1 min-w-0">
              <div className="h-1.5 rounded bg-white overflow-hidden" aria-label={tx('Nivel del micrófono')}><div className={`h-full ${level > 85 ? 'bg-rose-500' : 'bg-sky-500'}`} style={{ width: `${Math.min(100, level)}%` }} /></div>
              <div className="text-[10px] text-stone-500 mt-1 truncate">{heard ? <>{tx('Oído')}: <b className={heard.ok ? 'text-emerald-700' : 'text-rose-600'}>{show(heard.label)}</b></> : tx('Escuchando…')}</div>
              <div className="text-[10px] text-stone-500">{done.size}/{total} · {pct}%</div>
            </div>
          </div>
          <div className="flex gap-1.5 mt-2">
            <button type="button" id="mic-follow-skip" onClick={() => advance(idx, false)} className="flex-1 py-1.5 rounded-lg bg-white border border-sky-200 text-sky-800 text-[11px] font-bold"><i className="fa-solid fa-forward mr-1" aria-hidden="true"></i>{tx('Saltar acorde')}</button>
            <button type="button" onClick={stop} className="flex-1 py-1.5 rounded-lg bg-rose-600 text-white text-[11px] font-bold"><i className="fa-solid fa-stop mr-1" aria-hidden="true"></i>{tx('Parar')}</button>
          </div>
        </div>
      )}
    </div>
  );
}
