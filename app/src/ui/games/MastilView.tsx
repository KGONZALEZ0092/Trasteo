// «Héroe del Mástil» (#view-game de Trasteo clásico): el juego tipo Guitar Hero, con su banda, sus 23 estilos,
// 4 dificultades, notas o acordes, modo «Canción» y micrófono (acordes con el detector de la v3).
// El anuncio de prueba de la clásica no se muestra (pendiente de decidir la publicidad, como en el resto de la v3).
import { RotateHint } from './RotateHint';
import { MicSwitch, micPrefOff } from '../controls';
import { MicLevelMeter } from '../common/MicLevelMeter';
import { ShareCardButton } from './ShareCard';
import { routineWarmDone } from '../../features/learn/rhythms';
import { applyStreakFire } from './streakFire';
import { RHYTHM_CATS, rhythmGridIcons } from '../../features/learn/rhythms';
const RHYTHM_CAT_ORDER = [...RHYTHM_CATS.filter((c) => c.id === 'pop'), ...RHYTHM_CATS.filter((c) => c.id !== 'pop')];
import { RHYTHM_LIBRARY } from '../../features/learn/rhythmData';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MIC_GAINS, micSource, readMicGain, writeMicGain } from '../../audio/micInput';
import { ensureAudio, playAcousticString, playBassNote, playGameDrum, playKick } from '../../audio/synth';
import { getSupabase } from '../../data/supabase';
import {
  DIFFICULTY, DIR_ICON, GAME_ROOTS, GAME_STARS_KEY, gradeFor, mergeStars, readStars, type RoundResult, GAME_SCALES, GAME_SETTINGS_KEY, GAME_STYLES, LANE_THEMES, MIC_LATENCY_KEY, MastilGame,
  practiceFromRhythm, practiceRhythm, styleRhythm, readGameSettings, registerRhythmStyle, readMicLatency, type Difficulty, type GameAudio, type ItemMode, type SongChords,
} from '../../features/games/mastil';
import { MastilMic } from '../../features/games/mastilMic';
import { pushUserScores, recordGameScore } from '../../features/games/scores';
import { bumpPracticeHistory, pathRecord } from '../../features/learn/learn';
import { syncWeeklyTasks, weeklyEvent } from '../../features/progress/weekly';
import { micAutoDecision, micAvailable, micRemember } from '../../features/tuner/mic';
import { accentHex, chordDiagramSvg } from '../../music/diagram';
import { formatChordDisplay } from '../../music/notes';
import { useAuth } from '../../state/auth';
import { usePrefs } from '../../state/prefs';
import { openView } from '../nav/legacy';
import { presetChangePair } from '../learn/ChangesTab';
import { MicPermissionPopup } from '../tools/MicPermissionPopup';
import { Modal } from '../Modal';
import { FX3D_OPTIONS, useFx3d, type Fx3d } from '../../features/games/fx3d';
/** Letra de la ficha para que el nombre del acorde quepa siempre en su ancho. */
export function gemFontPx(laneW: number, text: string): number {
  const chars = Math.max(1, [...text].length);
  return Math.round(Math.max(8, Math.min(16, (laneW - 8) / (chars * 0.62))) * 10) / 10;
}

const AUDIO: GameAudio = {
  string: (f, d, dl, v) => playAcousticString(f, d, dl, v),
  drum: (k, dl, v) => playGameDrum(k, dl, v),
  kick: (dl, v) => playKick(dl, v),
  bass: (n, d, dl, v) => playBassNote(n, d, dl, v),
};
const clampBpm = (b: number) => Math.max(45, Math.min(180, Math.round(b)));
/** ¿Pantalla de escritorio? (el juego a la izquierda y los ajustes en una columna a la derecha). */
function useWide(): boolean {
  const q = '(min-width: 1024px)';
  const [w, setW] = useState(() => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(q).matches);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const m = window.matchMedia(q); const on = () => setW(m.matches);
    m.addEventListener('change', on); return () => m.removeEventListener('change', on);
  }, []);
  return w;
}
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export interface MastilStart { style?: string; difficulty?: Difficulty; chords?: boolean; goal?: string; song?: SongChords; bpm?: number }

/** song: acordes para la opción «Canción» (la canción abierta o, si no hay, la primera). fromSong: se abrió con una
 *  canción abierta, así que empieza en esa opción (como openGuitarHeroGame). */
// Textos de las escalas como en la clásica (applyLanguage): traducidos con sus claves.
const SCALE_KEY: Partial<Record<string, string>> = { pent_minor: 'pentMinor', pent_major: 'pentMajor', blues: 'blues', major: 'major' };

export function MastilView({ onBack, song, fromSong, start }: { onBack(): void; song: SongChords; fromSong: boolean; start?: MastilStart | null }) {
  const { prefs, tr, toast, store } = usePrefs();
  const { t, tx } = tr;
  const { user } = useAuth();
  const show = useCallback((c: string) => formatChordDisplay(c, prefs.notation), [prefs.notation]);

  // ---- Estado del juego (una instancia por pantalla) ----
  const game = useMemo(() => {
    const g = new MastilGame(AUDIO);
    const s = readGameSettings(store.readText(GAME_SETTINGS_KEY));
    g.style = s.style; g.difficulty = s.difficulty; g.bpm = s.bpm; g.barsPerChord = s.barsPerChord; g.practice = s.practice; g.autoTempo = s.autoTempo; g.bandGrow = s.bandGrow !== false;
    g.song = song;
    if (fromSong) g.scale = 'song';
    return g;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [, setTick] = useState(0);
  const redraw = useCallback(() => setTick((n) => n + 1), []);
  const [, setRunning] = useState(false);

  // Capas que se dibujan en cada fotograma sin React (como en la clásica)
  const notesLayer = useRef<HTMLDivElement>(null);
  const fxLayer = useRef<HTMLDivElement>(null);
  const lanesBg = useRef<HTMLDivElement>(null);
  const hitLine = useRef<HTMLDivElement>(null);
  const prompt = useRef<HTMLSpanElement>(null);
  const hud = { score: useRef<HTMLSpanElement>(null), combo: useRef<HTMLSpanElement>(null), acc: useRef<HTMLSpanElement>(null), energy: useRef<HTMLDivElement>(null), mult: useRef<HTMLSpanElement>(null), band: useRef<HTMLSpanElement>(null) };

  const stageRef = useRef<HTMLDivElement>(null);
  const padsRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  // Efectos 3D del Héroe: «flat» (como antes), «soft» (pista en perspectiva) o «full» (además botones que se hunden y sacudidas).
  const { level: fx3d, fx: fxWanted, reduced: reducedMotion, set: setFx3d } = useFx3d();
  // Si el móvil va lento se baja un nivel solo durante esta partida (no se guarda).
  const [fxCap, setFxCap] = useState<Fx3d | null>(null);
  const fx: Fx3d = fxWanted === 'flat' ? 'flat' : (fxCap ?? fxWanted);
  const fxRef = useRef(fx); fxRef.current = fx;
  const fps = useRef({ last: 0, sum: 0, n: 0, slow: 0 });
  const prevCombo = useRef(0);
  const updateHud = useCallback(() => {
    applyStreakFire(stageRef.current, game.combo, prevCombo.current, (n) => `🔥 ×${n}`);
    if (fxRef.current === 'full' && game.combo > prevCombo.current && game.combo % 10 === 0 && stageRef.current) {
      const st = stageRef.current; st.classList.remove('gh-shake'); void st.offsetWidth; st.classList.add('gh-shake');
    }
    prevCombo.current = game.combo;
    if (hud.score.current) hud.score.current.textContent = String(game.score);
    if (hud.combo.current) hud.combo.current.textContent = `${game.combo}x`;
    if (hud.acc.current) hud.acc.current.textContent = game.accuracyText(t('ready'));
    const en = hud.energy.current;
    if (en) { en.style.width = `${Math.round(game.energy)}%`; en.style.background = game.energy < 25 ? '#f43f5e' : game.energy < 50 ? '#f59e0b' : 'rgb(var(--ac-400))'; }
    if (hud.mult.current) { const m = game.multiplier(); hud.mult.current.textContent = `×${m}`; hud.mult.current.style.color = m >= 4 ? '#f472b6' : m >= 3 ? '#fbbf24' : m >= 2 ? '#34d399' : '#71717a'; }
    const bd = hud.band.current;
    if (bd) Array.from(bd.children).forEach((el, i) => { (el as HTMLElement).style.opacity = game.bandLevel >= i + 1 ? '1' : '0.25'; });
  }, [game, t]); // eslint-disable-line react-hooks/exhaustive-deps

  const spawnFx = useCallback((lane: number, isHit: boolean, labelText: string) => {
    const bg = lanesBg.current, fx = fxLayer.current;
    const col = bg?.children[lane] as HTMLElement | undefined;
    if (col) { col.classList.remove('gh-lane-flash'); void col.offsetWidth; col.classList.add('gh-lane-flash'); }
    if (fxRef.current !== 'flat' && isHit) {
      const pad = padsRef.current?.children[lane] as HTMLElement | undefined;
      if (pad) { pad.classList.remove('on'); void pad.offsetWidth; pad.classList.add('on'); }
    }
    if (!fx) return;
    // En 3D la pista ocupa el 88 % central: el efecto sale sobre su carril.
    const leftPct = fxRef.current === 'flat' ? lane * 20 + 10 : 4 + 0.92 * (lane * 20 + 10);
    const th = LANE_THEMES[((lane % LANE_THEMES.length) + LANE_THEMES.length) % LANE_THEMES.length]!;
    const ring = document.createElement('div');
    ring.className = `gh-hit-ring ${isHit ? '' : 'miss'}`;
    ring.style.left = `${leftPct}%`; ring.style.bottom = '46px';
    fx.appendChild(ring);
    if (isHit) {
      const sparkColors = ['#34D399', accentHex(400), accentHex(200), '#38BDF8', '#F472B6'];
      for (let s = 0; s < 8; s++) {
        const angle = (Math.PI * 2 * s) / 8 + (Math.random() - 0.5) * 0.35;
        const dist = 28 + Math.random() * 24;
        const spark = document.createElement('span');
        spark.className = 'gh-spark';
        spark.style.left = `${leftPct}%`; spark.style.bottom = '68px';
        spark.style.background = sparkColors[s % sparkColors.length]!;
        spark.style.boxShadow = `0 0 10px ${th.glow}`;
        spark.style.setProperty('--dx', `${(Math.cos(angle) * dist).toFixed(1)}px`);
        spark.style.setProperty('--dy', `${(Math.sin(angle) * dist - 14).toFixed(1)}px`);
        fx.appendChild(spark);
        setTimeout(() => spark.remove(), 560);
      }
    }
    const pop = document.createElement('div');
    pop.className = `gh-score-pop ${isHit ? '' : 'miss'}`;
    pop.style.left = `${leftPct}%`; pop.style.bottom = '72px';
    pop.textContent = labelText;
    fx.appendChild(pop);
    setTimeout(() => { ring.remove(); pop.remove(); }, 680);
    if (isHit && hitLine.current) {
      hitLine.current.classList.add('gh-hit-line-active');
      setTimeout(() => hitLine.current?.classList.remove('gh-hit-line-active'), 300);
    }
  }, []);

  const nextLabel = tx('Siguiente:');
  const holdLabel = tx('Para seguir, toca:');
  const renderNotes = useCallback(() => {
    const layer = notesLayer.current;
    if (!layer) return;
    const H = layer.clientHeight || 340;
    const hitY = H - 60;
    const laneW = (layer.clientWidth || 300) * 0.16;
    const pxPerSec = Math.max(hitY / 2.6, 30 / game.stepDur());
    const tt = game.curT;
    const good = game.windows().good;
    // Líneas de tiempo: marcada en el 1 de cada compás, suave en los demás tiempos, con el número del tiempo.
    const beat = game.beatDur(), beats = game.cfg().beats;
    let grid = '';
    for (let b = Math.max(0, Math.floor((tt - (H - hitY) / pxPerSec) / beat)); b * beat <= tt + (hitY + 30) / pxPerSec; b++) {
      const y = hitY - (b * beat - tt) * pxPerSec;
      if (y < -10 || y > H + 10) continue;
      const first = b % beats === 0;
      grid += `<div class="gh-beat-line absolute inset-x-0 ${first ? 'gh-bar-line' : ''}" style="top:${y.toFixed(1)}px;height:${first ? 2 : 1}px;background:rgba(255,255,255,${first ? 0.35 : 0.08})"></div>`
        + `<div class="absolute left-0.5 text-[9px] font-mono font-bold ${first ? 'text-amber-300' : 'text-zinc-500'}" style="top:${(y - 11).toFixed(1)}px">${(b % beats) + 1}</div>`;
    }
    // Aviso del próximo cambio de acorde, con un compás de antelación.
    const nx = tt >= 0 && game.itemMode === 'chords' ? game.nextChange(tt) : null;
    const nextHtml = nx && nx.inSec <= game.barSteps() * game.stepDur() + 0.01
      ? `<div id="gh-next-chord" class="absolute top-1 inset-x-0 text-center"><span class="px-2 py-0.5 rounded-lg bg-zinc-950/80 border border-amber-400/60 text-amber-200 text-xs font-extrabold">${nextLabel} ${show(nx.chord)}</span></div>` : '';
    const holdHtml = game.hold ? `<div id="gh-hold" class="absolute inset-x-0 top-1/3 text-center"><span class="px-3 py-1 rounded-xl bg-zinc-950/85 border border-emerald-400/70 text-emerald-200 text-sm font-extrabold">${holdLabel} ${show(game.hold.chord)}</span></div>` : '';
    const tail = (n: { lane: number }, top: number, bottom: number) => {
      const th = LANE_THEMES[n.lane % LANE_THEMES.length]!;
      return bottom - top > 2 ? `<div class="gh-sustain-tail absolute rounded-full" style="left:${n.lane * 20 + 8}%;width:4%;top:${top.toFixed(1)}px;height:${(bottom - top).toFixed(1)}px;background:${th.glow};box-shadow:0 0 12px ${th.glow};opacity:.85"></div>` : '';
    };
    const overlay = (game.hold ? holdHtml : nextHtml) + (tt < 0 ? `<div class="absolute inset-x-0 top-1/3 text-center text-5xl font-extrabold text-amber-300 drop-shadow-[0_0_18px_rgb(var(--ac-400)/0.8)]">${Math.max(1, Math.ceil(-tt / game.beatDur()))}</div>` : '');
    if (overlayRef.current) overlayRef.current.innerHTML = overlay;
    layer.innerHTML = grid + game.notes.map((n) => {
      if (n.dur && n.held === 'on') {
        // Nota sostenida: la estela vibra y salen chispas continuas en la línea de golpeo, como en los juegos de guitarra.
        const th = LANE_THEMES[n.lane % LANE_THEMES.length]!;
        const left = n.lane * 20 + 10;
        return tail(n, Math.max(0, hitY - (n.t + n.dur - tt) * pxPerSec), hitY).replace('gh-sustain-tail', 'gh-sustain-tail gh-held').replace('style="', `style="--hc:${th.glow};`)
          + `<div class="gh-hold-fx" style="left:${left}%;top:${hitY}px;--hc:${th.glow}"><i></i><i></i><i></i><i></i><i></i><i></i><b></b></div>`;
      }
      if (n.result === 'perfect' || n.result === 'good') return '';
      const y = hitY - (n.t - tt) * pxPerSec;
      if (y < -30 || y > H + 20) return '';
      const th = LANE_THEMES[n.lane % LANE_THEMES.length]!;
      const arrow = n.strumDir ? DIR_ICON[n.strumDir] : '';
      const inZone = Math.abs(n.t - tt) <= good;
      const missed = n.result === 'miss';
      const fs = gemFontPx(laneW, show(n.label) + (arrow ? ' ' : ''));
      return (n.dur && !missed ? tail(n, y - n.dur * pxPerSec, y) : '') + `<div style="left:${n.lane * 20 + 2}%; top:${y.toFixed(1)}px; width:16%; font-size:${fs}px; --note-glow:${th.glow}; box-shadow: 0 4px 16px ${th.glow}, inset 0 1px 0 rgba(255,255,255,0.45)" class="gh-note-gem absolute -translate-y-1/2 py-1 rounded-xl ${th.bg} border ${th.border} text-center font-extrabold whitespace-nowrap overflow-hidden leading-tight ${missed ? 'opacity-30 grayscale' : ''} ${inZone && !missed ? 'scale-110 ring-2 ring-amber-200/90 brightness-110' : ''} ${n.accent && !missed ? 'outline outline-1 outline-white/70' : ''}">${esc(show(n.label))}<span class="font-black">${arrow}</span></div>`;
    }).join('');
  }, [game, show, nextLabel, holdLabel]);

  // ---- Micrófono ----
  const mic = useRef<MastilMic | null>(null);
  const progressRef = useRef<() => void>(() => {});
  const [micOn, setMicOn] = useState(false);
  const [askMic, setAskMic] = useState(false);
  const [pitchText, setPitchText] = useState('Mic: --');
  // Último acorde fallado con el micrófono: se ve unos segundos.
  const [wrongText, setWrongText] = useState('');
  useEffect(() => { if (!wrongText) return; const id = window.setTimeout(() => setWrongText(''), 2200); return () => window.clearTimeout(id); }, [wrongText]);
  const [latency, setLatency] = useState(() => readMicLatency(store.readText(MIC_LATENCY_KEY)));
  const latencyRef = useRef(latency); latencyRef.current = latency;
  const alive = useRef(true);
  const [weak, setWeak] = useState<ReturnType<MastilGame['weakSpots']> | null>(null);
  const [round, setRound] = useState<{ res: RoundResult; best: RoundResult; improved: boolean; score: number; combo: number } | null>(null);
  const finishRef = useRef<(e: 'done' | 'fail') => void>(() => {});
  const starKey = () => `${game.style}|${game.itemMode}|${game.scale === 'song' ? game.song.title : game.root + game.scale}`;
  const bestHere = readStars(store.readText(GAME_STARS_KEY))[starKey()];

  // ---- Bucle de fotogramas ----
  const raf = useRef(0);
  const frame = useCallback(() => {
    if (!game.running) return;
    const r = game.frame(mic.current ? mic.current.grace() : 0);
    if (r.missed || r.sustained !== null) updateHud();
    if (fxRef.current !== 'flat') {
      // Si el móvil no llega a ~45 fps durante 3 s, baja un nivel de efectos.
      // Se mide frame a frame y se ignoran los huecos (pausa, pestaña oculta); solo si va muy lento (<30 fps)
      // durante dos tandas seguidas se pasa de 3D total a 3D suave en esta partida. Nunca se pasa a plano solo.
      const f = fps.current, now = performance.now(), dt = now - f.last; f.last = now;
      if (dt > 0 && dt < 200) {
        f.sum += dt; f.n++;
        if (f.n >= 180) {
          const slow = 1000 / (f.sum / f.n) < 30; f.slow = slow ? f.slow + 1 : 0; f.sum = 0; f.n = 0;
          if (f.slow >= 2 && fxRef.current === 'full') { f.slow = 0; setFxCap('soft'); toast(tx('El equipo va justo: efectos en 3D suave en esta partida.')); }
        }
      }
    }
    if (r.sustained !== null) spawnFx(r.sustained, true, 'SOSTENIDO');
    if (r.ended) { renderNotes(); finishRef.current(r.ended); return; }
    if (r.tempoUp) { toast(tx(`Tempo: ${r.tempoUp} BPM`)); redraw(); }
    if (prompt.current) {
      const tt = game.curT;
      prompt.current.textContent = tt < 0 ? 'Prepárate…' : `${game.cfg().name.split(' (')[0]} · ${show(game.chordForStep(Math.max(0, Math.floor(tt / game.stepDur()))))}`;
    }
    renderNotes();
    progressRef.current();
    raf.current = requestAnimationFrame(frame);
  }, [game, renderNotes, show, updateHud, toast, tx, spawnFx]); // eslint-disable-line react-hooks/exhaustive-deps

  const hitAt = useCallback((lane: number, tt: number, fromMic = false) => {
    ensureAudio();
    const r = game.hitAt(lane, tt, fromMic);
    if (r) spawnFx(r.lane, r.ok, r.text);
    updateHud();
  }, [game, spawnFx, updateHud]);
  const hitLane = useCallback((lane: number) => hitAt(lane, game.running ? game.now() : 0), [game, hitAt]);
  const releaseLane = useCallback((lane: number) => { const r = game.releaseLane(lane); if (r) { spawnFx(r.lane, false, r.text); updateHud(); } }, [game, spawnFx, updateHud]);

  /** stopGuitarHeroLoop: guarda el récord, el progreso del día, el Camino y el reto semanal. */
  const stopLoop = useCallback(() => {
    if (game.running || game.score) {
      try {
        const rec = recordGameScore(store, 'gh', game.score, game.bestCombo, game.difficulty);
      if (game.attempts >= 8) { const rt = routineWarmDone(store, 'mastil'); if (rt) setTimeout(() => toast(tx(rt)), 1600); }
        if (rec) {
          toast(tx('¡Nuevo récord en el Mástil!'));
          if (user) void pushUserScores(getSupabase(), user.id, user.name, store, prefs);
        }
        if (game.attempts >= 8) bumpPracticeHistory(store, 'gh', Math.round(game.hits / game.attempts * 100));
        if (game.hits >= 20 && game.hits / Math.max(1, game.attempts) >= 0.65) {
          const p = pathRecord(store, 'mastil:' + game.style);
          if (p) setTimeout(() => toast(tx(p)), 1200);
          const w = weeklyEvent(store, 'mastil:' + game.style);
          if (w) setTimeout(() => toast(tx(w)), 1800);
          // Ritmo de Aprende: cuenta también como el paso de ritmo del Camino y del reto semanal (antes, en el Salto).
          const rr = game.style.startsWith('ritmo-') ? RHYTHM_LIBRARY.find((r) => r.id === game.style.slice(6)) : undefined;
          if (rr?.mastil) { // el paso del Camino o del reto que pedía el estilo propio del juego equivalente
            const p3 = pathRecord(store, 'mastil:' + rr.mastil); if (p3) setTimeout(() => toast(tx(p3)), 1300);
            const w3 = weeklyEvent(store, 'mastil:' + rr.mastil); if (w3) setTimeout(() => toast(tx(w3)), 1900);
          }
          const ref = rr?.salto ?? null;
          if (ref) {
            const p2 = pathRecord(store, 'salto:' + ref); if (p2) setTimeout(() => toast(tx(p2)), 1400);
            const w2 = weeklyEvent(store, 'salto:' + ref); if (w2) setTimeout(() => toast(tx(w2)), 2000);
          }
          if (user) void syncWeeklyTasks(getSupabase(), store);
        }
      } catch { /* sin almacenamiento */ }
    }
    if (game.running || game.finished || game.failed) setWeak(game.weakSpots());
    game.stop();
    cancelAnimationFrame(raf.current);
    setRunning(false);
  }, [game, prefs, store, toast, tx, user]);

  const resetScore = useCallback(() => {
    stopLoop();
    setWeak(null);
    game.reset();
    if (notesLayer.current) notesLayer.current.innerHTML = '';
    if (prompt.current) prompt.current.textContent = 'Golpea aquí';
    updateHud();
  }, [game, stopLoop, updateHud]);

  finishRef.current = (e) => {
    const score = game.score, combo = game.bestCombo;
    stopLoop();
    const res = game.result();
    const m = mergeStars(store.readText(GAME_STARS_KEY), starKey(), res);
    if (m.improved && res.stars > 0) store.writeText(GAME_STARS_KEY, m.json);
    setRound({ res, best: m.best, improved: m.improved && res.stars > 0, score, combo });
    void e;
    redraw();
  };
  const toggleLoop = useCallback(() => {
    if (game.running) { game.pausedT = game.now(); stopLoop(); return; }
    ensureAudio();
    if (game.finished || game.failed) { game.reset(); updateHud(); }
    setRound(null);
    setWeak(null);
    game.start();
    setRunning(true);
    raf.current = requestAnimationFrame(frame);
  }, [frame, game, stopLoop, updateHud]);

  const stopMic = useCallback(() => {
    mic.current?.stop();
    mic.current = null;
    game.micOn = false;
    setMicOn(false);
    setPitchText('Mic: --');

  }, []);
  const startMic = useCallback(async () => {
    if (mic.current) return;
    if (!micAvailable()) { toast(tx('Tu navegador no permite usar el micrófono')); return; }
    const c = ensureAudio();
    if (!c) return;
    try {
      // Sin cancelación de eco: en móviles apagaba la guitarra mientras sonaba la batería.
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      if (!alive.current) { stream.getTracks().forEach((tk) => tk.stop()); return; }
      mic.current = new MastilMic(c, stream, micSource(c, stream), game, () => latencyRef.current,
        { hit: (lane, tt) => hitAt(lane, tt, true), pitch: setPitchText, level: () => {}, onset: (w, l) => { calibOnsets.current?.push({ t: w, l }); }, wrong: (h, e) => setWrongText(`${tx('Has tocado')} ${h} · ${tx('tocaba')} ${e}`) }, show);
      micRemember(store, true);
      game.micOn = true;
      setMicOn(true);
      toast(tx('Micro activo: toca tu guitarra. Mejor con auriculares.'));
    } catch (e) {
      const name = (e as { name?: string })?.name;
      if (name === 'NotAllowedError' || name === 'SecurityError') micRemember(store, false);
      toast(tx('No pude acceder al micrófono: revisa el permiso'));
    }
  }, [game, hitAt, show, store, toast, tx]);
  // Calibración: 4 clics de entrada y 8 clics; el jugador rasguea en cada uno. Con lo que tarda en oírse cada rasgueo
  // se ajusta el retraso y, si se oye flojo, se sube la sensibilidad del micrófono.
  const calibOnsets = useRef<{ t: number; l: number }[] | null>(null);
  const [calibrating, setCalibrating] = useState(false);
  const calibrate = () => {
    if (!mic.current || calibrating) return;
    if (game.running) { game.pausedT = game.now(); stopLoop(); }
    ensureAudio();
    const beat = 60 / 90, lead = 0.8, now = performance.now() / 1000, clicks: number[] = [];
    for (let i = 0; i < 12; i++) {
      const d = lead + i * beat;
      AUDIO.string(i === 0 || i === 4 ? 1760 : 1320, 0.04, d, i < 4 ? 0.06 : 0.09);
      if (i >= 4) clicks.push(now + d);
    }
    calibOnsets.current = [];
    setCalibrating(true);
    toast(tx('Escucha 4 clics y luego rasguea un acorde en cada uno de los 8 siguientes'));
    window.setTimeout(() => {
      const ons = calibOnsets.current || [];
      calibOnsets.current = null;
      setCalibrating(false);
      if (!alive.current) return;
      const diffs: number[] = [], levels: number[] = [];
      clicks.forEach((c) => {
        let best: { t: number; l: number } | null = null;
        ons.forEach((o) => { const d = o.t - c; if (d > -0.12 && d < 0.4 && (!best || Math.abs(d) < Math.abs(best.t - c))) best = o; });
        if (best) { diffs.push((best as { t: number }).t - c); levels.push((best as { l: number }).l); }
      });
      if (diffs.length < 5) { toast(tx('No te he oído bien: acerca la guitarra al micro y vuelve a probar')); return; }
      const med = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]!;
      const lat = Math.max(0, Math.min(0.3, Math.round(med(diffs) * 100) / 100));
      setLatency(lat); store.writeText(MIC_LATENCY_KEY, String(lat));
      const gain = readMicGain(), next = MIC_GAINS.find((g) => g.value > gain);
      if (med(levels) < 15 && next) {
        writeMicGain(next.value);
        stopMic(); window.setTimeout(() => void startMic(), 250);
        toast(tx(`Calibrado: retraso ${Math.round(lat * 1000)} ms. Te oía flojo: he subido la sensibilidad del micro.`));
      } else toast(tx(`Calibrado: retraso ${Math.round(lat * 1000)} ms.`));
    }, (lead + 12 * beat + 0.6) * 1000);
  };
  const toggleMic = () => { if (mic.current) stopMic(); else void startMic(); };
  const changeLatency = (deltaMs: number) => {
    const v = Math.max(0, Math.min(0.3, latency + deltaMs / 1000));
    setLatency(v);
    store.writeText(MIC_LATENCY_KEY, String(v));
  };

  // ---- Controles ----
  const saveSettings = () => store.writeText(GAME_SETTINGS_KEY, JSON.stringify({ style: game.style, difficulty: game.difficulty, bpm: game.tempoTarget || game.bpm, barsPerChord: game.barsPerChord, practice: game.practice, autoTempo: game.autoTempo, ...(game.bandGrow ? {} : { bandGrow: false }) }));
  const setStyle = (st: string) => {
    // Un ritmo de Aprende › Ritmos: se registra y se toca con sus acordes y su tempo, igual que con «Entrenar» desde Ritmos.
    const rid = /^ritmo-(.+)$/.exec(st)?.[1];
    const r = rid ? RHYTHM_LIBRARY.find((x) => x.id === rid) : undefined;
    if (r && !practiceRhythm(st)) registerRhythmStyle(practiceFromRhythm(r, tx(r.name)));
    game.setStyle(st);
    if (r) {
      const seq = r.bars || (r.harm ? r.harm.map((h) => h[1]) : ['C']);
      game.song = { title: tx(r.name), chords: seq.filter((c, i) => seq.indexOf(c) === i), sequence: seq };
      game.scale = 'song'; game.itemMode = 'chords'; game.bpm = Math.max(45, Math.min(180, Math.round(r.bpm)));
    }
    saveSettings(); stopLoop(); game.rebuildPool(); resetScore(); redraw();
  };
  const setDifficulty = (d: Difficulty) => { game.difficulty = d; game.barsPerChord = 0; saveSettings(); stopLoop(); resetScore(); redraw(); };
  const togglePractice = () => { game.practice = !game.practice; saveSettings(); stopLoop(); resetScore(); redraw(); };
  const toggleBandGrow = () => { game.bandGrow = !game.bandGrow; saveSettings(); if (!game.running) game.bandLevel = 3; redraw(); };
  const toggleAutoTempo = () => { game.autoTempo = !game.autoTempo; saveSettings(); stopLoop(); resetScore(); redraw(); };
  const setChordBars = (n: 1 | 2 | 4) => { game.barsPerChord = n; saveSettings(); stopLoop(); resetScore(); redraw(); };
  const changeBpm = (delta: number) => { game.bpm = Math.max(45, Math.min(180, game.bpm + Math.sign(delta) * 5)); saveSettings(); stopLoop(); resetScore(); redraw(); };
  const setMode = (m: ItemMode) => { game.itemMode = m; game.rebuildPool(); if (game.running) { stopLoop(); resetScore(); } redraw(); };
  const setRoot = (r: string) => { game.root = r; game.rebuildPool(); resetScore(); redraw(); };
  const setScale = (s: MastilGame['scale']) => { game.scale = s; game.rebuildPool(); resetScore(); redraw(); };

  // ---- Al abrir ----
  useEffect(() => {
    alive.current = true;
    game.rebuildPool();
    if (start?.style && GAME_STYLES[start.style]) { game.setStyle(start.style); saveSettings(); game.rebuildPool(); }
    // Un estilo propio del juego (ajustes guardados, Camino, retos): se toca con su ritmo equivalente de Aprende.
    // También con un ritmo guardado de otra vez («ritmo-…»): se recuperan sus acordes, para no quedarse con uno solo.
    {
      const saved = /^ritmo-(.+)$/.exec(game.style)?.[1];
      const r = (saved ? RHYTHM_LIBRARY.find((x) => x.id === saved) : RHYTHM_LIBRARY.find((x) => x.mastil === game.style)) ?? RHYTHM_LIBRARY.find((x) => x.cat === 'pop') ?? RHYTHM_LIBRARY[0]!;
      const id = 'ritmo-' + r.id;
      if (!practiceRhythm(id)) registerRhythmStyle(practiceFromRhythm(r, tx(r.name)));
      game.setStyle(id);
      if (!fromSong) {
        const seq = r.bars || (r.harm ? r.harm.map((h) => h[1]) : ['C']);
        game.song = { title: tx(r.name), chords: seq.filter((c, i) => seq.indexOf(c) === i), sequence: seq };
        game.scale = 'song'; game.itemMode = 'chords'; if (!saved) game.bpm = Math.max(45, Math.min(180, Math.round(r.bpm)));
      }
      saveSettings(); game.rebuildPool();
    }
    if (start?.song) { game.song = start.song; game.scale = 'song'; game.rebuildPool(); }
    if (start?.bpm) game.bpm = Math.max(45, Math.min(180, Math.round(start.bpm)));
    if (start?.chords) { game.itemMode = 'chords'; game.rebuildPool(); }
    if (start?.difficulty) { game.difficulty = start.difficulty; saveSettings(); }
    if (start?.goal) toast(tx(start.goal));
    game.reset();
    updateHud();
    redraw();
    void micAutoDecision(store).then((d) => {
      if (!alive.current || mic.current) return;
      if (micPrefOff()) return; // lo apagaste la última vez: se queda apagado
      if (d === 'start') void startMic();
      else if (d === 'ask') setAskMic(true);
    });
    return () => { alive.current = false; stopLoop(); stopMic(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Teclado: 1-5 o A S D F G tocan los carriles; espacio empieza o pausa.
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.repeat) return;
      const tag = (ev.target as HTMLElement | null)?.tagName || '';
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag)) return;
      const map: Record<string, number> = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4, KeyA: 0, KeyS: 1, KeyD: 2, KeyF: 3, KeyG: 4 };
      if (ev.code in map) { ev.preventDefault(); hitLane(map[ev.code]!); }
      else if (ev.code === 'Space') { ev.preventDefault(); toggleLoop(); }
    };
    const onUp = (ev: KeyboardEvent) => {
      const map: Record<string, number> = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4, KeyA: 0, KeyS: 1, KeyD: 2, KeyF: 3, KeyG: 4 };
      if (ev.code in map) releaseLane(map[ev.code]!);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('keyup', onUp);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('keyup', onUp); };
  }, [hitLane, releaseLane, toggleLoop]);

  // Practicando un ritmo de Aprende: su patrón, dibujado igual que en Ritmos, en un panel flotante que se oculta.
  const practiced = styleRhythm(game.style);
  const [showPattern, setShowPattern] = useState(() => localStorage.getItem('trasteo_gh_pattern') !== '0');
  const togglePattern = () => setShowPattern((v) => { localStorage.setItem('trasteo_gh_pattern', v ? '0' : '1'); return !v; });
  const diag = (label: string) => ({ __html: chordDiagramSvg(label, 'guitar', { compact: true, darkBoard: true, leftHanded: prefs.leftHanded, accent: (s) => accentHex(s) }) });
  const isSong = game.scale === 'song';
  const MODE_ON = 'py-1.5 rounded-lg bg-amber-500 text-zinc-950 font-extrabold text-[11px] transition';
  const MODE_OFF = 'py-1.5 rounded-lg text-zinc-300 font-bold text-[11px] transition';
  const wide = useWide();
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Velocidad en %: sobre el tempo propio del ritmo (o el de la canción).
  const baseBpm = (() => {
    if (fromSong && start?.bpm) return clampBpm(start.bpm);
    const rid = game.style.startsWith('ritmo-') ? game.style.slice(6) : '';
    const r = RHYTHM_LIBRARY.find((x) => x.id === rid);
    return clampBpm(r ? r.bpm : game.cfg().bpm || 96);
  })();
  const curBpm = game.tempoTarget || game.bpm;
  const setSpeed = (f: number) => { game.tempoTarget = 0; game.bpm = clampBpm(baseBpm * f); saveSettings(); stopLoop(); resetScore(); redraw(); };

  // Repetir un tramo de compases de la progresión.
  const cycle = game.cycleBars();
  const [loopFrom, setLoopFrom] = useState(0);
  const [loopBars, setLoopBars] = useState(4);
  const lb = Math.max(1, Math.min(loopBars, cycle)), lf = Math.min(loopFrom, cycle - lb);
  const loopLabel = `${lf + 1}–${lf + lb}`;
  const applyLoop = (on: boolean, from = lf, bars = lb) => { game.loop = on ? { from, bars } : null; stopLoop(); resetScore(); redraw(); };
  const toggleSection = () => applyLoop(!game.loop);

  // Siguiente acorde (tarjeta y carta iluminada) y barra de progreso: se actualizan desde el bucle.
  const [nextInfo, setNextInfo] = useState<{ chord: string; bars: number } | null>(null);
  const nextKey = useRef('');
  const progFill = useRef<HTMLDivElement>(null);
  const progHead = useRef<HTMLDivElement>(null);
  const updateProgress = useCallback(() => {
    const tt = Math.max(0, game.curT), k = game.stepAt(tt), bs = game.barSteps();
    let pos: number;
    if (game.loop || game.endK < 0) { const cyc = game.cycleBars(); pos = ((game.progBar(k) + (k % bs) / bs) % cyc) / cyc; }
    else pos = Math.min(1, k / game.endK);
    const pct = `${(Math.max(0, pos) * 100).toFixed(1)}%`;
    if (progFill.current) progFill.current.style.width = pct;
    if (progHead.current) progHead.current.style.left = pct;
    if (game.itemMode !== 'chords') { if (nextKey.current) { nextKey.current = ''; setNextInfo(null); } return; }
    const nx = game.running && game.curT >= 0 ? game.nextChange(game.curT) : null;
    const chord = nx ? nx.chord : game.chordForStep(game.running ? k : 0);
    const bars = nx ? Math.max(1, Math.ceil((nx.inSec - 0.01) / game.barDur())) : 0;
    const key = `${chord}|${bars}`;
    if (key !== nextKey.current) { nextKey.current = key; setNextInfo({ chord, bars }); }
  }, [game]);
  progressRef.current = updateProgress;
  useEffect(() => { updateProgress(); });

  const liveStars = game.attempts >= 4 ? gradeFor(Math.round((game.hits / game.attempts) * 100), false).stars : (bestHere?.stars ?? 0);
  const heard = pitchText.replace(/^Mic:\s*/, '');
  const nextLane = nextInfo ? game.pool.findIndex((p) => p.label === nextInfo.chord) : -1;
  const styleName = (() => { const r = practiced; return r ? tx(r.name) : tx(game.cfg().name.split(' (')[0]!); })();
  const chordsLine = isSong ? game.song.chords.map(show).join(' · ') : '';
  const SPEEDS = [0.5, 0.75, 1] as const;
  const chip = (on: boolean, extra = '') => `px-2.5 py-1.5 rounded-lg border text-[11px] font-extrabold transition ${on ? 'bg-amber-400 text-zinc-950 border-amber-400' : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:bg-zinc-800'} ${extra}`;
  const card = 'bg-zinc-900/90 border border-zinc-800 rounded-xl p-2.5';
  const cardTitle = 'text-[9px] tracking-[0.12em] font-extrabold text-zinc-500 uppercase mb-1.5';

  const speedChips = (
    <div className="flex flex-wrap items-center gap-1.5">
      {SPEEDS.map((f) => (
        <button key={f} type="button" id={`gh-speed-${Math.round(f * 100)}`} onClick={() => setSpeed(f)} aria-pressed={curBpm === clampBpm(baseBpm * f)} className={chip(curBpm === clampBpm(baseBpm * f))}>{Math.round(f * 100)}%</button>
      ))}
      <button type="button" id="gh-autotempo" aria-pressed={game.autoTempo} onClick={toggleAutoTempo} title={tx('Tempo que sube solo')} className={chip(game.autoTempo)}><i className="fa-solid fa-arrow-trend-up mr-1" aria-hidden="true"></i>{tx(wide ? 'Sube sola' : 'Sube')}</button>
      {!wide && <button type="button" id="gh-loop" aria-pressed={!!game.loop} onClick={toggleSection} title={tx('Repetir un tramo')} className={chip(false, game.loop ? '!bg-violet-500/15 !text-violet-200 !border-violet-400' : '')}><i className="fa-solid fa-repeat mr-1" aria-hidden="true"></i>{tx('Tramo')}</button>}
    </div>
  );

  // Todos los ajustes del juego: en escritorio, en la columna de la derecha; en el móvil, en la ventana «Ajustes».
  const settingsBody = (
    <div className="space-y-2.5 text-[11px]">
      <div>
        <p className={cardTitle}>{tx('Ritmo')}</p>
        <div id="gh-rhythm-bar" className="flex items-center gap-1.5">
          <select id="gh-rhythm-style" value={game.style} onChange={(e) => setStyle(e.target.value)} aria-label={tx('Estilo')} className="flex-1 min-w-0 bg-zinc-950 border border-zinc-800 text-amber-300 rounded-lg px-1.5 py-1.5 font-bold text-[12px] truncate">
            {/* Solo los ritmos de Aprende › Ritmos, en el mismo orden (los estilos propios del juego se convierten a su ritmo). */}
            {RHYTHM_CAT_ORDER.map((c) => (
              <optgroup key={c.id} label={`${tx('Ritmos')} · ${tx(c.name)}`}>
                {RHYTHM_LIBRARY.filter((r) => r.cat === c.id).map((r) => <option key={r.id} value={'ritmo-' + r.id} className="bg-zinc-950">{tx(r.name)}</option>)}
              </optgroup>
            ))}
          </select>
          <button type="button" id="gh-pattern-toggle" onClick={() => togglePattern()} aria-pressed={showPattern} className={'shrink-0 px-2 py-1.5 rounded-lg font-extrabold text-[11px] ' + (showPattern ? 'bg-amber-500 text-zinc-950' : 'bg-zinc-950 border border-zinc-800 text-amber-300')}><i className="fa-solid fa-table-cells mr-1" aria-hidden="true"></i>{tx('Patrón')}</button>
        </div>
      </div>
      <div>
        <p className={cardTitle}>{tx('Juego')}</p>
        <div className="flex flex-wrap items-center gap-1.5">
          <select id="gh-root" value={game.root} disabled={isSong} onChange={(e) => setRoot(e.target.value)} aria-label={tx('Tónica')} className="bg-zinc-950 border border-zinc-800 text-white rounded-lg px-1.5 py-1 font-bold disabled:opacity-50">
            {GAME_ROOTS.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          <select id="gh-scale" value={game.scale} onChange={(e) => setScale(e.target.value as MastilGame['scale'])} aria-label={tx('Escala')} className="min-w-0 flex-1 bg-zinc-950 border border-zinc-800 text-white rounded-lg px-1.5 py-1 font-bold truncate">
            {GAME_SCALES.map((sc) => <option key={sc.value} value={sc.value}>{SCALE_KEY[sc.value] ? t(SCALE_KEY[sc.value]!) : tx(sc.label)}</option>)}
          </select>
          <div className="grid grid-cols-2 gap-0.5 bg-zinc-950 border border-zinc-800 rounded-lg p-0.5 shrink-0 w-32">
            <button type="button" id="gh-mode-notes" onClick={() => setMode('notes')} aria-pressed={game.itemMode === 'notes'} className={game.itemMode === 'notes' ? MODE_ON : MODE_OFF}>{tx('Notas')}</button>
            <button type="button" id="gh-mode-chords" onClick={() => setMode('chords')} aria-pressed={game.itemMode === 'chords'} className={game.itemMode === 'chords' ? MODE_ON : MODE_OFF}>{tx('Acordes')}</button>
          </div>
        </div>
        <div className="flex items-center gap-1.5 mt-1.5">
          <select id="gh-diff" value={game.difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty)} aria-label={tx('Dificultad')} className="flex-1 min-w-0 bg-zinc-950 border border-zinc-800 text-white rounded-lg px-1.5 py-1.5 font-bold">
            {(Object.keys(DIFFICULTY) as Difficulty[]).map((k) => <option key={k} value={k}>{tx(DIFFICULTY[k].name)}</option>)}
          </select>
          <select id="gh-bars" value={game.chordBars()} onChange={(e) => setChordBars(Number(e.target.value) as 1 | 2 | 4)} aria-label={tx('Cambio de acorde')} title={tx('Cambio de acorde')} className="flex-1 min-w-0 bg-zinc-950 border border-zinc-800 text-white rounded-lg px-1.5 py-1.5 font-bold">
            {([1, 2, 4] as const).map((n) => <option key={n} value={n}>{tx(n === 1 ? 'cada compás' : `cada ${n} compases`)}</option>)}
          </select>
        </div>
      </div>
      <div>
        <p className={cardTitle}>{tx('Tempo')}</p>
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="flex items-center gap-0.5 bg-zinc-950 border border-zinc-800 rounded-lg px-1 py-0.5 shrink-0">
            <button type="button" onClick={() => changeBpm(-10)} aria-label={tx('Más lento')} className="w-6 h-6 rounded bg-zinc-800 hover:bg-zinc-700 font-bold flex items-center justify-center">-</button>
            <span id="gh-bpm-label" className="font-mono font-extrabold text-amber-400 w-9 text-center">{game.bpm}</span>
            <button type="button" onClick={() => changeBpm(10)} aria-label={tx('Más rápido')} className="w-6 h-6 rounded bg-zinc-800 hover:bg-zinc-700 font-bold flex items-center justify-center">+</button>
          </div>
          <span className="text-zinc-500">BPM</span>
        </div>
        {wide && <div className="mt-1.5">{speedChips}</div>}
      </div>
      <div>
        <p className={cardTitle}>{tx('Práctica')}</p>
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" id="gh-practice" aria-pressed={game.practice} onClick={togglePractice} title={tx('Modo práctica')} className={chip(game.practice)}><i className="fa-solid fa-hourglass-half mr-1" aria-hidden="true"></i>{tx('Espera al acorde')}</button>
          <button type="button" id="gh-band-grow" aria-pressed={game.bandGrow} onClick={toggleBandGrow} title={tx('Banda que se suma con tus aciertos')} className={chip(game.bandGrow)}><i className="fa-solid fa-users mr-1" aria-hidden="true"></i>{tx('Banda')}</button>
          {wide && <button type="button" id="gh-loop" aria-pressed={!!game.loop} onClick={toggleSection} className={chip(false, game.loop ? '!bg-violet-500/15 !text-violet-200 !border-violet-400' : '')}><i className="fa-solid fa-repeat mr-1" aria-hidden="true"></i>{tx('Repetir compases')} {loopLabel}</button>}
        </div>
        <div className="flex items-center gap-1.5 mt-1.5 text-zinc-400">
          <span>{tx('Tramo')}:</span>
          <select id="gh-loop-from" value={lf} onChange={(e) => { const v = Number(e.target.value); setLoopFrom(v); if (game.loop) applyLoop(true, Math.min(v, cycle - lb), lb); }} aria-label={tx('Desde el compás')} className="bg-zinc-950 border border-zinc-800 text-white rounded-lg px-1 py-1 font-bold">
            {Array.from({ length: Math.max(1, cycle - lb + 1) }, (_, i) => <option key={i} value={i}>{tx('desde')} {i + 1}</option>)}
          </select>
          <select id="gh-loop-bars" value={lb} onChange={(e) => { const v = Number(e.target.value); setLoopBars(v); if (game.loop) applyLoop(true, Math.min(lf, cycle - Math.min(v, cycle)), Math.min(v, cycle)); }} aria-label={tx('Compases del tramo')} className="bg-zinc-950 border border-zinc-800 text-white rounded-lg px-1 py-1 font-bold">
            {[1, 2, 4, 8].filter((n) => n <= Math.max(1, cycle)).map((n) => <option key={n} value={n}>{n} {tx(n === 1 ? 'compás' : 'compases')}</option>)}
          </select>
        </div>
      </div>
      {micOn && (
        <div>
          <p className={cardTitle}>{tx('Micrófono')}</p>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-zinc-400">{tx('Retraso')}</span>
            <button type="button" onClick={() => changeLatency(-10)} aria-label={tx('Menos retraso')} className="w-6 h-6 rounded bg-zinc-800 hover:bg-zinc-700 font-bold">-</button>
            <span id="gh-mic-lat-label" className="font-mono font-extrabold text-amber-400 w-12 text-center">{Math.round(latency * 1000)} ms</span>
            <button type="button" onClick={() => changeLatency(10)} aria-label={tx('Más retraso')} className="w-6 h-6 rounded bg-zinc-800 hover:bg-zinc-700 font-bold">+</button>
            <button type="button" id="gh-mic-calibrate" onClick={() => { setSettingsOpen(false); calibrate(); }} disabled={calibrating} className="px-2.5 h-6 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-zinc-950 font-extrabold">{calibrating ? tx('Calibrando…') : tx('Calibrar retraso')}</button>
          </div>
        </div>
      )}
      <div>
        <p className={cardTitle}>{tx('Efectos 3D')}</p>
        <div id="gh-fx3d" role="group" aria-label={tx('Efectos 3D')} className="flex gap-1">
          {FX3D_OPTIONS.map(([v, l]) => (
            <button key={v} type="button" data-fx3d={v} aria-pressed={fx3d === v} onClick={() => { setFxCap(null); setFx3d(v); }} className={chip(fx3d === v, 'flex-1')}>{tx(l)}</button>
          ))}
        </div>
        {reducedMotion && <p className="mt-1 text-zinc-400">{tx('Tu sistema pide reducir el movimiento: se juega en plano.')}</p>}
      </div>
    </div>
  );

  const heardBox = (big: boolean) => (
    <div id="gh-mic-panel" className={big ? card : 'flex items-center gap-2 bg-zinc-900/90 border border-zinc-800 rounded-xl px-2.5 py-1'}>
      {big && <p className={cardTitle}>{tx('Lo que oigo')}</p>}
      {micOn ? (
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {!big && <span className="text-[9px] tracking-[0.12em] font-extrabold text-zinc-500">{tx('OIGO')}</span>}
          <span id="gh-live-pitch" className={`${big ? 'text-3xl' : 'text-lg'} font-mono font-extrabold text-emerald-400 [text-shadow:0_0_12px_rgba(52,211,153,.6)] shrink-0`}>{heard || '--'}</span>
          <div className="flex-1 min-w-0">
            {wrongText ? <p id="gh-mic-wrong" role="status" className="text-[11px] font-bold text-rose-300 truncate">{wrongText}</p> : big && <p className="text-[11px] text-zinc-400">{tx('Toca tu guitarra')}</p>}
            <MicLevelMeter tx={tx} bare className="mt-1" />
          </div>
        </div>
      ) : (
        <p className={`text-[11px] text-zinc-300 ${big ? '' : 'truncate'}`}>{tx('Activa el micrófono para que el juego escuche tu guitarra')}</p>
      )}
    </div>
  );

  return (
    <div id="view-game" className="game-noselect fixed inset-0 z-30 h-[100dvh] overflow-hidden flex flex-col bg-zinc-950 text-white game-safe gh-arena-enter bg-[radial-gradient(ellipse_at_50%_0%,#26443A_0%,#24272C_55%)]">
      <RotateHint tx={tx} />
      <div className={wide ? 'flex-1 min-h-0 grid grid-cols-[1fr_320px] gap-3 px-4 py-3 max-w-[1400px] w-full mx-auto' : 'flex-1 min-h-0 flex flex-col'}>
        <div id="gh-body" className={(wide ? '' : 'p-2 ') + 'space-y-1.5 flex-1 flex flex-col min-h-0 overflow-y-auto'}>
          <header className="flex items-center gap-2">
            <button type="button" onClick={onBack} aria-label={tx('Volver')} title={tx('Volver')} className="w-8 h-8 rounded-lg bg-zinc-900 hover:bg-zinc-800 active:scale-95 flex items-center justify-center border border-zinc-800 text-xs transition shrink-0"><i className="fa-solid fa-arrow-left" aria-hidden="true"></i></button>
            <div className="min-w-0 flex-1">
              <h2 id="game-title" className="text-sm font-extrabold tracking-tight text-emerald-400 truncate leading-tight">{t('gameTitle')}</h2>
              <p id="game-subtitle" className="text-[10px] text-zinc-400 truncate">
                {isSong ? <><span id="gh-song-banner-title">{game.song.title}</span> · <span id="gh-song-banner-chords">{chordsLine}</span></> : <>{styleName} · {t('gameSub')}</>} · {game.bpm} BPM
              </p>
            </div>
            <MicSwitch selfStart id="gh-mic-btn" on={micOn} onChange={toggleMic} label={tx('Micro')} />
          </header>

          <div className="grid grid-cols-4 gap-1.5 text-center">
            <div className="bg-zinc-900/90 border border-zinc-800 rounded-xl py-1"><p className="text-[8px] tracking-widest uppercase text-zinc-500 font-extrabold">{t('points')}</p><span id="gh-score" ref={hud.score} className="text-sm font-extrabold font-mono text-white">0</span></div>
            <div className="bg-zinc-900/90 border border-zinc-800 rounded-xl py-1"><p className="text-[8px] tracking-widest uppercase text-zinc-500 font-extrabold">{t('streak')}</p><span className="text-sm font-extrabold font-mono text-orange-400 [text-shadow:0_0_10px_#f97316]">{game.combo >= 5 ? '🔥' : ''}<span id="gh-combo" ref={hud.combo}>0x</span></span> <span id="gh-mult" ref={hud.mult} title={tx('Multiplicador por racha')} className="text-[10px] font-extrabold font-mono text-zinc-500">×1</span></div>
            <div className="bg-zinc-900/90 border border-zinc-800 rounded-xl py-1 min-w-0"><p className="text-[8px] tracking-widest uppercase text-zinc-500 font-extrabold">{t('accuracy')}</p><span id="gh-accuracy" ref={hud.acc} className="block text-[12px] font-extrabold text-emerald-400 truncate px-0.5">{t('ready')}</span></div>
            <div className="bg-zinc-900/90 border border-zinc-800 rounded-xl py-1" title={bestHere && bestHere.stars > 0 ? `${tx('Tu mejor marca aquí')}: ${bestHere.grade}` : undefined}><p className="text-[8px] tracking-widest uppercase text-zinc-500 font-extrabold">{tx('Estrellas')}</p><span id="gh-stars" className="text-sm font-extrabold text-amber-300">{'★'.repeat(liveStars)}<span className="text-zinc-600">{'★'.repeat(3 - liveStars)}</span></span>{bestHere && bestHere.stars > 0 && <span id="gh-best-stars" className="sr-only">{bestHere.grade}</span>}</div>
          </div>
          <div className="flex items-center gap-1.5 px-0.5" title={tx('Energía del público: sube al acertar y baja al fallar')}>
            <i className="fa-solid fa-bolt text-amber-400 text-[9px]" aria-hidden="true"></i>
            <div className="flex-1 h-1.5 rounded-full bg-zinc-800 overflow-hidden" role="meter" aria-label={tx('Energía')}><div id="gh-energy" ref={hud.energy} className="h-full rounded-full transition-[width,background] duration-200" style={{ width: '60%', background: '#10b981' }}></div></div>
            {game.bandGrow && <span id="gh-band-level" ref={hud.band} title={tx('La banda se suma cuando aciertas')} className="flex items-center gap-1 text-[10px] text-amber-300"><i className="fa-solid fa-drum"></i><i className="fa-solid fa-guitar"></i><i className="fa-solid fa-music"></i></span>}
          </div>
          <div id="gh-progress" className="relative h-6 mx-0.5" aria-hidden="true">
            <div className="absolute inset-x-0 top-[9px] h-1.5 rounded-full bg-zinc-800"></div>
            <div ref={progFill} className="absolute left-0 top-[9px] h-1.5 rounded-full bg-gradient-to-r from-emerald-500 to-emerald-300" style={{ width: '0%' }}></div>
            {game.loop && (
              <div id="gh-loop-range" className="absolute top-[3px] h-[18px] border-2 border-violet-400 rounded-lg bg-violet-400/10" style={{ left: `${(lf / cycle) * 100}%`, width: `${(lb / cycle) * 100}%` }}>
                <span className="absolute -top-2 left-1.5 px-1 bg-zinc-950 text-violet-300 text-[8px] font-extrabold tracking-widest whitespace-nowrap">{tx('REPETIR')} {loopLabel}</span>
              </div>
            )}
            <div ref={progHead} className="absolute top-[5px] w-[3px] h-[14px] -ml-px bg-white rounded shadow-[0_0_8px_#fff]" style={{ left: '0%' }}></div>
          </div>

          {!wide && (
            <div id="gh-settings-summary" className="flex items-center gap-2 bg-zinc-900/90 border border-zinc-800 rounded-xl px-2.5 py-1.5">
              <i className="fa-solid fa-gear text-zinc-400 text-xs" aria-hidden="true"></i>
              <p className="flex-1 min-w-0 truncate text-[11px] font-bold text-zinc-300"><span className="text-amber-300">{styleName}</span> · {tx(game.itemMode === 'chords' ? 'Acordes' : 'Notas')} · {tx(DIFFICULTY[game.difficulty].name)} · {tx(game.chordBars() === 1 ? 'cada compás' : `cada ${game.chordBars()} compases`)}{game.practice ? ` · ${tx('práctica')}` : ''}</p>
              <button type="button" id="gh-settings-btn" onClick={() => setSettingsOpen(true)} className="px-2.5 py-1 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-zinc-950 font-extrabold text-[11px] shrink-0">{tx('Ajustes')}</button>
            </div>
          )}

          <div ref={stageRef} data-fx={fx} className="gh-stage-shell relative flex-1 min-h-[96px] lg:min-h-[200px] border border-zinc-800/90 rounded-2xl overflow-hidden select-none">
            <div className="streak-fire" aria-hidden="true"></div>
            <div className="gh-plane">
            <div id="gh-lanes-bg" ref={lanesBg} className="absolute inset-0 grid grid-cols-5 pointer-events-none">
              {game.pool.map((_, i) => <div key={i} className={`gh-lane-col border-r last:border-r-0 border-zinc-800/70 ${i % 2 === 0 ? 'bg-zinc-900/25' : ''}`}></div>)}
            </div>
            <div id="gh-hit-line" ref={hitLine} className="absolute left-0 right-0 bottom-10 h-10 border-y-2 border-amber-400/95 bg-gradient-to-r from-emerald-500/15 via-amber-400/25 to-fuchsia-500/15 backdrop-blur-[1px] flex items-center justify-between px-2.5 pointer-events-none z-10 shadow-[0_0_20px_rgb(var(--ac-400)/0.35)]">
              <span id="gh-hit-prompt" ref={prompt} className="text-[9px] font-mono uppercase tracking-widest text-amber-200 font-extrabold drop-shadow">{t('hitHere')}</span>
            </div>
            <div id="gh-notes-layer" ref={notesLayer} className="absolute inset-0 overflow-hidden pointer-events-none z-20"></div>
            {fx !== 'flat' && <div ref={padsRef} className="gh-pads" aria-hidden="true">{[0, 1, 2, 3, 4].map((i) => <span key={i} style={{ ['--pc' as string]: LANE_THEMES[i % LANE_THEMES.length]!.glow }}></span>)}</div>}
            </div>
            <div ref={overlayRef} className="absolute inset-0 pointer-events-none z-[25]"></div>
            <div id="gh-fx-layer" ref={fxLayer} className="absolute inset-0 overflow-hidden pointer-events-none z-30"></div>
            {practiced && showPattern && (
              <div id="gh-pattern-float" role="region" aria-label={tx('Patrón rítmico')} className="absolute z-30 top-1.5 left-1.5 right-1.5 lg:left-auto lg:w-[460px] bg-[#FFFDF9] text-stone-900 border-2 border-amber-400 rounded-xl shadow-2xl p-2">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-xs font-extrabold truncate"><i className="fa-solid fa-drum text-amber-600 mr-1" aria-hidden="true"></i>{tx(practiced.name)} · {practiced.compas}</span>
                  <button type="button" onClick={togglePattern} aria-label={tx('Ocultar patrón')} className="w-7 h-7 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs shrink-0"><i className="fa-solid fa-xmark" aria-hidden="true"></i></button>
                </div>
                <div className="max-h-[30vh] overflow-auto" dangerouslySetInnerHTML={{ __html: rhythmGridIcons(practiced, tx) }} />
              </div>
            )}
            {round && (
              <div id="gh-round-result" role="dialog" aria-label={tx('Resultado')} className="absolute inset-0 z-40 bg-zinc-950/85 backdrop-blur-sm flex items-center justify-center p-3">
                <div className="text-center max-w-xs w-full">
                  <p className="text-sm font-extrabold text-zinc-200">{round.res.failed ? tx('¡El público se ha ido!') : tx('¡Partida terminada!')}</p>
                  <div id="gh-round-grade" className={`text-6xl font-extrabold my-1 ${round.res.grade === 'S' ? 'text-fuchsia-400' : round.res.grade === 'A' ? 'text-emerald-400' : round.res.grade === 'B' ? 'text-sky-400' : 'text-amber-400'}`} style={{ textShadow: '0 0 18px currentColor' }}>{round.res.failed ? '✕' : round.res.grade}</div>
                  <div id="gh-round-stars" className="text-3xl tracking-widest text-amber-300" aria-label={`${round.res.stars} / 3`}>{'★'.repeat(round.res.stars)}<span className="text-zinc-600">{'★'.repeat(3 - round.res.stars)}</span></div>
                  <p className="text-xs text-zinc-300 mt-1">{round.res.pct}% · {round.score} {tx('puntos')} · {tx('racha')} {round.combo}</p>
                  {round.res.failed && <p className="text-[11px] text-zinc-400 mt-1">{tx('Prueba más lento, en Fácil o con el modo práctica.')}</p>}
                  {round.improved && round.res.stars > 0 ? <p className="text-xs font-extrabold text-emerald-300 mt-1">{tx('¡Nueva mejor marca!')}</p>
                    : round.best.stars > 0 && <p className="text-[11px] text-zinc-400 mt-1">{tx('Tu mejor marca')}: {'★'.repeat(round.best.stars)} {round.best.grade} · {round.best.pct}%</p>}
                  <div className="flex gap-2 mt-3">
                    <button type="button" id="gh-round-again" onClick={toggleLoop} className="flex-1 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-extrabold text-xs"><i className="fa-solid fa-rotate-right mr-1" aria-hidden="true"></i>{tx('Otra vez')}</button>
                    <ShareCardButton tx={tx} toast={toast} className="px-3 py-2 rounded-xl bg-gradient-to-r from-fuchsia-600 to-amber-500 hover:brightness-110 text-white font-extrabold text-xs"
                      text={`${tx('He sacado una')} ${round.res.grade} ${tx('en el Héroe del Mástil de Trasteo')} 🎸 trasteo.app`}
                      data={{ game: tx('Héroe del Mástil'), subtitle: (() => { const rid = game.style.startsWith('ritmo-') ? game.style.slice(6) : ''; const r = RHYTHM_LIBRARY.find((x) => x.id === rid); return r ? tx(r.name) : undefined; })(), big: round.res.grade, stars: round.res.stars, stats: `${round.res.pct}% · ${round.score.toLocaleString()} ${tx('puntos')} · ${tx('racha')} ${round.combo}`, cta: tx('¿Me superas?'), footer: tx('Juega gratis en trasteo.app') }} />
                    <button type="button" id="gh-round-close" onClick={() => setRound(null)} className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold text-xs">{tx('Cerrar')}</button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {!wide && heardBox(false)}
          <div id="gh-lane-buttons" className="grid grid-cols-5 gap-1.5 pt-1.5">
            {game.pool.map((item, idx) => {
              const th = LANE_THEMES[idx % LANE_THEMES.length]!;
              const isNext = idx === nextLane;
              return (
                <button key={idx} type="button" onPointerDown={() => hitLane(idx)} onPointerUp={() => releaseLane(idx)} onPointerCancel={() => releaseLane(idx)} onPointerLeave={() => releaseLane(idx)} style={{ boxShadow: isNext ? '0 0 0 2px #09090b, 0 0 0 4px #fff, 0 0 18px rgba(255,255,255,.35)' : `0 6px 18px -4px ${th.glow}` }}
                  data-next={isNext ? '1' : undefined}
                  className={`relative ${item.isChord ? 'py-1.5 px-1 flex flex-col items-center justify-center gap-0.5' : 'py-3'} rounded-2xl ${th.bg} border-2 ${th.border} font-extrabold text-xs active:scale-95 transition select-none touch-manipulation`}>
                  {isNext && <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-1.5 rounded-md bg-white text-zinc-950 text-[8px] font-extrabold tracking-wide whitespace-nowrap">{tx('SIGUIENTE')}</span>}
                  <span className="leading-none">{show(item.label)}</span>
                  {item.isChord && <span className="w-full rounded-lg bg-zinc-950/65 py-0.5 mt-0.5" dangerouslySetInnerHTML={diag(item.label)}></span>}
                </button>
              );
            })}
          </div>

          {weak && (weak.chord || weak.change) && (
            <div id="gh-weak" className="rounded-xl border border-amber-500/50 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-100 flex items-center gap-2 flex-wrap">
              <i className="fa-solid fa-magnifying-glass-chart text-amber-400" aria-hidden="true"></i>
              {weak.chord && <span>{tx('Fallas sobre todo')} <b>{show(weak.chord.name)}</b> ({Math.round(weak.chord.missRate * 100)}%)</span>}
              {weak.change && <span>· {tx('Cambio más difícil')}: <b>{show(weak.change.from)} → {show(weak.change.to)}</b></span>}
              {weak.change && <button type="button" id="gh-weak-practice" onClick={() => { presetChangePair(weak.change!.from, weak.change!.to); openView('aprende-changes'); }}
                className="ml-auto px-2 py-0.5 rounded-lg bg-amber-500 text-zinc-950 font-extrabold">{tx('Practicar este cambio')}</button>}
            </div>
          )}

          {!wide && speedChips}
          {!wide && (
            <div className="flex items-center gap-1.5">
              <button type="button" id="gh-toggle" onClick={toggleLoop} className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-400 hover:brightness-110 active:scale-95 text-zinc-950 font-extrabold text-sm shadow-[0_0_22px_rgba(16,185,129,.35)] transition">
                <i className={`fa-solid ${game.running ? 'fa-pause' : 'fa-play'} mr-1.5`} aria-hidden="true"></i><span id="gh-toggle-label">{game.running ? tx('Pausa') : t('startPause')}</span>
              </button>
              <button type="button" id="gh-reset" onClick={() => { resetScore(); redraw(); }} aria-label={tx('Reiniciar marcador')} title={tx('Reiniciar marcador')} className="w-12 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-zinc-300 font-bold text-sm transition">
                <i className="fa-solid fa-rotate-left" aria-hidden="true"></i>
              </button>
            </div>
          )}
        </div>

        {wide && (
          <aside className="min-h-0 overflow-y-auto flex flex-col gap-2.5 pt-1">
            {heardBox(true)}
            {game.itemMode === 'chords' && nextInfo && (
              <div id="gh-next-card" className={card}>
                <p className={cardTitle}>{tx('Siguiente acorde')}</p>
                <div className="flex items-center gap-3">
                  <span className="text-3xl font-extrabold text-white" style={{ textShadow: `0 0 14px ${nextLane >= 0 ? LANE_THEMES[nextLane % LANE_THEMES.length]!.glow : 'transparent'}` }}>{show(nextInfo.chord)}</span>
                  <span className="w-20 rounded-lg bg-zinc-950 p-1" dangerouslySetInnerHTML={diag(nextInfo.chord)}></span>
                  {nextInfo.bars > 0 && <span className="text-[11px] text-zinc-400 leading-tight">{tx('dentro de')}<br /><b className="text-white text-base">{nextInfo.bars} {tx(nextInfo.bars === 1 ? 'compás' : 'compases')}</b></span>}
                </div>
              </div>
            )}
            <div className={card}>{settingsBody}</div>
            <div className="flex items-center gap-1.5">
              <button type="button" id="gh-toggle" onClick={toggleLoop} className="flex-1 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-400 hover:brightness-110 active:scale-95 text-zinc-950 font-extrabold text-sm shadow-[0_0_22px_rgba(16,185,129,.35)] transition">
                <i className={`fa-solid ${game.running ? 'fa-pause' : 'fa-play'} mr-1.5`} aria-hidden="true"></i><span id="gh-toggle-label">{game.running ? tx('Pausa') : t('startPause')}</span>
              </button>
              <button type="button" id="gh-reset" onClick={() => { resetScore(); redraw(); }} aria-label={tx('Reiniciar marcador')} title={tx('Reiniciar marcador')} className="w-12 py-3 rounded-xl bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-zinc-300 font-bold text-sm transition">
                <i className="fa-solid fa-rotate-left" aria-hidden="true"></i>
              </button>
            </div>
          </aside>
        )}
      </div>
      {!wide && (
        <Modal open={settingsOpen} onClose={() => setSettingsOpen(false)} labelledBy="gh-settings-title" backdropClassName="p-0 items-end sm:items-center sm:p-4"
          panelClassName="w-full sm:max-w-md bg-zinc-950 text-white border border-zinc-800 rounded-t-2xl sm:rounded-2xl p-4 max-h-[85dvh] overflow-y-auto">
          <div className="flex items-center justify-between mb-3">
            <h3 id="gh-settings-title" className="text-sm font-extrabold text-emerald-400"><i className="fa-solid fa-gear mr-1.5" aria-hidden="true"></i>{tx('Ajustes del juego')}</h3>
            <button type="button" onClick={() => setSettingsOpen(false)} aria-label={tx('Cerrar')} className="w-8 h-8 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300"><i className="fa-solid fa-xmark" aria-hidden="true"></i></button>
          </div>
          {settingsBody}
          <button type="button" onClick={() => setSettingsOpen(false)} className="mt-4 w-full py-2.5 rounded-xl bg-emerald-500 text-zinc-950 font-extrabold text-sm">{tx('Listo')}</button>
        </Modal>
      )}
      {askMic && <MicPermissionPopup feature="game" onAllow={() => void startMic()} onClose={() => setAskMic(false)} />}
    </div>
  );
}

