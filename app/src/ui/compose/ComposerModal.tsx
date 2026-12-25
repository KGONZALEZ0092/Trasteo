// Rincón de composición (traslado de openComposer / renderComposer / toggleTranscribe de Trasteo clásico):
// letra, ambiente y tono → progresiones que encajan, la Banda para probarlas, «Apunta lo que tocas» con el micrófono
// y «Pasarla a una canción», que abre el formulario de crear canción con la letra y los acordes ya colocados.
import { MIC_MIN_RMS } from '../../audio/micInput';
import { useEffect, useMemo, useRef, useState } from 'react';
import { COMPOSER_MOODS, composerSheet, moodChords, readDraft, saveDraft, type ComposerDraft } from '../../features/compose/composer';
import { chordDecision } from '../../features/games/mastilMic';
import { DEFAULT_OPTIONS, spectrumToChroma } from '../../audio/ChordDetector';
import { micSource } from '../../audio/micInput';
import { ensureAudio } from '../../audio/synth';
import { SHARP_NOTES, formatChordDisplay, keyUsesFlats, spellPc } from '../../music/notes';
import { usePrefs } from '../../state/prefs';
import { BandPanel } from '../song/BandPanel';
import { MicLevelMeter } from '../common/MicLevelMeter';
import { VoiceRangeModal } from '../song/VoiceRangeModal';
import { readVoiceRange, voiceKeySuggestions } from '../../features/song/voiceRange';

const CANDIDATES = SHARP_NOTES.flatMap((r) => [r, r + 'm', r + '7']).map((label) => ({ label, isChord: true }));

export function ComposerModal({ onClose, onToSong }: { onClose(): void; onToSong(d: { title: string; content: string; key: string }): void }) {
  const { prefs, tr, toast, store } = usePrefs();
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [voiceTick, setVoiceTick] = useState(0);
  const { tx } = tr;
  const fmt = (c: string) => formatChordDisplay(c, prefs.notation);
  const [d, setD] = useState<ComposerDraft>(readDraft);
  const [prog, setProg] = useState<number>(() => (readDraft().custom?.length ? -1 : 0));
  const [band, setBand] = useState(false);
  const bandRef = useRef<HTMLDivElement>(null);
  useEffect(() => saveDraft(d), [d]);
  const md = COMPOSER_MOODS[d.mood]!;
  const chords = useMemo(() => (prog === -1 && d.custom?.length ? d.custom : moodChords(d.mood, d.key, Math.max(0, prog))), [prog, d.mood, d.key, d.custom]);
  const sheet = useMemo(() => composerSheet(d.lyrics, chords), [d.lyrics, chords]);
  const set = (p: Partial<ComposerDraft>) => setD((x) => ({ ...x, ...p }));

  // «Apunta lo que tocas»: el micro escucha y apunta cada acorde que reconoce con claridad (3 fotogramas seguidos).
  const [heard, setHeard] = useState<string[]>([]);
  const [listening, setListening] = useState(false);
  const mic = useRef<{ stream: MediaStream; raf: number } | null>(null);
  const stopMic = () => {
    const m = mic.current; if (!m) return;
    cancelAnimationFrame(m.raf); m.stream.getTracks().forEach((t) => t.stop()); mic.current = null; setListening(false);
  };
  useEffect(() => () => stopMic(), []);
  const startMic = async () => {
    const ctx = ensureAudio(); if (!ctx) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      const an = ctx.createAnalyser(); an.fftSize = DEFAULT_OPTIONS.fftSize; an.smoothingTimeConstant = 0.2;
      micSource(ctx, stream).connect(an);
      const freq = new Float32Array(an.frequencyBinCount), time = new Float32Array(an.fftSize), chroma = new Float32Array(12);
      let last = 0, cand = '', n = 0;
      const out: string[] = [];
      setHeard([]); setListening(true);
      const loop = (ts: number) => {
        if (!mic.current) return;
        mic.current.raf = requestAnimationFrame(loop);
        if (ts - last < 70) return; last = ts;
        an.getFloatTimeDomainData(time);
        let rms = 0; for (let i = 0; i < time.length; i++) rms += time[i]! * time[i]!;
        if (Math.sqrt(rms / time.length) < MIC_MIN_RMS) { n = 0; return; }
        an.getFloatFrequencyData(freq);
        const dec = chordDecision(spectrumToChroma(freq, ctx.sampleRate, an.fftSize, chroma, DEFAULT_OPTIONS), CANDIDATES);
        if (!dec) return;
        if (dec.label === cand) n++; else { cand = dec.label; n = 1; }
        if (n === 3 && out[out.length - 1] !== dec.label) { out.push(dec.label); setHeard([...out]); }
      };
      mic.current = { stream, raf: requestAnimationFrame(loop) };
    } catch { toast(tx('No pude acceder al micrófono')); }
  };
  const useHeard = () => {
    const ch = heard.slice(0, 12); if (!ch.length) return;
    set({ custom: ch }); setProg(-1); toast(tx('Progresión guardada como «Mi idea»'));
  };

  const close = () => { stopMic(); onClose(); };
  const toSong = () => {
    if (!sheet.trim()) { toast(tx('Escribe primero la letra de tu canción')); return; }
    stopMic();
    onToSong({ title: d.title, content: sheet, key: d.key + (md.minor ? 'm' : '') });
    toast(tx('Revisa y publícala, o guárdala solo para ti'));
  };

  const progCard = (i: number, label: string, ch: string[]) => (
    <div key={i} className={`rounded-xl border p-2 ${i === prog ? 'border-amber-500 bg-amber-50' : 'border-[#E6DEC8] bg-white'}`}>
      <div className="flex items-center justify-between gap-2">
        <button type="button" data-prog={i} onClick={() => setProg(i)} className="text-left min-w-0">
          <div className="text-[10px] font-mono text-stone-500">{label}</div>
          <div className="text-sm font-extrabold text-stone-900">{ch.map(fmt).join('  ')}</div>
        </button>
        <button type="button" onClick={() => { setProg(i); setBand(true); }} className="shrink-0 w-8 h-8 rounded-lg bg-emerald-600 text-white text-xs" title={tx('Escuchar con la Banda')} aria-label={tx('Escuchar con la Banda')}><i className="fa-solid fa-play" aria-hidden="true"></i></button>
      </div>
    </div>
  );

  return (
    <div id="composer-modal" className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="bg-[#FFFDF9] rounded-2xl w-full max-w-lg lg:max-w-4xl max-h-[92vh] flex flex-col shadow-2xl border border-[#E6DEC8]" role="dialog" aria-modal="true" aria-labelledby="composer-h">
        <div className="flex items-center justify-between gap-2 px-4 pt-3 pb-2 border-b border-[#EFE9DC]">
          <h3 id="composer-h" className="text-sm font-extrabold text-stone-900"><i className="fa-solid fa-pen-nib text-pink-600 mr-1.5" aria-hidden="true"></i>{tx('Rincón de composición')}</h3>
          <button type="button" onClick={close} className="w-7 h-7 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs" aria-label={tx('Cerrar')}><i className="fa-solid fa-xmark" aria-hidden="true"></i></button>
        </div>
        <div className="overflow-y-auto px-4 py-3 space-y-2.5">
          <input id="composer-title" type="text" maxLength={80} value={d.title} onChange={(e) => set({ title: e.target.value })} placeholder={tx('Título de tu canción')} className="w-full bg-white border border-[#DED5C1] rounded-lg px-2.5 py-1.5 text-sm font-bold" />
          <textarea id="composer-lyrics" rows={6} value={d.lyrics} onChange={(e) => set({ lyrics: e.target.value })} placeholder={tx('Escribe tu letra aquí, una frase por línea. Puedes poner títulos como «Estribillo:».')} className="w-full bg-white border border-[#DED5C1] rounded-lg px-2.5 py-1.5 text-sm"></textarea>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[10px] font-bold text-stone-500">{tx('Ambiente')}
              <select id="composer-mood" value={d.mood} onChange={(e) => { set({ mood: e.target.value }); setProg(0); }} className="w-full bg-white border border-[#DED5C1] rounded-lg px-2 py-1.5 text-xs font-bold text-stone-800">
                {Object.entries(COMPOSER_MOODS).map(([k, m]) => <option key={k} value={k}>{tx(m.name)}</option>)}
              </select>
            </label>
            <label className="text-[10px] font-bold text-stone-500">{tx('Tono')}
              <select id="composer-key" value={d.key} onChange={(e) => set({ key: e.target.value })} className="w-full bg-white border border-[#DED5C1] rounded-lg px-2 py-1.5 text-xs font-bold text-stone-800">
                {SHARP_NOTES.map((n, i) => <option key={n} value={n}>{fmt(spellPc(i, keyUsesFlats(n, md.minor)))} {tx(md.minor ? 'menor' : 'mayor')}</option>)}
              </select>
            </label>
          </div>
          {(() => {
            void voiceTick;
            const vr = readVoiceRange(store.readScores());
            const sug = vr ? voiceKeySuggestions(vr, !!md.minor) : [];
            return (
              <div id="composer-voice" className="rounded-xl border border-emerald-300 bg-emerald-50 p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[11px] font-extrabold text-stone-800"><i className="fa-solid fa-microphone-lines text-emerald-700 mr-1" aria-hidden="true"></i>{tx('Mi tono')}</div>
                  <button type="button" id="composer-voice-measure" onClick={() => setVoiceOpen(true)} className="px-2 py-1 rounded-lg bg-white border border-emerald-400 text-emerald-800 text-[11px] font-bold">{tx(vr ? 'Volver a medir' : 'Mide tu voz')}</button>
                </div>
                {vr ? (
                  <>
                    <div className="text-[10px] text-stone-600 mt-1">{tx('Tonos cómodos para tu voz (primero los de acordes fáciles). Toca uno para usarlo:')}</div>
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      {sug.map((s) => (
                        <button key={s.key} type="button" data-voice-key={s.key} onClick={() => set({ key: s.key })}
                          className={`px-2.5 py-1 rounded-lg border text-xs font-extrabold ${d.key === s.key ? 'bg-emerald-600 border-emerald-600 text-white' : 'bg-white border-emerald-300 text-emerald-900'}`}>
                          {fmt(spellPc(s.pc, keyUsesFlats(s.key, !!md.minor)))}{md.minor ? 'm' : ''}{s.easy ? ' ★' : ''}
                        </button>
                      ))}
                    </div>
                  </>
                ) : <div className="text-[10px] text-stone-600 mt-1">{tx('Canta unos segundos y te propongo los tonos más cómodos para tu voz.')}</div>}
              </div>
            );
          })()}
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[11px] font-extrabold text-stone-800"><i className="fa-solid fa-guitar text-amber-700 mr-1" aria-hidden="true"></i>{tx('Apunta lo que tocas')}</div>
              <button type="button" id="transcribe-btn" onClick={() => (listening ? stopMic() : void startMic())} className="px-2.5 py-1 rounded-lg bg-stone-900 text-white text-[11px] font-bold">
                <i className={`fa-solid ${listening ? 'fa-stop' : 'fa-microphone'} mr-1`} aria-hidden="true"></i>{tx(listening ? 'Parar' : 'Escuchar lo que toco')}
              </button>
            </div>
            {listening && <MicLevelMeter tx={tx} className="mt-1.5" />}
            <div id="transcribe-result" className="mt-1.5">
              {heard.length ? <>
                <div className="flex flex-wrap gap-1">{heard.map((c, i) => <span key={i} className="px-2 py-0.5 rounded-lg bg-white border border-amber-300 font-mono text-xs font-extrabold text-amber-800">{fmt(c)}</span>)}</div>
                {!listening && <div className="flex gap-1.5 mt-1.5">
                  <button type="button" onClick={useHeard} className="flex-1 py-1.5 rounded-lg bg-amber-600 text-white text-[11px] font-bold">{tx('Usar en mi canción')}</button>
                  <button type="button" onClick={() => setHeard([])} className="px-3 py-1.5 rounded-lg bg-white border border-[#DED5C1] text-stone-700 text-[11px] font-bold">{tx('Borrar')}</button>
                </div>}
              </> : <span className="text-[11px] text-stone-500">{tx(listening ? 'Toca tus acordes: cada uno que reconozca aparecerá aquí…' : 'Toca con tu guitarra y la app irá apuntando los acordes.')}</span>}
            </div>
          </div>
          <div className="text-[11px] font-extrabold uppercase text-stone-500">{tx('Progresiones que encajan · toca una para probarla')}</div>
          <div id="composer-progs" className="space-y-1.5">
            {d.custom?.length ? progCard(-1, tx('Mi idea'), d.custom) : null}
            {md.progs.map((p, i) => progCard(i, p.join(' – '), moodChords(d.mood, d.key, i)))}
          </div>
          {band && (
            <div ref={bandRef} className="rounded-xl border border-emerald-300 bg-emerald-50/60 p-2">
              <div className="flex items-center justify-between mb-1"><span className="text-[11px] font-extrabold text-emerald-900">{tx('Banda')}: {chords.map(fmt).join(' ')}</span>
                <button type="button" onClick={() => setBand(false)} className="text-[11px] font-bold text-rose-700"><i className="fa-solid fa-stop mr-1" aria-hidden="true"></i>{tx('Parar la Banda')}</button></div>
              <BandPanel key={chords.join(' ')} songId="composer" capo={0} contentRef={bandRef} chords={chords} />
            </div>
          )}
          <div className="text-[11px] font-extrabold uppercase text-stone-500">{tx('Tu canción con acordes')}</div>
          <pre id="composer-preview" className="whitespace-pre-wrap font-mono text-[12px] leading-relaxed bg-white border border-[#E6DEC8] rounded-xl p-2.5 min-h-[4rem]">
            {sheet.trim() ? sheet.split(/(\[[^\]]+\])/).map((part, i) => /^\[[^\]]+\]$/.test(part) ? <b key={i} className="text-amber-700">[{fmt(part.slice(1, -1))}]</b> : part)
              : <span className="text-stone-400">{tx('Escribe tu letra arriba y aquí verás la canción con los acordes colocados.')}</span>}
          </pre>
          <button type="button" id="composer-to-song" onClick={toSong} className="w-full py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"><i className="fa-solid fa-floppy-disk mr-1" aria-hidden="true"></i>{tx('Pasarla a una canción')}</button>
          <p className="text-[10px] text-stone-500">{tx('El borrador se guarda solo en este dispositivo. Los acordes se colocan a mitad de cada frase: muévelos después a la sílaba que quieras.')}</p>
        </div>
      </div>
      <VoiceRangeModal open={voiceOpen} onClose={() => { setVoiceOpen(false); setVoiceTick((n) => n + 1); }} songTitle={d.title || tx('Tu canción')} songKey={d.key + (md.minor ? 'm' : '')} content=""
        onApply={(t) => { set({ key: SHARP_NOTES[((SHARP_NOTES as readonly string[]).indexOf(d.key) + t + 12) % 12]! }); setVoiceOpen(false); setVoiceTick((n) => n + 1); }} />
    </div>
  );
}
