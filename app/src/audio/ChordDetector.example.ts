// Ejemplo de integración del ChordDetector en el bucle de un juego tipo Guitar Hero.
// No lo importa la app: sirve de guía (y tsc lo comprueba). El reloj del juego es el del AudioContext.
import { ChordDetector, type ChordEvaluation, type TimingGrade } from './ChordDetector';
import { readMicGain } from './micInput';

export interface ChartNote { time: number; chord: string } // segundos desde el inicio de la canción
export interface Judgement { note: ChartNote; grade: TimingGrade; quality: ChordEvaluation['quality']; offsetMs: number }

/**
 * Arranca la partida. Llámalo desde el botón «Jugar» (gesto del usuario: lo exige iOS para el audio y el micrófono).
 * Devuelve una función para parar.
 */
export async function playChordChart(
  chart: ChartNote[],
  ui: { onFrame?: (ev: ChordEvaluation, songTime: number) => void; onJudge: (j: Judgement) => void; onCalibrating?: (on: boolean) => void },
  latencyOffsetMs = Number(localStorage.getItem('trasteo_chord_latency_ms') || 0),
): Promise<() => void> {
  const detector = new ChordDetector({ latencyOffsetMs, inputGain: readMicGain() });
  await detector.start();

  // 1,5 s de silencio para medir el ruido de la sala («no toques todavía»).
  ui.onCalibrating?.(true);
  await detector.calibrateNoiseFloor(1500);
  ui.onCalibrating?.(false);

  const ctx = detector.audioContext!;
  const songStart = ctx.currentTime + 2; // 2 s de cuenta atrás
  // La confirmación llega ~150-450 ms después del rasgueo (ventana de análisis + histéresis): se espera ese margen
  // antes de dar una nota por fallada; el acierto se juzga con ev.timestamp (el momento del rasgueo), no con la hora actual.
  const lookBehind = detector.opts.goodWindowMs / 1000 + 0.45;
  let next = 0; // primera nota aún sin juzgar
  let raf = 0;

  const frame = () => {
    const songTime = ctx.currentTime - songStart;
    // Notas cuya ventana ya pasó sin acierto: fallo.
    while (next < chart.length && songTime > chart[next]!.time + lookBehind) {
      ui.onJudge({ note: chart[next]!, grade: 'miss', quality: 'none', offsetMs: NaN });
      next++;
    }
    if (next >= chart.length) { stop(); return; }

    // Se evalúa siempre contra el acorde de la nota pendiente más próxima.
    const note = chart[next]!;
    const ev = detector.evaluateTargetChord(note.chord);
    ui.onFrame?.(ev, songTime);

    if (ev.justHit) {
      const hitSongTime = ev.timestamp - songStart; // momento del rasgueo, ya corregido con latencyOffsetMs
      const grade = detector.judge(ev, songStart + note.time);
      if (grade !== 'miss') {
        ui.onJudge({ note, grade, quality: ev.quality, offsetMs: Math.round((hitSongTime - note.time) * 1000) });
        next++;
      }
      // Un rasgueo correcto demasiado pronto (fuera de ±220 ms) no consume la nota: el jugador puede repetirlo.
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  function stop() {
    cancelAnimationFrame(raf);
    detector.stop(); // para el micrófono, desconecta los nodos y cierra el AudioContext
  }
  return stop;
}

/*
Uso:
  const chart = [{ time: 0, chord: 'G' }, { time: 2, chord: 'D' }, { time: 4, chord: 'Em' }, { time: 6, chord: 'C' }];
  playBtn.onclick = async () => {
    const stop = await playChordChart(chart, {
      onCalibrating: (on) => (hint.textContent = on ? 'Silencio un momento…' : '¡Toca!'),
      onFrame: (ev) => (meter.style.width = `${Math.round(ev.score * 100)}%`),
      onJudge: (j) => console.log(j.note.chord, j.grade, j.quality, j.offsetMs, 'ms'),
    });
    quitBtn.onclick = stop;
  };
*/
