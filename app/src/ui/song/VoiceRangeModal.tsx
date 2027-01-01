// «El tono para tu voz» (voice-range-modal de la app actual): cantas un «aaa» de grave a agudo durante 8 s, se
// guarda tu tesitura y te dice en qué tono te queda mejor la canción y con qué cejilla tocarla con acordes fáciles.
import { micSource } from '../../audio/micInput';
import { useEffect, useRef, useState } from 'react';
import { ensureAudio } from '../../audio/synth';
import { detectPitchAutocorrelation } from '../../features/learn/micDetect';
import { bestKeyForVoice, finishVoiceRange, midiName, readVoiceRange, voiceMidi } from '../../features/song/voiceRange';
import { bestEasyCapo } from '../../music/easy';
import { formatChordDisplay } from '../../music/notes';
import { usePrefs } from '../../state/prefs';
import { MicSwitch } from '../controls';
import { MicLevelMeter } from '../common/MicLevelMeter';

export function VoiceRangeModal({ open, onClose, songTitle, songKey, content, onApply }: {
  open: boolean; onClose(): void; songTitle: string; songKey: string; content: string;
  /** applyVoiceKey: tono y cejilla para la canción. */
  onApply(transpose: number, capo: number): void;
}) {
  const { store, prefs, tr } = usePrefs();
  const { tx } = tr;
  const [msg, setMsg] = useState('');
  const [, setTick] = useState(0);
  const [measuring, setMeasuring] = useState(false);
  const cap = useRef<{ stream: MediaStream; raf: number; timer: number } | null>(null);

  const stop = () => {
    const c = cap.current; if (!c) return;
    cancelAnimationFrame(c.raf); clearTimeout(c.timer);
    c.stream.getTracks().forEach((t) => t.stop());
    cap.current = null; setMeasuring(false);
  };
  useEffect(() => { if (!open) { stop(); setMsg(''); } }, [open]);
  useEffect(() => stop, []);
  if (!open) return null;

  const close = () => { stop(); onClose(); };
  const vr = readVoiceRange(store.readScores());
  const best = vr ? bestKeyForVoice(vr, songKey) : null;
  const capo = best ? bestEasyCapo(content, best.t) : 0;
  const show = (c: string) => formatChordDisplay(c, prefs.notation);

  const start = async () => {
    if (cap.current) return;
    try {
      const ctx = ensureAudio(); if (!ctx || !navigator.mediaDevices?.getUserMedia) throw new Error('sin micrófono');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: false } });
      const src = micSource(ctx, stream);
      const an = ctx.createAnalyser(); an.fftSize = 4096; src.connect(an);
      const buf = new Float32Array(an.fftSize);
      const notes: number[] = [];
      cap.current = { stream, raf: 0, timer: 0 }; setMeasuring(true);
      const t0 = performance.now();
      const loop = () => {
        if (!cap.current) return;
        an.getFloatTimeDomainData(buf);
        const m = voiceMidi(detectPitchAutocorrelation(buf, ctx.sampleRate));
        if (m != null) { notes.push(m); setMsg(tx(`Oigo: ${midiName(m, prefs.notation)} · quedan ${Math.max(0, 8 - Math.floor((performance.now() - t0) / 1000))} s`)); }
        cap.current.raf = requestAnimationFrame(loop);
      };
      loop();
      cap.current.timer = window.setTimeout(() => {
        stop();
        try { src.disconnect(); } catch { /* ya desconectado */ }
        const r = finishVoiceRange(store, notes);
        setMsg(tx(r.ok ? '¡Listo!' : r.msg));
        setTick((n) => n + 1);
      }, 8000);
    } catch { setMsg(tx('No pude acceder al micrófono.')); }
  };

  return (
    <div id="voice-range-modal" className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={(e) => { if (e.target === e.currentTarget) close(); }}
      onKeyDown={(e) => { if (e.key === 'Escape') close(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="voice-range-title" className="lt-win lt-dlg bg-[#FFFDF9] rounded-2xl w-full max-w-sm p-4 shadow-2xl border border-[#E6DEC8]">
        <div className="flex items-center gap-2 mb-2">
          <h3 id="voice-range-title" className="text-sm font-extrabold text-stone-900"><i className="fa-solid fa-microphone-lines text-emerald-600 mr-1.5" aria-hidden="true"></i>{tx('El tono para tu voz')}</h3>
          <span className="flex-1"></span><MicSwitch remember={false} id="voice-range-btn" on={measuring} onChange={() => { if (measuring) { stop(); setMsg(''); } else void start(); }} label={tx('Medir mi voz')} />
          <button type="button" onClick={close} autoFocus className="w-7 h-7 rounded-lg bg-stone-100 text-stone-700 text-xs" aria-label={tx('Cerrar')}><i className="fa-solid fa-xmark" aria-hidden="true"></i></button>
        </div>
        <div id="voice-range-body">
          <p className="text-xs text-stone-600">{tx('Canta un «aaa» deslizando la voz desde tu nota más grave cómoda hasta la más aguda cómoda, sin forzar. Tienes 8 segundos.')}</p>
          <p className="text-xs font-bold text-stone-800 mt-1.5">{measuring ? tx('Escuchando…') : <>{vr ? tx('Volver a medir mi voz') : tx('Medir mi voz')}: {tx('enciende el micrófono arriba.')}</>}</p>
          <div id="voice-range-status" className="text-[11px] text-stone-600 mt-1.5 min-h-[1rem]" aria-live="polite">{msg}</div>
          <MicLevelMeter tx={tx} className="mt-1.5" />
          {vr && <div className="mt-2 text-xs text-stone-800">{tx('Tu tesitura cómoda:')} <b>{midiName(vr.low, prefs.notation)}</b> {tx('a')} <b>{midiName(vr.high, prefs.notation)}</b> ({vr.high - vr.low} {tx('semitonos')}).</div>}
          {best && (
            <div className="mt-3 rounded-xl border-2 border-emerald-300 bg-emerald-50 p-3">
              <div className="text-[11px] font-extrabold uppercase text-emerald-800">{tx('Para')} «{songTitle}»</div>
              <div className="text-sm text-stone-800 mt-1">{tx('Te queda mejor en')} <b>{show(best.key)}</b> ({best.t === 0 ? tx('el tono original') : `${best.t > 0 ? '+' : ''}${best.t} ${tx('semitonos')}`}).</div>
              <div className="text-sm text-stone-800">{capo ? <>{tx('Pon la cejilla en el traste')} <b>{capo}</b> {tx('para tocarla con acordes fáciles.')}</> : tx('Puedes tocarla sin cejilla con acordes abiertos.')}</div>
              {capo ? (
                <div className="mt-2 grid gap-1.5">
                  <button type="button" id="voice-apply-capo" onClick={() => { stop(); onApply(best.t, capo); }} className="w-full py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">{tx('Aplicar con cejilla en el')} {capo}</button>
                  <button type="button" id="voice-apply-nocapo" onClick={() => { stop(); onApply(best.t, 0); }} className="w-full py-2 rounded-xl bg-white border border-emerald-400 text-emerald-800 text-xs font-bold">{tx('Aplicar sin cejilla')} ({tx('acordes en')} {show(best.key)})</button>
                  <p className="text-[10px] text-stone-500">{tx('Con cejilla verás los mismos acordes de siempre: la cejilla es la que sube el tono.')}</p>
                </div>
              ) : <button type="button" id="voice-apply-capo" onClick={() => { stop(); onApply(best.t, 0); }} className="mt-2 w-full py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">{tx('Aplicar a la canción')}</button>}
              <p className="text-[10px] text-stone-500 mt-1">{tx('Es una estimación: no conocemos la melodía exacta de cada canción. Si te sigue costando, prueba un semitono arriba o abajo.')}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
