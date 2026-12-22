// Banda de la canción (traslado de #song-backing-banner de la app clásica): estilo, Tocar/Parar, acorde que
// suena con su sección, instrumentos (12, con sonidos grabados CC0), velocidad, tempo, improvisación sobre la
// pentatónica y acorde resaltado en la letra. El metrónomo sigue en Trasteo clásico.
import { useEffect, useMemo, useRef, useState } from 'react';
import { bandSequence, isBandPlaying, setBandConfig, startBand, stopBand, type BandTick } from '../../audio/band';
import { BAND_STYLE_ORDER, bandRhythmVariations, BAND_STYLES, FREE_BAND_STYLES, STEMS, stemsFor, type Stem } from '../../features/band/bandStyles';
import { lessonFretboardSvg } from '../../features/learn/learn';
import { getChordNotes } from '../../music/chords';
import { accentHex } from '../../music/diagram';
import { formatChordDisplay, SHARP_NOTES, transposeChord } from '../../music/notes';
import { useOptionalAuth } from '../../state/auth';
import { usePrefs } from '../../state/prefs';
import { openSongInLegacy } from '../nav/legacy';

const STYLE_KEY = 'trasteo_band_style_v1'; // la misma clave que la clásica
const STATE_KEY = 'trasteo_band_v3';
interface Saved { bpm?: Record<string, number>; stems?: Record<string, Record<Stem, boolean>>; speed?: number; vols?: Partial<Record<Stem, number>> }
const readSaved = (): Saved => { try { return JSON.parse(localStorage.getItem(STATE_KEY) || '{}') as Saved; } catch { return {}; } };
const writeSaved = (s: Saved) => { try { localStorage.setItem(STATE_KEY, JSON.stringify(s)); } catch { /* sin espacio */ } };

export interface BandPanelProps {
  songId: string | number; capo: number; contentRef: React.RefObject<HTMLElement | null>; onClose?: () => void;
  /** Fuera de una canción (Escalas y Quintas): los acordes a tocar, y qué posición suena (en vez de resaltar la letra). */
  chords?: string[]; onChord?(i: number | null): void;
}

export function BandPanel({ songId, capo, contentRef, onClose, chords: given, onChord }: BandPanelProps) {
  const { prefs, tr, toast } = usePrefs();
  const { tx } = tr;
  const isPro = useOptionalAuth()?.isPro ?? false;
  const [style, setStyle] = useState(() => { const s = localStorage.getItem(STYLE_KEY) || 'pop'; return BAND_STYLES[s] ? s : 'pop'; });
  const saved = useRef(readSaved());
  const [bpm, setBpm] = useState(() => saved.current.bpm?.[style] ?? BAND_STYLES[style]!.bpm);
  const [stems, setStems] = useState<Record<Stem, boolean>>(() => ({ ...stemsFor(style), ...(saved.current.stems?.[style] ?? {}) }));
  // La velocidad se controla con el tempo (BPM): siempre ×1.
  const speed = 1;
  const [gtrVar, setGtrVar] = useState(0);
  // Volumen de cada instrumento (se recuerda para todos los estilos).
  const [vols, setVols] = useState<Partial<Record<Stem, number>>>(() => saved.current.vols ?? {});
  const [showVols, setShowVols] = useState(false);
  const variations = bandRhythmVariations(style);
  useEffect(() => { setGtrVar(0); }, [style]);
  const [playing, setPlaying] = useState(false);
  const [tick, setTick] = useState<BandTick | null>(null);
  const [counting, setCounting] = useState(false);
  const [jam, setJam] = useState(false);
  const userScrolled = useRef(0);

  // Acordes de la canción tal como suenan (las formas que ves + la cejilla), en el orden de la letra.
  const readChords = () => Array.from(contentRef.current?.querySelectorAll<HTMLElement>('.chord-token[data-ch]') ?? []).map((el) => transposeChord(el.dataset.ch || '', capo));
  const chords = useMemo(() => given ?? readChords(), [capo, songId, contentRef.current, given?.join(' ')]); // eslint-disable-line react-hooks/exhaustive-deps
  const seqInfo = useMemo(() => bandSequence(chords), [chords]);

  useEffect(() => () => { stopBand(); }, []);
  useEffect(() => { if (isBandPlaying()) setBandConfig({ bpm, speed, stems, style, gtrVar, vols }); }, [bpm, speed, stems, style, gtrVar, vols]);
  useEffect(() => {
    const s = saved.current;
    s.bpm = { ...(s.bpm ?? {}), [style]: bpm }; s.stems = { ...(s.stems ?? {}), [style]: stems }; s.vols = vols;
    writeSaved(s);
  }, [bpm, stems, speed, style, vols]);

  // Acorde que suena resaltado en la letra (y la letra le sigue si no has movido tú la pantalla).
  useEffect(() => {
    if (given) { onChord?.(tick ? seqInfo.firstIndex[tick.idx] ?? null : null); return; }
    const root = contentRef.current; if (!root) return;
    root.querySelectorAll('.chord-token-live').forEach((el) => el.classList.remove('chord-token-live'));
    root.querySelectorAll('.song-line-live').forEach((el) => el.classList.remove('song-line-live'));
    if (!tick) return;
    const tokens = root.querySelectorAll<HTMLElement>('.chord-token[data-ch]');
    const el = tokens[seqInfo.firstIndex[tick.idx] ?? -1];
    if (!el) return;
    el.classList.add('chord-token-live');
    const line = el.closest('.song-seg-line, .mb-2') as HTMLElement | null; line?.classList.add('song-line-live');
    if (Date.now() - userScrolled.current > 4000) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [tick, seqInfo, contentRef]);
  useEffect(() => {
    const mark = () => { userScrolled.current = Date.now(); };
    window.addEventListener('wheel', mark, { passive: true }); window.addEventListener('touchmove', mark, { passive: true });
    return () => { window.removeEventListener('wheel', mark); window.removeEventListener('touchmove', mark); };
  }, []);

  const play = () => {
    if (playing) { stopBand(); setPlaying(false); setTick(null); return; }
    const list = given ?? readChords();
    if (!list.length) { toast(tx('Esta canción no tiene acordes para la Banda')); return; }
    setCounting(true); setPlaying(true);
    startBand(list, { style, bpm, speed, stems, gtrVar, vols }, (t) => { setCounting(false); setTick(t); if (!t) setPlaying(false); });
  };
  const chooseStyle = (id: string) => {
    if (!FREE_BAND_STYLES.includes(id) && !isPro) { toast(tx('Este estilo es PRO. Con el plan gratis tienes Pop, Rock y Balada.')); return; }
    setStyle(id); localStorage.setItem(STYLE_KEY, id);
    setBpm(saved.current.bpm?.[id] ?? BAND_STYLES[id]!.bpm);
    setStems({ ...stemsFor(id), ...(saved.current.stems?.[id] ?? {}) });
  };
  const toggleStem = (id: Stem) => setStems((s) => ({ ...s, [id]: !s[id] }));
  const S = BAND_STYLES[style]!;
  const sectionTx = tick ? tx(tick.section === 'chorus' ? 'estribillo' : 'estrofa') : '';
  const nowLabel = counting && !tick ? tx('1, 2, 3, 4…') : tick ? `${formatChordDisplay(transposeChord(tick.chord, -capo), prefs.notation)} · ${sectionTx}` : '';

  // Improvisar: pentatónica de la tonalidad (la del primer acorde) con las notas del acorde que suena.
  const jamSvg = useMemo(() => {
    if (!jam) return '';
    const first = seqInfo.seq[0] || 'C';
    const rootPc = SHARP_NOTES.indexOf(getChordNotes(first)[0] as typeof SHARP_NOTES[number]);
    const minor = /^[A-G][#b]?m(?!aj)/.test(first);
    const minorRoot = minor ? rootPc : (rootPc + 9) % 12;
    const penta = [0, 3, 5, 7, 10].map((i) => (minorRoot + i) % 12);
    const now = new Set((tick ? getChordNotes(tick.chord) : []).map((n) => SHARP_NOTES.indexOf(n as typeof SHARP_NOTES[number])));
    const OPEN = [64, 59, 55, 50, 45, 40];
    const custom: { s: number; f: number; role: string }[] = [];
    for (let s = 0; s < 6; s++) for (let f = 0; f <= 12; f++) {
      const pc = (OPEN[s]! + f + capo) % 12;
      if (penta.includes(pc)) custom.push({ s, f, role: now.has(pc) ? 'R' : '' });
    }
    return lessonFretboardSvg({ from: 0, to: 12, custom }, { leftHanded: prefs.leftHanded, notation: prefs.notation, accent: (s) => accentHex(s) });
  }, [jam, tick, seqInfo, capo, prefs.leftHanded, prefs.notation]);

  return (
    <div id="song-backing-banner" className="bg-emerald-50 border border-emerald-200 rounded-lg px-2 py-1.5 space-y-1.5 text-[11px]">
      <div className="flex items-center gap-1.5">
        <span className="font-bold text-emerald-800 shrink-0"><i className="fa-solid fa-drum mr-1" aria-hidden="true"></i><span className="hidden sm:inline">{tx('Banda:')}</span></span>
        <select id="band-style-select" value={style} onChange={(e) => chooseStyle(e.target.value)} aria-label={tx('Estilo de la Banda')}
          className="flex-1 min-w-0 bg-white border border-emerald-300 rounded-md px-1 py-0.5 text-[11px] font-semibold text-stone-800">
          {BAND_STYLE_ORDER.map((id) => <option key={id} value={id}>{tx(BAND_STYLES[id]!.name)}{!FREE_BAND_STYLES.includes(id) && !isPro ? ' · PRO' : ''}</option>)}
        </select>
        <button type="button" id="band-play-btn" onClick={play} className={`shrink-0 px-2 py-0.5 rounded-md font-bold text-white ${playing ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-600 hover:bg-emerald-700'}`}>
          <i className={`fa-solid ${playing ? 'fa-stop' : 'fa-play'} mr-1`} aria-hidden="true"></i>{tx(playing ? 'Parar' : 'Tocar')}
        </button>
        <button type="button" id="band-jam-btn" onClick={() => setJam((j) => !j)} aria-pressed={jam} title={tx('Improvisa: notas de la pentatónica, con las del acorde que suena resaltadas')}
          className={`shrink-0 px-1.5 py-0.5 rounded-md font-bold border ${jam ? 'bg-pink-600 border-pink-600 text-white' : 'bg-white border-pink-300 text-pink-700'}`}>
          <i className="fa-solid fa-wand-magic-sparkles mr-1" aria-hidden="true"></i>{tx('Jam')}
        </button>
        {onClose && <button type="button" onClick={() => { stopBand(); onClose(); }} className="shrink-0 w-5 h-5 rounded hover:bg-emerald-100 text-emerald-800" aria-label={tx('Ocultar la Banda')}>✕</button>}
      </div>
      {nowLabel && <div id="song-backing-chord-now" className="font-bold text-emerald-900" aria-live="polite">{nowLabel}</div>}
      <div className="flex items-center gap-1 flex-wrap" role="group" aria-label={tx('Instrumentos')}>
        {STEMS.map((st) => (
          <button key={st.id} type="button" data-stem={st.id} onClick={() => toggleStem(st.id)} aria-pressed={stems[st.id]}
            className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold border transition ${stems[st.id] ? 'bg-emerald-600 border-emerald-600 text-white' : 'bg-white border-stone-300 text-stone-500'}`}>
            <i className={`fa-solid ${st.icon} mr-1`} aria-hidden="true"></i>{tx(st.label)}
          </button>
        ))}
      </div>
      <div>
        <button type="button" id="band-vols-toggle" onClick={() => setShowVols((v) => !v)} aria-expanded={showVols} className="text-[10px] font-bold text-emerald-800 hover:underline">
          <i className="fa-solid fa-sliders mr-1" aria-hidden="true"></i>{tx(showVols ? 'Ocultar volúmenes' : 'Volumen de cada instrumento')}
        </button>
        {showVols && (
          <div id="band-vols" className="mt-1 grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-0.5">
            {STEMS.filter((st) => stems[st.id]).map((st) => {
              const v = vols[st.id] ?? 1;
              return (
                <label key={st.id} className="flex items-center gap-1.5 text-[10px] text-stone-700">
                  <span className="w-28 truncate font-semibold"><i className={`fa-solid ${st.icon} mr-1`} aria-hidden="true"></i>{tx(st.label)}</span>
                  <input type="range" min={0} max={1.5} step={0.05} value={v} data-vol={st.id} aria-label={`${tx('Volumen')} ${tx(st.label)}`}
                    onChange={(e) => { const n = Number(e.target.value); setVols((o) => ({ ...o, [st.id]: n })); }} className="flex-1 accent-emerald-600 h-5" />
                  <span className="w-8 text-right font-mono">{Math.round(v * 100)}%</span>
                </label>
              );
            })}
            {!STEMS.some((st) => stems[st.id]) && <span className="text-[10px] text-stone-500">{tx('Enciende algún instrumento')}</span>}
          </div>
        )}
      </div>
      {variations.length > 1 && (
        <div className="flex items-center gap-1 flex-wrap" data-band-var="">
          <span className="text-stone-600 font-semibold">{tx('Rasgueo')}</span>
          {variations.map((n, k) => (
            <button key={k} type="button" onClick={() => setGtrVar(k)} aria-pressed={gtrVar === k}
              className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold border ${gtrVar === k ? 'bg-emerald-600 border-emerald-600 text-white' : 'bg-white border-stone-300 text-stone-700'}`}>{tx(n)}</button>
          ))}
          <button type="button" onClick={() => setGtrVar(-1)} aria-pressed={gtrVar === -1} title={tx('Una variación distinta en cada compás')}
            className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold border ${gtrVar === -1 ? 'bg-amber-600 border-amber-600 text-white' : 'bg-white border-amber-400 text-amber-700'}`}><i className="fa-solid fa-shuffle mr-1" aria-hidden="true"></i>{tx('Mezclar')}</button>
        </div>
      )}
      <div className="flex items-center gap-1 flex-wrap">
        <span className="text-stone-600 font-semibold">{tx('Tempo')}</span>
        <button type="button" onClick={() => setBpm((b) => Math.max(40, b - 5))} className="w-5 h-5 rounded bg-white border border-stone-300 font-bold" aria-label={tx('Más lento')}>−</button>
        <span id="band-bpm" className="font-bold w-14 text-center">{bpm} BPM</span>
        <button type="button" onClick={() => setBpm((b) => Math.min(220, b + 5))} className="w-5 h-5 rounded bg-white border border-stone-300 font-bold" aria-label={tx('Más rápido')}>+</button>
        <span className="text-stone-400">· {S.beats}/4</span>
        <button type="button" onClick={() => openSongInLegacy(songId)} className="ml-auto underline text-emerald-800" title={tx('El metrónomo está en Trasteo clásico')}>
          <i className="fa-solid fa-stopwatch mr-1" aria-hidden="true"></i>{tx('Metrónomo')}
        </button>
      </div>
      {jam && (
        <div className="bg-pink-50 border border-pink-200 rounded-md p-1">
          <div className="w-full" dangerouslySetInnerHTML={{ __html: jamSvg }} />
          <p className="text-[10px] text-pink-800 px-1">{tx('Pentatónica de la canción; en color, las notas del acorde que suena.')}</p>
        </div>
      )}
      {playing && (
        <button type="button" id="band-float-stop" onClick={play} className="fixed bottom-20 right-4 z-40 w-12 h-12 rounded-full bg-rose-600 text-white shadow-lg" aria-label={tx('Parar la Banda')}>
          <i className="fa-solid fa-stop" aria-hidden="true"></i>
        </button>
      )}
    </div>
  );
}
