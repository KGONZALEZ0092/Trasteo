// «Héroe del Mástil» (#view-game de Trasteo clásico): el juego tipo Guitar Hero, con su banda, sus 23 estilos,
// 4 dificultades, notas o acordes, modo «Canción» y micrófono (acordes con el detector de la v3).
// El anuncio de prueba de la clásica no se muestra (pendiente de decidir la publicidad, como en el resto de la v3).
import { applyStreakFire } from './streakFire';
import { RHYTHM_CATS, rhythmGridHtml } from '../../features/learn/rhythms';
const RHYTHM_CAT_ORDER = [...RHYTHM_CATS.filter((c) => c.id === 'pop'), ...RHYTHM_CATS.filter((c) => c.id !== 'pop')];
import { RHYTHM_LIBRARY } from '../../features/learn/rhythmData';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { micSource } from '../../audio/micInput';
import { ensureAudio, playAcousticString, playBassNote, playGameDrum, playKick } from '../../audio/synth';
import { getSupabase } from '../../data/supabase';
import {
  DIFFICULTY, DIR_ICON, GAME_ROOTS, GAME_SCALES, GAME_SETTINGS_KEY, GAME_STYLES, LANE_THEMES, MIC_LATENCY_KEY, MastilGame, groupedStyles,
  practiceFromRhythm, practiceRhythm, readGameSettings, registerRhythmStyle, readMicLatency, strumPreview, type Difficulty, type GameAudio, type ItemMode, type SongChords,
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

const AUDIO: GameAudio = {
  string: (f, d, dl, v) => playAcousticString(f, d, dl, v),
  drum: (k, dl, v) => playGameDrum(k, dl, v),
  kick: (dl, v) => playKick(dl, v),
  bass: (n, d, dl, v) => playBassNote(n, d, dl, v),
};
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
    g.style = s.style; g.difficulty = s.difficulty; g.bpm = s.bpm; g.barsPerChord = s.barsPerChord; g.practice = s.practice; g.autoTempo = s.autoTempo;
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
  const hud = { score: useRef<HTMLSpanElement>(null), combo: useRef<HTMLSpanElement>(null), acc: useRef<HTMLSpanElement>(null) };

  const stageRef = useRef<HTMLDivElement>(null);
  const prevCombo = useRef(0);
  const updateHud = useCallback(() => {
    applyStreakFire(stageRef.current, game.combo, prevCombo.current, (n) => `🔥 ×${n}`);
    prevCombo.current = game.combo;
    if (hud.score.current) hud.score.current.textContent = String(game.score);
    if (hud.combo.current) hud.combo.current.textContent = `${game.combo}x`;
    if (hud.acc.current) hud.acc.current.textContent = game.accuracyText(t('ready'));
  }, [game, t]); // eslint-disable-line react-hooks/exhaustive-deps

  const spawnFx = useCallback((lane: number, isHit: boolean, labelText: string) => {
    const bg = lanesBg.current, fx = fxLayer.current;
    const col = bg?.children[lane] as HTMLElement | undefined;
    if (col) { col.classList.remove('gh-lane-flash'); void col.offsetWidth; col.classList.add('gh-lane-flash'); }
    if (!fx) return;
    const leftPct = lane * 20 + 10;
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
    layer.innerHTML = grid + (game.hold ? holdHtml : nextHtml) + game.notes.map((n) => {
      if (n.result === 'perfect' || n.result === 'good') return '';
      const y = hitY - (n.t - tt) * pxPerSec;
      if (y < -30 || y > H + 20) return '';
      const th = LANE_THEMES[n.lane % LANE_THEMES.length]!;
      const arrow = n.strumDir ? DIR_ICON[n.strumDir] : '';
      const inZone = Math.abs(n.t - tt) <= good;
      const missed = n.result === 'miss';
      return `<div style="left:${n.lane * 20 + 2}%; top:${y.toFixed(1)}px; width:16%; --note-glow:${th.glow}; box-shadow: 0 4px 16px ${th.glow}, inset 0 1px 0 rgba(255,255,255,0.45)" class="gh-note-gem absolute -translate-y-1/2 py-1 rounded-xl ${th.bg} border ${th.border} text-center font-extrabold text-[10px] ${missed ? 'opacity-30 grayscale' : ''} ${inZone && !missed ? 'scale-110 ring-2 ring-amber-200/90 brightness-110' : ''} ${n.accent && !missed ? 'outline outline-1 outline-white/70' : ''}">${esc(show(n.label))}<span class="font-black">${arrow}</span></div>`;
    }).join('') + (tt < 0 ? `<div class="absolute inset-x-0 top-1/3 text-center text-5xl font-extrabold text-amber-300 drop-shadow-[0_0_18px_rgb(var(--ac-400)/0.8)]">${Math.max(1, Math.ceil(-tt / game.beatDur()))}</div>` : '');
  }, [game, show, nextLabel, holdLabel]);

  // ---- Micrófono ----
  const mic = useRef<MastilMic | null>(null);
  const [micOn, setMicOn] = useState(false);
  const [askMic, setAskMic] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [pitchText, setPitchText] = useState('Mic: --');
  // Último acorde fallado con el micrófono: se ve unos segundos.
  const [wrongText, setWrongText] = useState('');
  useEffect(() => { if (!wrongText) return; const id = window.setTimeout(() => setWrongText(''), 2200); return () => window.clearTimeout(id); }, [wrongText]);
  const [latency, setLatency] = useState(() => readMicLatency(store.readText(MIC_LATENCY_KEY)));
  const latencyRef = useRef(latency); latencyRef.current = latency;
  const alive = useRef(true);
  const [weak, setWeak] = useState<ReturnType<MastilGame['weakSpots']> | null>(null);

  // ---- Bucle de fotogramas ----
  const raf = useRef(0);
  const frame = useCallback(() => {
    if (!game.running) return;
    const r = game.frame(mic.current ? mic.current.grace() : 0);
    if (r.missed) updateHud();
    if (r.tempoUp) { toast(tx(`Tempo: ${r.tempoUp} BPM`)); redraw(); }
    if (prompt.current) {
      const tt = game.curT;
      prompt.current.textContent = tt < 0 ? 'Prepárate…' : `${game.cfg().name.split(' (')[0]} · ${show(game.chordForStep(Math.max(0, Math.floor(tt / game.stepDur()))))}`;
    }
    renderNotes();
    raf.current = requestAnimationFrame(frame);
  }, [game, renderNotes, show, updateHud, toast, tx]); // eslint-disable-line react-hooks/exhaustive-deps

  const hitAt = useCallback((lane: number, tt: number, fromMic = false) => {
    ensureAudio();
    const r = game.hitAt(lane, tt, fromMic);
    if (r) spawnFx(r.lane, r.ok, r.text);
    updateHud();
  }, [game, spawnFx, updateHud]);
  const hitLane = useCallback((lane: number) => hitAt(lane, game.running ? game.now() : 0), [game, hitAt]);

  /** stopGuitarHeroLoop: guarda el récord, el progreso del día, el Camino y el reto semanal. */
  const stopLoop = useCallback(() => {
    if (game.running || game.score) {
      try {
        const rec = recordGameScore(store, 'gh', game.score, game.bestCombo, game.difficulty);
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
          const ref = game.style.startsWith('ritmo-') ? RHYTHM_LIBRARY.find((r) => r.id === game.style.slice(6))?.salto : null;
          if (ref) {
            const p2 = pathRecord(store, 'salto:' + ref); if (p2) setTimeout(() => toast(tx(p2)), 1400);
            const w2 = weeklyEvent(store, 'salto:' + ref); if (w2) setTimeout(() => toast(tx(w2)), 2000);
          }
          if (user) void syncWeeklyTasks(getSupabase(), store);
        }
      } catch { /* sin almacenamiento */ }
    }
    if (game.running) setWeak(game.weakSpots());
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

  const toggleLoop = useCallback(() => {
    if (game.running) { game.pausedT = game.now(); stopLoop(); return; }
    ensureAudio();
    setWeak(null);
    game.start();
    setRunning(true);
    raf.current = requestAnimationFrame(frame);
  }, [frame, game, stopLoop]);

  const stopMic = useCallback(() => {
    mic.current?.stop();
    mic.current = null;
    setMicOn(false);
    setPitchText('Mic: --');
    setMicLevel(0);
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
        { hit: (lane, tt) => hitAt(lane, tt, true), pitch: setPitchText, level: setMicLevel, wrong: (h, e) => setWrongText(`${tx('Has tocado')} ${h} · ${tx('tocaba')} ${e}`) }, show);
      micRemember(store, true);
      setMicOn(true);
      toast(tx('Micro activo: toca tu guitarra. Mejor con auriculares.'));
    } catch (e) {
      const name = (e as { name?: string })?.name;
      if (name === 'NotAllowedError' || name === 'SecurityError') micRemember(store, false);
      toast(tx('No pude acceder al micrófono: revisa el permiso'));
    }
  }, [game, hitAt, show, store, toast, tx]);
  const toggleMic = () => { if (mic.current) stopMic(); else void startMic(); };
  const changeLatency = (deltaMs: number) => {
    const v = Math.max(0, Math.min(0.3, latency + deltaMs / 1000));
    setLatency(v);
    store.writeText(MIC_LATENCY_KEY, String(v));
  };

  // ---- Controles ----
  const saveSettings = () => store.writeText(GAME_SETTINGS_KEY, JSON.stringify({ style: game.style, difficulty: game.difficulty, bpm: game.tempoTarget || game.bpm, barsPerChord: game.barsPerChord, practice: game.practice, autoTempo: game.autoTempo }));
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
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [hitLane, toggleLoop]);

  const cfg = game.cfg();
  // Practicando un ritmo de Aprende: su patrón, dibujado igual que en Ritmos, en un panel flotante que se oculta.
  const practiced = practiceRhythm(game.style);
  const [showPattern, setShowPattern] = useState(() => localStorage.getItem('trasteo_gh_pattern') !== '0');
  const togglePattern = () => setShowPattern((v) => { localStorage.setItem('trasteo_gh_pattern', v ? '0' : '1'); return !v; });
  const diag = (label: string) => ({ __html: chordDiagramSvg(label, 'guitar', { compact: true, darkBoard: true, leftHanded: prefs.leftHanded, accent: (s) => accentHex(s) }) });
  const isSong = game.scale === 'song';
  const MODE_ON = 'py-1.5 rounded-lg bg-amber-500 text-zinc-950 font-extrabold text-[11px] transition';
  const MODE_OFF = 'py-1.5 rounded-lg text-zinc-300 font-bold text-[11px] transition';

  return (
    <div id="view-game" className="game-noselect fixed inset-0 z-30 h-[100dvh] overflow-hidden flex flex-col bg-zinc-950 text-white gh-arena-enter">
      <header className="bg-black text-white border-b border-zinc-800 px-2.5 lg:px-6 py-1.5 flex items-center justify-between gap-2">
        <button type="button" onClick={onBack} aria-label={tx('Volver')} title={tx('Volver')} className="w-7 h-7 rounded-lg bg-zinc-900 hover:bg-zinc-800 active:scale-95 flex items-center justify-center border border-zinc-700 text-xs transition"><i className="fa-solid fa-arrow-left" aria-hidden="true"></i></button>
        <div className="flex items-center gap-2 min-w-0">
          <h2 id="game-title" className="text-xs font-extrabold tracking-tight text-emerald-400 truncate">{t('gameTitle')}</h2>
          <span id="game-subtitle" className="hidden sm:inline text-[10px] text-zinc-400 truncate">· {t('gameSub')}</span>
        </div>
        <button type="button" id="gh-mic-btn" onClick={toggleMic} aria-pressed={micOn} className="px-2 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-emerald-300 font-bold text-[11px] transition">
          <i className="fa-solid fa-microphone mr-1" aria-hidden="true"></i><span id="gh-mic-label">{micOn ? 'ON' : 'Mic'}</span>
        </button>
      </header>

      <div className="p-2 lg:p-4 space-y-1.5 lg:max-w-xl lg:mx-auto lg:w-full flex-1 flex flex-col min-h-0 overflow-y-auto">
        <div className="bg-zinc-900/95 border border-zinc-800 rounded-xl p-1.5 space-y-1">
          <div className="flex items-center justify-between gap-1.5">
            <div className="grid grid-cols-1 gap-0.5 bg-zinc-950 border border-zinc-800 rounded-lg p-0.5 shrink-0">
              <button type="button" className="px-2 py-0.5 rounded-md bg-emerald-500 text-zinc-950 font-extrabold text-[10px] flex items-center justify-center gap-1">
                <i className="fa-solid fa-guitar" aria-hidden="true"></i><span>{tx('Mástil')}</span>
              </button>
            </div>
            <div className="flex-1 flex items-center justify-around bg-zinc-950 border border-zinc-800 rounded-lg px-1.5 py-0.5 text-center">
              <div className="flex items-center gap-1">
                <span className="text-[9px] uppercase text-zinc-400 font-bold">{t('points')}</span>
                <span id="gh-score" ref={hud.score} className="text-[11px] font-extrabold font-mono text-white">0</span>
              </div>
              <span className="text-zinc-700">|</span>
              <div className="flex items-center gap-1">
                <span className="text-[9px] uppercase text-zinc-400 font-bold">{t('streak')}</span>
                <span id="gh-combo" ref={hud.combo} className="text-[11px] font-extrabold font-mono text-amber-400">0x</span>
              </div>
              <span className="text-zinc-700">|</span>
              <div className="flex items-center gap-1">
                <span className="sr-only">{t('accuracy')}</span>
                <span id="gh-accuracy" ref={hud.acc} className="text-[10px] font-extrabold text-emerald-400 truncate">{t('ready')}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-12 gap-1 text-[10px]">
            <select id="gh-root" value={game.root} disabled={isSong} onChange={(e) => setRoot(e.target.value)} aria-label={tx('Tónica')} className="col-span-2 bg-zinc-950 border border-zinc-800 text-white rounded-md px-1 py-0.5 font-bold">
              {GAME_ROOTS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
            <select id="gh-scale" value={game.scale} onChange={(e) => setScale(e.target.value as MastilGame['scale'])} aria-label={tx('Escala')} className="col-span-3 bg-zinc-950 border border-zinc-800 text-white rounded-md px-1 py-0.5 font-bold truncate">
              {GAME_SCALES.map((s) => <option key={s.value} value={s.value}>{SCALE_KEY[s.value] ? t(SCALE_KEY[s.value]!) : tx(s.label)}</option>)}
            </select>
            <div className="col-span-3 flex items-center justify-between bg-zinc-950 border border-zinc-800 rounded-md px-0.5">
              <button type="button" onClick={() => changeBpm(-10)} aria-label={tx('Más lento')} className="w-4 h-4 rounded bg-zinc-800 hover:bg-zinc-700 font-bold text-[10px] flex items-center justify-center">-</button>
              <span id="gh-bpm-label" className="font-mono font-extrabold text-amber-400 text-[10px]">{game.bpm}</span>
              <button type="button" onClick={() => changeBpm(10)} aria-label={tx('Más rápido')} className="w-4 h-4 rounded bg-zinc-800 hover:bg-zinc-700 font-bold text-[10px] flex items-center justify-center">+</button>
            </div>
            <div className="col-span-4 grid grid-cols-2 gap-0.5 bg-zinc-950 border border-zinc-800 rounded-md p-0.5">
              <button type="button" id="gh-mode-notes" onClick={() => setMode('notes')} aria-pressed={game.itemMode === 'notes'} className={game.itemMode === 'notes' ? MODE_ON : MODE_OFF}>{tx('Notas')}</button>
              <button type="button" id="gh-mode-chords" onClick={() => setMode('chords')} aria-pressed={game.itemMode === 'chords'} className={game.itemMode === 'chords' ? MODE_ON : MODE_OFF}>{tx('Acordes')}</button>
            </div>
          </div>

          <div id="gh-rhythm-bar" className="flex items-center justify-between gap-1.5 bg-zinc-950 border border-zinc-800 rounded-md px-1.5 py-0.5 text-[10px]">
            <div className="flex items-center gap-1 min-w-0">
              <i className="fa-solid fa-guitar text-amber-400 text-[9px] shrink-0" aria-hidden="true"></i>
              <select id="gh-rhythm-style" value={game.style} onChange={(e) => setStyle(e.target.value)} aria-label={tx('Estilo')} className="bg-transparent text-amber-300 font-bold text-[10px] truncate focus:outline-none">
                {/* Los mismos ritmos que en Aprende › Ritmos, en el mismo orden; después, los estilos propios del juego. */}
                {RHYTHM_CAT_ORDER.map((c) => (
                  <optgroup key={c.id} label={`${tx('Ritmos')} · ${tx(c.name)}`}>
                    {RHYTHM_LIBRARY.filter((r) => r.cat === c.id).map((r) => <option key={r.id} value={'ritmo-' + r.id} className="bg-zinc-950">{tx(r.name)}</option>)}
                  </optgroup>
                ))}
                {groupedStyles().filter(([g]) => g !== 'Ritmos de Aprende').map(([g, items]) => (
                  <optgroup key={g} label={tx(g)}>
                    {items.map(([k, v]) => <option key={k} value={k} className="bg-zinc-950">{tx(v.name)}</option>)}
                  </optgroup>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="hidden sm:inline text-[8px] font-mono text-zinc-400 whitespace-nowrap">{tx('↓Baja ↑Sube ✕Golpe ♩Bajo')}</span>
              {!practiced && <div id="gh-rhythm-preview" className="font-mono text-[10px] font-extrabold tracking-wider text-emerald-300">{strumPreview(cfg)}</div>}
              {practiced && <button type="button" id="gh-pattern-toggle" onClick={() => togglePattern()} aria-pressed={showPattern} className="px-2 py-0.5 rounded-md bg-amber-500 text-zinc-950 font-extrabold text-[10px]"><i className="fa-solid fa-table-cells mr-1" aria-hidden="true"></i>{tx(showPattern ? 'Ocultar patrón' : 'Ver patrón')}</button>}
            </div>
          </div>
        </div>

        <div id="gh-diff-bar" role="radiogroup" aria-label={tx('Dificultad')} className="grid grid-cols-4 gap-0.5 bg-zinc-900 border border-zinc-800 rounded-lg p-0.5">
          {(Object.keys(DIFFICULTY) as Difficulty[]).map((k) => (
            <button key={k} type="button" id={`gh-diff-${k}`} role="radio" aria-checked={k === game.difficulty} onClick={() => setDifficulty(k)}
              className={'py-0.5 rounded-md font-bold text-[10px] transition ' + (k === game.difficulty ? 'bg-emerald-500 text-zinc-950' : 'text-zinc-300 hover:bg-zinc-800')}>{tx(DIFFICULTY[k].name)}</button>
          ))}
        </div>

        <div id="gh-bars-bar" role="radiogroup" aria-label={tx('Cambio de acorde')} className="flex items-center gap-1 text-[10px]">
          <span className="text-zinc-400 font-bold shrink-0">{tx('Cambio de acorde')}:</span>
          <div className="grid grid-cols-3 gap-0.5 flex-1 bg-zinc-900 border border-zinc-800 rounded-lg p-0.5">
            {([1, 2, 4] as const).map((n) => (
              <button key={n} type="button" id={`gh-bars-${n}`} role="radio" aria-checked={game.chordBars() === n} onClick={() => setChordBars(n)}
                className={'py-0.5 rounded-md font-bold transition ' + (game.chordBars() === n ? 'bg-emerald-500 text-zinc-950' : 'text-zinc-300 hover:bg-zinc-800')}>{tx(n === 1 ? 'cada compás' : `cada ${n} compases`)}</button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1 text-[10px]">
          <button type="button" id="gh-practice" aria-pressed={game.practice} onClick={togglePractice}
            className={'py-1 rounded-lg font-bold border transition ' + (game.practice ? 'bg-emerald-500 text-zinc-950 border-emerald-400' : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:bg-zinc-800')}>
            <i className="fa-solid fa-hourglass-half mr-1" aria-hidden="true"></i>{tx('Modo práctica')}</button>
          <button type="button" id="gh-autotempo" aria-pressed={game.autoTempo} onClick={toggleAutoTempo}
            className={'py-1 rounded-lg font-bold border transition ' + (game.autoTempo ? 'bg-emerald-500 text-zinc-950 border-emerald-400' : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:bg-zinc-800')}>
            <i className="fa-solid fa-gauge-high mr-1" aria-hidden="true"></i>{tx('Tempo que sube solo')}</button>
        </div>

        {isSong && (
          <div id="gh-song-banner" className="flex items-center justify-between gap-2 bg-amber-500/15 border border-amber-400/40 rounded-lg px-2 py-0.5 text-[10px]">
            <div className="min-w-0 flex items-center gap-1">
              <i className="fa-solid fa-music text-amber-400 text-[9px] shrink-0" aria-hidden="true"></i>
              <span id="gh-song-banner-title" className="font-extrabold text-amber-200 truncate">{game.song.title}</span>
            </div>
            <span id="gh-song-banner-chords" className="font-mono text-[9px] text-amber-300/90 truncate shrink-0">{game.song.chords.map(show).join(' · ')}</span>
          </div>
        )}

        <div ref={stageRef} className="gh-stage-shell relative flex-1 min-h-[96px] lg:min-h-[200px] border border-zinc-800/90 rounded-2xl overflow-hidden select-none">
          <div className="streak-fire" aria-hidden="true"></div>
          <div id="gh-lanes-bg" ref={lanesBg} className="absolute inset-0 grid grid-cols-5 pointer-events-none">
            {game.pool.map((_, i) => <div key={i} className={`gh-lane-col border-r last:border-r-0 border-zinc-800/70 ${i % 2 === 0 ? 'bg-zinc-900/25' : ''}`}></div>)}
          </div>
          <div id="gh-hit-line" ref={hitLine} className="absolute left-0 right-0 bottom-10 h-10 border-y-2 border-amber-400/95 bg-gradient-to-r from-emerald-500/15 via-amber-400/25 to-fuchsia-500/15 backdrop-blur-[1px] flex items-center justify-between px-2.5 pointer-events-none z-10 shadow-[0_0_20px_rgb(var(--ac-400)/0.35)]">
            <span id="gh-hit-prompt" ref={prompt} className="text-[9px] font-mono uppercase tracking-widest text-amber-200 font-extrabold drop-shadow">{t('hitHere')}</span>
            <span id="gh-live-pitch" className="text-[10px] font-mono font-bold text-emerald-300">{pitchText}</span>
            {wrongText && <span id="gh-mic-wrong" role="status" className="text-[10px] font-bold text-rose-300">{wrongText}</span>}
          </div>
          <div id="gh-fx-layer" ref={fxLayer} className="absolute inset-0 overflow-hidden pointer-events-none z-30"></div>
          <div id="gh-notes-layer" ref={notesLayer} className="absolute inset-0 overflow-hidden pointer-events-none z-20"></div>
          {practiced && showPattern && (
            <div id="gh-pattern-float" role="region" aria-label={tx('Patrón rítmico')} className="absolute z-30 top-1.5 left-1.5 right-1.5 bg-[#FFFDF9]/95 text-stone-900 border-2 border-amber-400 rounded-xl shadow-2xl p-2">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-xs font-extrabold truncate"><i className="fa-solid fa-drum text-amber-600 mr-1" aria-hidden="true"></i>{tx(practiced.name)} · {practiced.compas}</span>
                <button type="button" onClick={togglePattern} aria-label={tx('Ocultar patrón')} className="w-7 h-7 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs shrink-0"><i className="fa-solid fa-xmark" aria-hidden="true"></i></button>
              </div>
              <div className="max-h-[30vh] overflow-auto" dangerouslySetInnerHTML={{ __html: rhythmGridHtml(practiced, tx) }} />
            </div>
          )}
        </div>

        {micOn && (
          <div id="gh-mic-panel" className="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded-xl px-2 py-1 text-[10px]">
            <i className="fa-solid fa-microphone text-emerald-400" aria-hidden="true"></i>
            <div className="flex-1 h-1.5 rounded-full bg-zinc-800 overflow-hidden"><div id="gh-mic-meter" className="h-full bg-emerald-400 transition-[width] duration-75" style={{ width: `${micLevel}%` }}></div></div>
            <span className="text-zinc-400">{tx('Retraso')}</span>
            <button type="button" onClick={() => changeLatency(-10)} aria-label={tx('Menos retraso')} className="w-5 h-5 rounded bg-zinc-800 hover:bg-zinc-700 font-bold">-</button>
            <span id="gh-mic-lat-label" className="font-mono font-extrabold text-amber-400 w-11 text-center">{Math.round(latency * 1000)} ms</span>
            <button type="button" onClick={() => changeLatency(10)} aria-label={tx('Más retraso')} className="w-5 h-5 rounded bg-zinc-800 hover:bg-zinc-700 font-bold">+</button>
          </div>
        )}
        <div id="gh-lane-buttons" className="grid grid-cols-5 gap-1">
          {game.pool.map((item, idx) => {
            const th = LANE_THEMES[idx % LANE_THEMES.length]!;
            return (
              <button key={idx} type="button" onPointerDown={() => hitLane(idx)} style={{ boxShadow: `0 6px 18px -4px ${th.glow}` }}
                className={`${item.isChord ? 'py-1.5 px-1 flex flex-col items-center justify-center gap-0.5' : 'py-3'} rounded-2xl ${th.bg} border-2 ${th.border} font-extrabold text-xs active:scale-95 transition select-none touch-manipulation`}>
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

        <div className="flex items-center gap-1.5">
          <button type="button" id="gh-toggle" onClick={toggleLoop} className="flex-1 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-zinc-950 font-extrabold text-xs shadow-md transition">
            <i className="fa-solid fa-play mr-1.5" aria-hidden="true"></i><span id="gh-toggle-label">{t('startPause')}</span>
          </button>
          <button type="button" id="gh-reset" onClick={() => { resetScore(); redraw(); }} aria-label={tx('Reiniciar marcador')} title={tx('Reiniciar marcador')} className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold text-xs transition">
            <i className="fa-solid fa-rotate-left" aria-hidden="true"></i>
          </button>
        </div>
      </div>
      {askMic && <MicPermissionPopup feature="game" onAllow={() => void startMic()} onClose={() => setAskMic(false)} />}
    </div>
  );
}

