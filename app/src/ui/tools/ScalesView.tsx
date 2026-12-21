// «Escalas y Quintas»: traslado de #view-scales (renderScaleDiagram, setScaleInstrument, playFullScale,
// toggleScaleDrone, renderFifthsWheel, setFifthsMode, selectFifthsKey, toggleFifthsMic, renderProgBuilder,
// addChordToProgBuilder, selectProgSlot, clearProgBuilder y toggleProgLoop). El looper (bloque 9) aún se abre
// en la app actual. Como en la actual, lo elegido se conserva mientras la app esté abierta.
import { micSource } from '../../audio/micInput';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ensureAudio, studioInput } from '../../audio/synth';
import { playChordAudio, playNotesOn } from '../../audio/chordSound';
import { accentHex, accentRgba } from '../../music/diagram';
import { FLAT_NOTES, formatChordDisplay, noteToFreq, SHARP_NOTES } from '../../music/notes';
import {
  addToProg, ChordStabilizer, chordFromSpectrum, fifthsInfo, fifthsRootForMode, fifthsWheelSvg, progPickerOptions, scaleDiagramSvg, scaleNotes,
  SCALE_TYPES, type FifthsMode, type ScaleInstrument, type ScaleType,
} from '../../music/scales';
import { usePrefs } from '../../state/prefs';
import { MicLevelMeter } from '../common/MicLevelMeter';
import { BandPanel } from '../song/BandPanel';
import { Looper } from './Looper';

const saved = {
  root: 'A', type: 'pent_minor' as ScaleType, instrument: 'guitar' as ScaleInstrument,
  fifthsRoot: 'C', fifthsMode: 'major' as FifthsMode, prog: ['C', 'G', 'Am', 'F'] as (string | null)[],
};

const ACCENT = { hex: (s: number) => accentHex(s), rgba: (s: number, a: number) => accentRgba(s, a) };
const MODE_ON = 'px-2 py-1 rounded-lg bg-amber-600 text-white text-[11px] font-bold';
const MODE_OFF = 'px-2 py-1 rounded-lg bg-stone-100 text-stone-700 text-[11px] font-bold';

export function ScalesView({ onBack }: { onBack(): void }) {
  const { prefs, tr, toast, dark } = usePrefs();
  const { t, tx } = tr;
  const show = useCallback((n: string) => formatChordDisplay(n, prefs.notation), [prefs.notation]);
  const instRef = useRef(prefs.instrument);
  instRef.current = prefs.instrument;
  const sound = useCallback((ch: string | null) => { if (ch) playChordAudio(ch, scaleInstRef.current); }, []);
  const [root, setRoot] = useState(saved.root);
  const [type, setType] = useState<ScaleType>(saved.type);
  const [instrument, setInstrument] = useState<ScaleInstrument>(saved.instrument);
  const scaleInstRef = useRef<string>(saved.instrument);
  scaleInstRef.current = instrument;
  const [fRoot, setFRoot] = useState(saved.fifthsRoot);
  const [fMode, setFMode] = useState<FifthsMode>(saved.fifthsMode);
  const [prog, setProg] = useState<(string | null)[]>(saved.prog);
  const [slot, setSlot] = useState(-1);
  const [loopStep, setLoopStep] = useState<number | null>(null);
  const [drone, setDrone] = useState(false);
  const [micOn, setMicOn] = useState(false);
  const [micStatus, setMicStatus] = useState('');
  Object.assign(saved, { root, type, instrument, fifthsRoot: fRoot, fifthsMode: fMode, prog });

  const notes = useMemo(() => scaleNotes(root, type), [root, type]);
  // El color de acento sale de las variables CSS del tema: se recalcula al cambiar tema u oscuro.
  const accentKey = `${prefs.accentTheme}|${dark}`;
  const scaleSvg = useMemo(() => ({ __html: scaleDiagramSvg(root, type, instrument, prefs.notation, ACCENT) }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [root, type, instrument, prefs.notation, accentKey]);
  const info = fifthsInfo(fRoot, fMode);
  const wheelSvg = useMemo(() => ({ __html: fifthsWheelSvg(fRoot, fMode, prefs.notation, ACCENT) }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fRoot, fMode, prefs.notation, accentKey]);

  // ---- Escala ----
  const playFullScale = () => {
    // Mismas notas y tiempos que la app actual, con la guitarra acústica.
    void playNotesOn(instrument, [...notes, notes[0]!].map((n, idx) => {
      const oct = idx === notes.length ? 4 : idx === 0 ? 3 : 4;
      return { freq: noteToFreq(n, oct), duration: 0.55, delay: idx * 0.22 };
    }));
  };
  const droneNode = useRef<OscillatorNode | null>(null);
  const stopDrone = useCallback(() => {
    try { droneNode.current?.stop(); } catch { /* ya parada */ }
    droneNode.current = null;
    setDrone(false);
  }, []);
  const toggleDrone = () => {
    if (droneNode.current) { stopDrone(); return; }
    const c = ensureAudio();
    if (!c) return;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(noteToFreq(root, 2), c.currentTime);
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(240, c.currentTime);
    gain.gain.setValueAtTime(0.08, c.currentTime);
    osc.connect(filter); filter.connect(gain); gain.connect(studioInput(c));
    osc.start();
    droneNode.current = osc;
    setDrone(true);
  };

  // ---- Círculo de quintas ----
  const setFifthsMode = (m: FifthsMode) => { setFMode(m); setFRoot((r) => fifthsRootForMode(r, m)); };
  const selectKey = useCallback((key: string) => {
    const minor = key.endsWith('m');
    setFRoot(key);
    setFMode(minor ? 'minor' : 'major');
    setRoot(minor ? key.slice(0, -1) : key);
    setType(minor ? 'pent_minor' : 'pent_major');
    sound(key);
  }, [sound]);
  const onWheelClick = (e: React.MouseEvent) => {
    const g = (e.target as Element).closest('[data-key]');
    if (g) selectKey(g.getAttribute('data-key')!);
  };

  // ---- Constructor en bucle ----
  const addChord = (ch: string) => { setProg((p) => addToProg(p, ch, slot)); setSlot(-1); };
  const selectSlot = (i: number) => { setSlot((s) => (s === i ? -1 : i)); sound(prog[i] ?? null); };
  const loopTimer = useRef<number | null>(null);
  const bandRef = useRef<HTMLDivElement>(null);
  const progRef = useRef(prog);
  progRef.current = prog;
  const stopLoop = useCallback(() => {
    if (loopTimer.current) { clearInterval(loopTimer.current); loopTimer.current = null; }
    setLoopStep(null);
  }, []);
  const bandChords = useMemo(() => {
    const filled = prog.filter((c): c is string => !!c);
    if (filled.length) return filled;
    const by = (d: string) => info.family.find((f) => f.deg.toLowerCase() === d.toLowerCase())?.chord;
    const four = ['I', 'V', 'vi', 'IV'].map(by).filter((c): c is string => !!c);
    return four.length === 4 ? four : info.family.slice(0, 4).map((f) => f.chord);
  }, [prog, info]);
  // «Banda»: la misma banda de las canciones, con los acordes del bucle (o, si está vacío, I–V–vi–IV de la tonalidad del círculo).
  const [bandOpen, setBandOpen] = useState(false);
  const toggleLoop = () => setBandOpen((v) => { if (v) stopLoop(); return !v; });
  const clearProg = () => {
    stopLoop();
    const before = prog.slice();
    if (before.every((c) => !c)) return;
    setProg([null, null, null, null]);
    setSlot(-1);
    toast(tx('Bucle vaciado'), { label: tx('Deshacer'), run: () => setProg(before) });
  };

  // ---- «Oír acorde» con el micrófono ----
  const mic = useRef<{ stream: MediaStream; raf: number } | null>(null);
  const stab = useRef(new ChordStabilizer());
  const stopMic = useCallback(() => {
    const m = mic.current;
    if (m) { cancelAnimationFrame(m.raf); m.stream.getTracks().forEach((tk) => tk.stop()); mic.current = null; }
    setMicOn(false);
    setMicStatus('');
  }, []);
  const toggleMic = async () => {
    if (mic.current) { stopMic(); return; }
    if (!navigator.mediaDevices?.getUserMedia) return;
    const c = ensureAudio();
    if (!c) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!alive.current) { stream.getTracks().forEach((tk) => tk.stop()); return; }
      const analyser = c.createAnalyser();
      analyser.fftSize = 4096;
      micSource(c, stream).connect(analyser);
      const data = new Float32Array(analyser.frequencyBinCount);
      mic.current = { stream, raf: 0 };
      setMicOn(true);
      setMicStatus('Toca un acorde cerca del micrófono...');
      const loop = () => {
        const m = mic.current;
        if (!m) return;
        analyser.getFloatFrequencyData(data);
        const found = stab.current.push(chordFromSpectrum(data, c.sampleRate, analyser.fftSize));
        if (found) { selectKey(found); setMicStatus(`Acorde detectado: ${show(found)}`); }
        m.raf = requestAnimationFrame(loop);
      };
      loop();
    } catch {
      // La app actual no avisaba; aquí se dice por qué no se oye nada.
      toast(tx('Permiso de micrófono denegado'));
    }
  };

  // Al salir se para todo lo que suena o escucha (closeOverlayView).
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; stopDrone(); stopLoop(); stopMic(); }; }, [stopDrone, stopLoop, stopMic]);

  const slotOptions = slot >= 0 ? progPickerOptions(root) : [];
  const INST_ON = 'py-1 rounded-lg text-[11px] font-bold bg-amber-600 text-white';
  const INST_OFF = 'py-1 rounded-lg text-[11px] font-bold bg-white border border-[#DED5C1] text-stone-700';

  return (
    <div id="view-scales" className="flex-1 flex flex-col bg-[#F7F4EE] view-neon-enter">
      <header className="app-bar bg-black text-white border-b border-zinc-800 px-3 lg:px-6 py-2.5 flex items-center justify-between gap-2">
        <button type="button" onClick={onBack} aria-label={tx('Volver')} title={tx('Volver')} className="w-8 h-8 rounded-lg bg-zinc-900 hover:bg-zinc-800 active:scale-95 flex items-center justify-center border border-zinc-700 text-xs transition"><i className="fa-solid fa-arrow-left" aria-hidden="true"></i></button>
        <div className="text-center min-w-0">
          <h2 id="scales-title" className="text-sm font-extrabold tracking-tight text-amber-300 truncate">{t('scalesTitle')}</h2>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button type="button" id="scale-drone-btn" onClick={toggleDrone} aria-pressed={drone} title={tx('Nota pedal / Drone')}
            className={`px-2.5 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-amber-300 font-bold text-xs transition ${drone ? 'bg-amber-500 text-zinc-950' : ''}`}>
            <i className="fa-solid fa-wave-square mr-1" aria-hidden="true"></i>Drone
          </button>
          <button type="button" onClick={playFullScale} className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-95 text-zinc-950 font-extrabold text-xs transition">
            <i className="fa-solid fa-play mr-1" aria-hidden="true"></i><span id="scales-play-label">{t('play')}</span>
          </button>
        </div>
      </header>
      <div className="p-3.5 lg:p-6 space-y-3.5 lg:space-y-0 lg:grid lg:grid-cols-2 lg:gap-6 lg:max-w-4xl lg:mx-auto lg:w-full lg:items-start flex-1 overflow-y-auto">
        {/* mt-3.5: el mismo hueco que deja en el móvil el anuncio oculto de la app actual */}
        <div className="space-y-3 mt-3.5 lg:mt-0">
          <div className="grid grid-cols-2 gap-2 bg-[#FFFDF9] border border-[#E6DEC8] rounded-2xl p-3">
            <div>
              <label id="scale-root-label" htmlFor="scale-root" className="block text-[10px] font-extrabold uppercase tracking-wider text-stone-500 mb-1">{t('root')}</label>
              <select id="scale-root" value={root} onChange={(e) => setRoot(e.target.value)} className="w-full bg-white border border-[#DED5C1] rounded-xl px-2.5 py-1.5 text-xs font-extrabold text-amber-800">
                {SHARP_NOTES.map((n, i) => <option key={n} value={n}>{show(n) + ([1, 3, 6, 8, 10].includes(i) ? ' / ' + show(FLAT_NOTES[i]!) : '')}</option>)}
              </select>
            </div>
            <div>
              <label id="scale-type-label" htmlFor="scale-type" className="block text-[10px] font-extrabold uppercase tracking-wider text-stone-500 mb-1">{t('scaleType')}</label>
              <select id="scale-type" value={type} onChange={(e) => setType(e.target.value as ScaleType)} className="w-full bg-white border border-[#DED5C1] rounded-xl px-2.5 py-1.5 text-xs font-bold text-stone-800">
                {SCALE_TYPES.map(([k, key]) => <option key={k} value={k}>{t(key)}</option>)}
              </select>
            </div>
            <div className="col-span-2 grid grid-cols-4 gap-1 pt-1" role="group" aria-label={tx('Instrumento')}>
              {(['guitar', 'piano', 'ukulele', 'bass'] as const).map((k) => (
                <button key={k} type="button" id={'sinst-' + k} aria-pressed={instrument === k} onClick={() => setInstrument(k)} className={instrument === k ? INST_ON : INST_OFF}>{t(k)}</button>
              ))}
            </div>
          </div>

          <div id="scale-diagram-container" className="bg-[#FFFDF9] border border-[#E6DEC8] rounded-2xl p-3 overflow-x-auto" dangerouslySetInnerHTML={scaleSvg}></div>

          <div id="scale-notes-buttons" className="bg-white border border-[#E6DEC8] rounded-2xl p-2.5 flex items-center justify-center gap-1.5 flex-wrap">
            {notes.map((n, i) => (
              <button key={n} type="button" onClick={() => void playNotesOn(instrument, [{ freq: noteToFreq(n, i === 0 ? 3 : 4), duration: 0.7, delay: 0 }])}
                className={`px-2.5 py-1 rounded-xl font-mono text-xs font-extrabold border transition ${n === root ? 'bg-amber-600 text-white border-amber-700' : 'bg-[#F7F4EE] text-stone-800 border-[#DED5C1] hover:bg-amber-50'}`}>
                {show(n)}
              </button>
            ))}
          </div>

          <div id="prog-builder-box" className="bg-white border border-[#E6DEC8] rounded-2xl p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span id="prog-builder-title" className="text-xs font-extrabold text-stone-800">{t('loopBuilder')}</span>
              <div className="flex items-center gap-1">
                <button type="button" id="prog-loop-btn" onClick={toggleLoop} aria-pressed={bandOpen}
                  className={`px-2.5 py-1 rounded-lg ${bandOpen ? 'bg-rose-600' : 'bg-emerald-600'} text-white text-[11px] font-bold flex items-center gap-1`}>
                  <i className="fa-solid fa-play" aria-hidden="true"></i><span id="prog-band-label">{t('band')}</span>
                </button>
                <button type="button" id="prog-clear-btn" onClick={clearProg} className="px-2 py-1 rounded-lg bg-stone-100 text-stone-700 text-[11px] font-bold">{t('clear')}</button>
              </div>
            </div>
            <div id="prog-slots-row" className="grid grid-cols-4 gap-1.5">
              {[0, 1, 2, 3].map((idx) => {
                const ch = prog[idx];
                const playing = loopStep !== null && !!ch && prog.slice(0, idx).filter(Boolean).length === loopStep;
                return (
                  <button key={idx} type="button" onClick={() => selectSlot(idx)} aria-label={tx(`Casilla ${idx + 1}`)} aria-pressed={slot === idx}
                    className={`py-2 px-2 rounded-xl border text-xs font-extrabold transition ${slot === idx ? 'ring-2 ring-amber-500 ' : ''}${playing ? 'bg-amber-500 text-zinc-950 border-amber-600' : 'bg-[#F7F4EE] border-[#DED5C1] text-stone-800'}`}>
                    {ch ? show(ch) : <span className="text-stone-400">+</span>}
                  </button>
                );
              })}
            </div>
            {bandOpen && (
              <div className="pt-1">
                {!prog.some(Boolean) && <div className="text-[10px] text-stone-500 mb-1">{tx(`Bucle vacío: suena ${bandChords.map(show).join(' – ')} (I–V–vi–IV de ${show(info.root)}). Añade acordes para cambiarlo.`)}</div>}
                <BandPanel songId="escalas" capo={0} contentRef={bandRef} chords={bandChords} onChord={(i) => setLoopStep(i)} onClose={() => { setBandOpen(false); setLoopStep(null); }} />
              </div>
            )}
            {slot >= 0 && (
              <div id="prog-slot-picker" className="flex flex-wrap gap-1 pt-1">
                <span className="w-full text-[10px] font-bold text-stone-500">{tx(`Elige el acorde para la casilla ${slot + 1}:`)}</span>
                {slotOptions.map((c) => (
                  <button key={c} type="button" onClick={() => { addChord(c); sound(c); }} className="px-2.5 py-1.5 rounded-lg bg-white border border-amber-300 text-xs font-extrabold text-amber-800">{show(c)}</button>
                ))}
                {prog[slot] && (
                  <button type="button" onClick={() => { setProg((p) => { const n = p.slice(); n[slot] = null; return n; }); setSlot(-1); }} className="px-2.5 py-1.5 rounded-lg bg-white border border-[#DED5C1] text-xs font-bold text-stone-500">{tx('Vaciar')}</button>
                )}
              </div>
            )}
          </div>
        </div>

        <div id="fifths-triangle-container" className="bg-white border border-[#E6DEC8] rounded-2xl p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h3 id="fifths-title" className="text-xs font-extrabold text-stone-900">{t('fifthsTitle')}</h3>
            <div className="flex items-center gap-1">
              <button type="button" id="fifths-mic-btn" onClick={() => void toggleMic()} aria-pressed={micOn} className="px-2 py-1 rounded-lg bg-zinc-900 text-amber-300 border border-zinc-700 text-[11px] font-bold flex items-center gap-1">
                <i className="fa-solid fa-microphone" aria-hidden="true"></i><span id="fifths-mic-label">{micOn ? 'ON' : tx('Oír acorde')}</span>
              </button>
              <button type="button" id="fifths-mode-major" aria-pressed={fMode === 'major'} onClick={() => setFifthsMode('major')} className={fMode === 'major' ? MODE_ON : MODE_OFF}>{t('majorShort')}</button>
              <button type="button" id="fifths-mode-minor" aria-pressed={fMode === 'minor'} onClick={() => setFifthsMode('minor')} className={fMode === 'minor' ? MODE_ON : MODE_OFF}>{t('minorShort')}</button>
            </div>
          </div>
          {micOn && <div id="fifths-mic-status" aria-live="polite" className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-2.5 py-1.5 text-center">{tx(micStatus)}</div>}
          <MicLevelMeter tx={tx} />
          <div id="fifths-wheel-svg" className="w-full max-w-[330px] mx-auto" onClick={onWheelClick} dangerouslySetInnerHTML={wheelSvg}></div>
          <div id="fifths-key-summary" className="flex items-center justify-between gap-2 bg-[#F7F4EE] border border-[#E6DEC8] rounded-xl px-3 py-1.5 text-[11px]">
            <span className="font-extrabold text-amber-800">{tx('Tónica')}: {show(info.root)}</span>
            <span className="font-mono font-bold text-emerald-700">{show(info.relative.chord)} ({tx(info.relative.label)})</span>
            <span className="font-mono text-stone-500">{info.signature}</span>
          </div>
          <div id="fifths-family-chords" className="grid grid-cols-3 gap-1.5 pt-0.5">
            {info.family.map((item) => (
              <button key={item.deg} type="button" onClick={() => { addChord(item.chord); sound(item.chord); }} className="py-1.5 px-2 rounded-xl bg-[#F7F4EE] hover:bg-amber-50 border border-[#DED5C1] flex flex-col items-center justify-center transition">
                <div className="flex items-center gap-1">
                  <span className="text-[9px] font-mono font-bold text-stone-400">{item.deg}</span>
                  <span className="text-xs font-extrabold text-amber-900">{show(item.chord)}</span>
                </div>
                <span className="text-[9px] text-stone-500">+ {tx(item.role)}</span>
              </button>
            ))}
          </div>

          <Looper tx={tx} />
        </div>
      </div>
    </div>
  );
}
