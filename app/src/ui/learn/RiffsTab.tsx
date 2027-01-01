// Pestaña «Riffs» de Aprende: melodías de dominio público para aprender a puntear, con mástil iluminado nota a
// nota, tablatura, sonido de guitarra real, velocidad y repetición.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ensureAudio } from '../../audio/synth';
import { playStrumEvents, stopGuitar, type GuitarTone } from '../../audio/guitar';
import { RIFFS, midiToFreq, parseRiff, riffTabColumns, type RiffNote } from '../../features/learn/riffs';
import { usePrefs } from '../../state/prefs';
import { ToneSelect, savedTone, saveTone } from './guitarTones';
import { SpeedSlider } from './SpeedToggle';
import { micSource } from '../../audio/micInput';
import { detectPitchMPM } from '../../features/tuner/pitch';
import { HeadMic } from '../common/HeadMic';
import { RiffGame } from './RiffGame';

const OPEN = [40, 45, 50, 55, 59, 64];
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const LATIN = ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'];
const midisOf = (n: RiffNote | undefined) => (n ? n.pos.map((p) => OPEN[p.string]! + p.fret) : []);

function Fretboard({ notes, active, label }: { notes: RiffNote[]; active: number; label: string }) {
  const frets = notes.flatMap((n) => n.pos.map((p) => p.fret));
  const lo = Math.max(0, Math.min(...frets.filter((f) => f > 0), 99) - 1);
  const hi = Math.max(lo + 5, ...frets);
  const first = lo <= 1 ? 0 : lo;
  const count = hi - first + 1;
  const W = 360, H = 132, left = 44, top = 12, bottom = 24, fw = (W - left - 4) / count, sh = (H - top - bottom) / 5;
  const cur = notes[active]?.pos ?? [];
  const lit = (s: number) => cur.some((p) => p.string === s);
  const sy = (s: number) => top + (5 - s) * sh;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="fb w-full h-auto max-w-[620px] mx-auto block" role="img" aria-label={label}>
      <defs><linearGradient id="fb-neck" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3B4048" /><stop offset="1" stopColor="#2A2D33" /></linearGradient></defs>
      <rect x={left} y={top - 7} width={W - left - 4} height={H - top - bottom + 14} rx="7" fill="url(#fb-neck)" />
      {[3, 5, 7, 9].filter((f) => f > first && f <= hi).map((f) => <circle key={f} cx={left + (f - first - 0.5) * fw} cy={(top + H - bottom) / 2} r="4.5" className="fb-in" />)}
      {12 > first && 12 <= hi && [1.5, 3.5].map((k) => <circle key={k} cx={left + (11.5 - first) * fw} cy={top + k * sh} r="4.5" className="fb-in" />)}
      {Array.from({ length: count - 1 }, (_, i) => <line key={i} x1={left + (i + 1) * fw} x2={left + (i + 1) * fw} y1={top - 7} y2={H - bottom + 7} className="fb-fr" />)}
      {first === 0 && <rect x={left - 2} y={top - 7} width="4.5" height={H - top - bottom + 14} rx="2" className="fb-nut" />}
      {Array.from({ length: 6 }, (_, s) => <g key={s}>{lit(s) && <line x1={left} x2={W - 4} y1={sy(s)} y2={sy(s)} className="fb-glow" />}<line x1={left} x2={W - 4} y1={sy(s)} y2={sy(s)} className={lit(s) ? 'fb-st on' : 'fb-st'} strokeWidth={0.9 + (5 - s) * 0.28} /></g>)}
      {['E', 'A', 'D', 'G', 'B', 'e'].map((n, s) => <text key={n} x={9} y={sy(s) + 3.5} fontSize="10" textAnchor="middle" className={lit(s) ? 'fb-nm on' : 'fb-nm'}>{n}</text>)}
      {Array.from({ length: count }, (_, i) => first + i).filter((f) => f > first).map((f) => <text key={f} x={left + (f - first - 0.5) * fw} y={H - 3} fontSize="10" textAnchor="middle" className="fb-nm">{f}</text>)}
      {cur.map((p) => {
        const x = p.fret === 0 ? left - 17 : left + (p.fret - first - 0.5) * fw;
        return <g key={`${p.string}-${p.fret}`}><circle cx={x} cy={sy(p.string)} r="14" className="fb-h2" /><circle cx={x} cy={sy(p.string)} r="11.5" className="fb-h1" /><circle cx={x} cy={sy(p.string)} r="9" className="fb-nt" /><text x={x} y={sy(p.string) + 3.8} fontSize="10.5" textAnchor="middle" fontWeight="800" fill="#1c1917">{p.fret}</text></g>;
      })}
    </svg>
  );
}

export function RiffsTab() {
  const { tr, prefs, toast } = usePrefs();
  const { tx } = tr;
  const [id, setId] = useState(RIFFS[0]!.id);
  const [speed, setSpeed] = useState(0.8);
  const [loop, setLoop] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [active, setActive] = useState(-1);
  const [tone, setTone] = useState<GuitarTone>(() => { const t = savedTone(); return t === 'ukulele' ? 'flamenco' : t; });
  const timers = useRef<number[]>([]);
  const riff = RIFFS.find((r) => r.id === id)!;
  const notes = useMemo(() => parseRiff(riff.score), [riff]);
  const cols = useMemo(() => riffTabColumns(notes), [notes]);
  const tabBox = useRef<HTMLDivElement>(null);
  // La tablatura corre hacia la derecha siguiendo la nota que suena (queda a un tercio del ancho).
  useEffect(() => {
    const box = tabBox.current; if (!box) return;
    if (active < 0) { box.scrollTo({ left: 0, behavior: 'smooth' }); return; }
    const el = box.querySelector<HTMLElement>(`[data-col="${active}"]`); if (!el) return;
    box.scrollTo({ left: Math.max(0, el.offsetLeft - box.clientWidth / 3), behavior: 'smooth' });
  }, [active]);

  // ---- Tocar con mi guitarra: el micrófono escucha y, al acertar la nota, el diagrama pasa a la siguiente ----
  const [game, setGame] = useState(false);
  const [listen, setListen] = useState(false);
  const [heard, setHeard] = useState<number | null>(null);
  const mic = useRef<{ stream: MediaStream; an: AnalyserNode; buf: Float32Array; raf: number } | null>(null);
  const L = useRef({ idx: 0, hits: 0, locked: false, minRms: 1, done: 0 });
  const nn = (m: number) => (prefs.notation === 'latin' ? LATIN : NAMES)[((m % 12) + 12) % 12]!;
  const stopListen = () => { const m = mic.current; if (m) { cancelAnimationFrame(m.raf); m.stream.getTracks().forEach((t) => t.stop()); } mic.current = null; setListen(false); setHeard(null); };
  useEffect(() => () => stopListen(), []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { stopListen(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (listen) { L.current.idx = active; L.current.hits = 0; } }, [active, listen]);
  const firstPlayable = (from: number) => { let i = from; while (i < notes.length && !notes[i]!.pos.length) i++; return i; };
  const startListen = async () => {
    stop();
    const c = ensureAudio(); if (!c) return;
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); }
    catch { toast(tx('No se ha podido usar el micrófono')); return; }
    const an = c.createAnalyser(); an.fftSize = 4096; micSource(c, stream).connect(an);
    const start = firstPlayable(active > 0 ? active : 0);
    L.current = { idx: start, hits: 0, locked: false, minRms: 1, done: 0 };
    setActive(start); setListen(true);
    const m = { stream, an, buf: new Float32Array(an.fftSize), raf: 0 };
    mic.current = m;
    const loop = () => {
      if (mic.current !== m) return;
      an.getFloatTimeDomainData(m.buf);
      const det = detectPitchMPM(m.buf.subarray(m.buf.length - 2048), c.sampleRate, 70, 1100);
      const st = L.current;
      const ok = det && det.clarity > 0.85 && det.rms > 0.006;
      const midi = ok ? Math.round(69 + 12 * Math.log2(det!.freq / 440)) : null;
      setHeard(midi);
      if (st.locked) {
        // Tras acertar, espera a que la nota se apague o se vuelva a atacar (para notas repetidas).
        if (!ok) st.locked = false;
        else { st.minRms = Math.min(st.minRms, det!.rms); if (det!.rms > st.minRms * 1.8) st.locked = false; }
        if (!st.locked) st.hits = 0;
      }
      if (!st.locked && midi != null) {
        const want = midisOf(notes[st.idx]);
        // Se acepta la misma nota o la misma nota en otra octava (los detectores fallan a veces por una octava).
        if (want.some((w) => w === midi || (w - midi) % 12 === 0)) st.hits++; else st.hits = 0;
        if (st.hits >= 3) {
          st.hits = 0; st.locked = true; st.minRms = det!.rms;
          const next = firstPlayable(st.idx + 1);
          if (next >= notes.length) { st.done++; st.idx = firstPlayable(0); toast(tx('¡Riff completo! Otra vez desde el principio')); }
          else st.idx = next;
          setActive(st.idx);
        }
      }
      m.raf = requestAnimationFrame(loop);
    };
    m.raf = requestAnimationFrame(loop);
  };

  const stop = () => { timers.current.forEach((t) => clearTimeout(t)); timers.current = []; stopGuitar(); setPlaying(false); setActive(-1); };
  useEffect(() => () => stop(), []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { stop(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Velocidad e instrumento «en vivo»: al cambiarlos sonando, el riff sigue desde la nota actual con el nuevo sonido.
  const live = useRef({ speed, tone, active: -1, playing: false });
  live.current = { speed, tone, active, playing };
  const restartAt = useRef(0);
  const restartLive = (delay: number) => {
    clearTimeout(restartAt.current);
    if (!live.current.playing) return;
    restartAt.current = window.setTimeout(() => { if (live.current.playing) play(Math.max(0, live.current.active)); }, delay);
  };
  const play = (from = 0) => {
    stop(); stopListen();
    if (!ensureAudio()) return;
    const { speed: sp, tone: tn } = live.current;
    saveTone(tn);
    const spb = 60 / (riff.bpm * sp);
    const start = notes[from]?.at ?? 0;
    const evs = notes.slice(from).flatMap((n) => n.pos.map((p) => ({ kind: 'string' as const, freq: midiToFreq(40 + [0, 5, 10, 15, 19, 24][p.string]! + p.fret), string: p.string, duration: Math.max(0.25, n.dur * spb * 1.1), delay: 0.06 + (n.at - start) * spb, velocity: 0.75 })));
    void playStrumEvents(evs);
    setPlaying(true);
    notes.slice(from).forEach((n, k) => timers.current.push(window.setTimeout(() => setActive(from + k), (0.06 + (n.at - start) * spb) * 1000)));
    const end = notes.length ? notes[notes.length - 1]!.at + notes[notes.length - 1]!.dur : 0;
    timers.current.push(window.setTimeout(() => { if (loop) play(0); else { setPlaying(false); setActive(-1); } }, (0.06 + (end - start) * spb) * 1000 + 250));
  };

  const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n);
  return (
    <div id="riffs-tab" className="space-y-2.5">
      <HeadMic id="riff-listen" on={listen} onChange={() => (listen ? stopListen() : void startListen())} label={tx('Tocar con mi guitarra')} tx={tx} />
      <p className="text-[11px] text-stone-500 leading-snug">{tx('Melodías de dominio público con arreglos de Trasteo para aprender a puntear. Mira el mástil: cada nota se ilumina cuando suena.')}</p>
      <select id="riff-select" value={id} onChange={(e) => setId(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-white border border-[#DED5C1] text-sm font-bold">
        {[1, 2, 3].map((lv) => (
          <optgroup key={lv} label={`${stars(lv)} ${tx(lv === 1 ? 'Para empezar' : lv === 2 ? 'Intermedio' : 'Avanzado')}`}>
            {RIFFS.filter((r) => r.level === lv).map((r) => <option key={r.id} value={r.id}>{tx(r.name)}</option>)}
          </optgroup>
        ))}
      </select>
      <div className="lt-rf rounded-2xl bg-white border border-[#E6DEC8] p-3">
        <div className="mn">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-sm font-extrabold text-stone-900">{tx(riff.name)} <span className="text-amber-600 text-xs">{stars(riff.level)}</span></div>
            <div className="text-[10px] text-stone-500">{tx(riff.origin)} · {riff.bpm} BPM · {riff.beats}/4</div>
          </div>
        </div>
        <p className="text-[12px] text-stone-700 mt-1.5 leading-snug">{tx(riff.desc)}</p>
        <div className="mt-3"><Fretboard label={tx('Mástil')} notes={notes} active={active < 0 ? 0 : active} /></div>
        <div className="mt-2 bg-zinc-950 text-amber-200 rounded-lg p-2 text-[11px] leading-[1.25] font-mono whitespace-pre flex">
          <span className="shrink-0">{['e|', 'B|', 'G|', 'D|', 'A|', 'E|'].join('\n')}</span>
        <div ref={tabBox} id="riff-tab" className="relative min-w-0 flex-1 overflow-x-auto no-scrollbar flex">
          {cols.map((c, i) => (
            <span key={i} data-col={i} className={`rounded-sm transition-colors ${i === active ? 'bg-amber-400 text-zinc-950 font-bold' : ''}`}>{c.join('\n')}</span>
          ))}
          <span>{'|\n|\n|\n|\n|\n|'}</span>
        </div>
        </div>
        </div>
        <div className="sd">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" id="riff-play" data-listen="" data-playing={playing || undefined} onClick={() => (playing ? stop() : play())} className={`px-4 py-2 rounded-xl text-white text-xs font-extrabold flex items-center gap-1.5 ${playing ? 'bg-rose-600' : 'bg-emerald-600 hover:bg-emerald-700'}`}>
            <i className={`fa-solid ${playing ? 'fa-stop' : 'fa-play'}`} aria-hidden="true"></i>{playing ? tx('Parar') : tx('Escuchar')}
          </button>
          <button type="button" onClick={() => setLoop((l) => !l)} aria-pressed={loop} className={`px-3 py-2 rounded-xl text-xs font-bold border ${loop ? 'bg-amber-500 border-amber-500 text-zinc-950' : 'bg-white border-[#DED5C1] text-stone-700'}`}><i className="fa-solid fa-repeat mr-1" aria-hidden="true"></i>{tx('Repetir')}</button>
        </div>
        <div><SpeedSlider speed={speed} onChange={(v) => { setSpeed(v); live.current.speed = v; restartLive(250); }} tx={tx} /></div>
        <div><ToneSelect value={tone} onChange={(t) => { setTone(t); saveTone(t); live.current.tone = t; restartLive(0); }} tx={tx} /></div>
        <div className="flex gap-1.5">
          <button type="button" id="riff-prev" disabled={active <= 0 || playing} onClick={() => { const n = Math.max(0, active - 1); setActive(n); const c = ensureAudio(); if (c) void playStrumEvents(notes[n]!.pos.map((p) => ({ kind: 'string' as const, freq: midiToFreq(40 + [0, 5, 10, 15, 19, 24][p.string]! + p.fret), string: p.string, duration: 0.8, delay: 0.03, velocity: 0.75 }))); }} className="flex-1 py-1.5 rounded-lg bg-stone-100 text-stone-700 text-[11px] font-bold disabled:opacity-40"><i className="fa-solid fa-backward-step mr-1" aria-hidden="true"></i>{tx('Nota anterior')}</button>
          <button type="button" id="riff-next" disabled={playing || active >= notes.length - 1} onClick={() => {
            const n = Math.min(notes.length - 1, active + 1); setActive(n);
            const c = ensureAudio(); if (c) void playStrumEvents(notes[n]!.pos.map((p) => ({ kind: 'string' as const, freq: midiToFreq(40 + [0, 5, 10, 15, 19, 24][p.string]! + p.fret), string: p.string, duration: 0.8, delay: 0.03, velocity: 0.75 })));
          }} className="flex-1 py-1.5 rounded-lg bg-stone-100 text-stone-700 text-[11px] font-bold disabled:opacity-40">{tx('Nota a nota')}<i className="fa-solid fa-forward-step ml-1" aria-hidden="true"></i></button>
        </div>
        {listen && (
          <div id="riff-listen-status" className="rounded-lg bg-sky-50 border border-sky-200 px-2.5 py-1.5 text-[12px] text-sky-900">
            <div className="flex items-center justify-between gap-2">
              <span>{tx('Toca')}: <b className="text-base">{midisOf(notes[active]).map(nn).join(' + ') || '—'}</b></span>
              <span className="text-[11px] text-sky-700">{tx('Oigo')}: <b>{heard != null ? nn(heard) : '…'}</b></span>
            </div>
            <div className="text-[10px] text-sky-700 mt-0.5">{tx('Cuando aciertes la nota iluminada, el diagrama pasa a la siguiente.')}</div>
          </div>
        )}
        <div className="ft">
        <button type="button" id="riff-play-game" onClick={() => { stop(); stopListen(); setGame(true); }} className="px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 bg-gradient-to-r from-amber-500 to-orange-500 text-zinc-950 hover:brightness-110">
          <i className="fa-solid fa-gamepad" aria-hidden="true"></i>{tx('Jugar este riff')}
        </button>
        </div>
        </div>
      </div>
      {game && <RiffGame riff={riff} onClose={() => setGame(false)} />}
      <p className="text-[10px] text-stone-400 leading-snug">{tx('Solo incluimos obras de dominio público (autores fallecidos hace más de 80 años o melodías tradicionales). Los riffs de canciones con derechos no se pueden publicar sin licencia.')}</p>
    </div>
  );
}
