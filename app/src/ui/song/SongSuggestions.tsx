// «Cómo tocarla»: ritmo y arpegio sugeridos según las etiquetas de la canción (función nueva de Trasteo 3.0).
// Se escuchan con los acordes de la propia canción y llevan a su ficha en Aprende › Ritmos o en el diccionario.
import { useEffect, useMemo, useRef, useState } from 'react';
import { playGuitarNotes, playStrumEvents, prefetchGuitar, stopGuitar, type GuitarTone } from '../../audio/guitar';
import { ToneSelect, saveTone, savedTone } from '../learn/guitarTones';
import { rhythmDemo, rhythmGridIcons, usesFlamencoStrum } from '../../features/learn/rhythms';
import { rhythmWithSongChords, suggestForTags } from '../../features/song/suggest';
import { arpeggioScheduleStrings, buildArpeggioTabHtml } from '../../music/arpeggios';
import { formatChordDisplay } from '../../music/notes';
import { usePrefs } from '../../state/prefs';
import { openView } from '../nav/legacy';
import { focusRhythm } from '../learn/RhythmsTab';
import { focusArpeggio } from '../learn/ArpeggiosTab';

const COLLAPSED_KEY = 'trasteo_v3_suggest_collapsed';
// Por defecto, plegada en el móvil (para no apartar la letra) y desplegada en escritorio (columna lateral).
export const readSuggestCollapsed = (): boolean => {
  try { const v = localStorage.getItem(COLLAPSED_KEY); if (v === '1' || v === '0') return v === '1'; } catch { /* sin almacenamiento */ }
  return typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 1023px)').matches;
};

export const saveSuggestCollapsed = (v: boolean): void => { try { localStorage.setItem(COLLAPSED_KEY, v ? '1' : '0'); } catch { /* sin almacenamiento */ } };

export function SongSuggestions({ tags, chords, collapsed, onCollapse }: { tags: readonly string[]; chords: readonly string[]; collapsed: boolean; onCollapse(v: boolean): void }) {
  const { prefs, tr } = usePrefs();
  const { tx } = tr;
  const show = (c: string) => formatChordDisplay(c, prefs.notation);
  const [playing, setPlaying] = useState<'rhythm' | 'arp' | null>(null);
  const [gtr, setGtr] = useState<GuitarTone>(savedTone);
  const timers = useRef<number[]>([]);
  const sug = useMemo(() => suggestForTags(tags), [tags]);
  const songChords = useMemo(() => chords.filter((c, i, a) => c && c !== a[i - 1]), [chords]);
  const rhythm = useMemo(() => rhythmWithSongChords(sug.rhythm, songChords), [sug, songChords]);
  const firstChord = songChords[0] || 'C';
  // Duración de cada acorde, en TIEMPOS (por defecto, un compás). Se guarda por canción en este dispositivo.
  const B = sug.rhythm.beats;
  const durKey = `trasteo_song_durs:${songChords.join('|')}`;
  const [durs, setDurs] = useState<number[]>([]);
  const [dursOpen, setDursOpen] = useState(false); // plegado siempre; se abre al tocarlo
  useEffect(() => { try { const v = JSON.parse(localStorage.getItem(durKey) || '[]'); setDurs(Array.isArray(v) ? v : []); } catch { setDurs([]); } }, [durKey]);
  const durOf = (k: number) => durs[k] || B;
  const durOptions = [...new Set([B, B * 2, ...(B % 2 === 0 ? [B / 2] : []), 1].filter((x) => x >= 1))];
  const custom = durs.some((d, k) => d && d !== B && k < songChords.length);
  const saveDurs = (next: number[]) => { setDurs(next); try { if (next.some((d) => d && d !== B)) localStorage.setItem(durKey, JSON.stringify(next)); else localStorage.removeItem(durKey); } catch { /* sin almacenamiento */ } };
  const cycleDur = (k: number) => { const cur = durOf(k); const nx = durOptions[(durOptions.indexOf(cur) + 1) % durOptions.length] ?? B; const next = songChords.map((_, j) => durOf(j)); next[k] = nx; saveDurs(next); };
  const timeline = useMemo(() => songChords.flatMap((c, k) => Array.from({ length: durs[k] || B }, () => c)), [songChords, durs, B]);

  const token = useRef(0);
  const stop = () => {
    token.current++; stopGuitar();
    timers.current.forEach(clearTimeout); timers.current = [];
    document.querySelectorAll('#song-suggest .rhy-step-live').forEach((e) => e.classList.remove('rhy-step-live'));
    setPlaying(null);
  };
  useEffect(() => () => { token.current++; stopGuitar(); timers.current.forEach(clearTimeout); timers.current = []; }, []);
  useEffect(() => { if (!collapsed) prefetchGuitar(); else stop(); }, [collapsed]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { stop(); }, [sug.rhythm.id, sug.arpeggio.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleCollapsed = () => onCollapse(!collapsed);

  const playRhythm = () => {
    if (playing === 'rhythm') { stop(); return; }
    stop();
    saveTone(gtr);
    const my = token.current;
    setPlaying('rhythm');
    // En bucle (todos los acordes de la canción, una y otra vez) hasta pulsar «Parar» o salir.
    const round = () => {
      if (my !== token.current) return;
      const demo = rhythmDemo(rhythm, 2, true, { flamenco: usesFlamencoStrum(rhythm), timeline: timeline.length ? timeline : undefined });
      void playStrumEvents(demo.events).then(() => {
        if (my !== token.current) return;
        timers.current = [];
        for (const s of demo.steps) timers.current.push(window.setTimeout(() => {
          document.querySelectorAll('#song-suggest .rhy-step').forEach((el, k) => el.classList.toggle('rhy-step-live', k === s.i));
        }, s.at));
        timers.current.push(window.setTimeout(round, demo.end - 300));
      });
    };
    round();
  };

  const playArpeggio = () => {
    if (playing === 'arp') { stop(); return; }
    stop();
    const arp = sug.arpeggio;
    // Cada acorde dura sus tiempos: un compás = una pasada del patrón (el patrón se repite o se corta).
    const barSec = (arp.steps.length * arp.stepMs) / 1000;
    const list = songChords.length ? songChords : ['C'];
    let at = 0; const notes: ReturnType<typeof arpeggioScheduleStrings> = [];
    list.forEach((c, k) => {
      const len = (songChords.length ? durOf(k) : B) / B * barSec;
      const one = arpeggioScheduleStrings(arp, c, false, gtr === 'ukulele'); // dos pasadas
      const span = 2 * barSec;
      for (let off = 0; off < len - 1e-6; off += span) for (const p of one) if (off + p.delay < len - 1e-6) notes.push({ ...p, delay: at + off + p.delay });
      at += len;
    });
    const total = at;
    const my = token.current;
    setPlaying('arp');
    const round = () => {
      if (my !== token.current) return;
      void playGuitarNotes(notes, { tone: gtr }).then(() => { if (my === token.current) { timers.current = [window.setTimeout(round, total * 1000)]; } });
    };
    round();
  };

  // Si suena, al cambiar una duración se vuelve a empezar con la nueva secuencia.
  const lastPlay = useRef<null | 'rhythm' | 'arp'>(null);
  lastPlay.current = playing;
  const restartRef = useRef<() => void>(() => {});
  restartRef.current = () => { const p = lastPlay.current; if (!p) return; stop(); window.setTimeout(() => (p === 'rhythm' ? playRhythmRef.current() : playArpRef.current()), 30); };
  const playRhythmRef = useRef(playRhythm); playRhythmRef.current = playRhythm;
  const playArpRef = useRef(playArpeggio); playArpRef.current = playArpeggio;
  useEffect(() => { restartRef.current(); }, [timeline.join('|')]); // eslint-disable-line react-hooks/exhaustive-deps

  const openRhythm = () => { stop(); focusRhythm(sug.rhythm.id); openView('aprende-rhythms'); };
  const openArpeggio = () => { stop(); focusArpeggio(sug.arpeggio.id, firstChord); openView('aprende-arpeggios'); };

  return (
    <section id="song-suggest" data-collapsed={collapsed ? "1" : undefined} aria-labelledby="song-suggest-title" className="lt-card lt-how">
      <div className="flex items-center justify-between gap-2">
        <button type="button" onClick={toggleCollapsed} aria-expanded={!collapsed} className="lt-g flex items-center gap-1.5 min-h-[44px]">
          <i className="fa-solid fa-lightbulb text-amber-500 text-xs" aria-hidden="true"></i>
          <span id="song-suggest-title" className="font-bold">{tx('Cómo tocarla')}</span>
          <span className="lt-small truncate">
            {sug.tag ? `· ${tx('por la etiqueta')} #${sug.tag}` : `· ${tx('sugerencia general')}`}
          </span>
        </button>
        <button type="button" onClick={toggleCollapsed} className="text-[10px] font-bold text-amber-800 shrink-0" aria-hidden="true" tabIndex={-1}>
          <i className={`fa-solid ${collapsed ? 'fa-chevron-down' : 'fa-chevron-up'}`}></i>
        </button>
      </div>
      {!collapsed && (
        <div className="mt-2"><ToneSelect value={gtr} onChange={(t) => { setGtr(t); saveTone(t); stop(); }} tx={tx} /></div>
      )}
      {!collapsed && (
        <div className="grid gap-2 lg:grid-cols-1 sm:grid-cols-2">
          {songChords.length > 0 && (
            <div id="song-chord-durs" className="bg-white border border-[#E6DEC8] rounded-lg p-2 min-w-0 sm:col-span-2 lg:col-span-1">
              <div className="flex items-center justify-between gap-2">
                <button type="button" id="song-chord-durs-toggle" onClick={() => setDursOpen((o) => !o)} aria-expanded={dursOpen} className="flex items-center gap-1.5 min-w-0 text-left text-[9px] font-bold uppercase tracking-wider text-stone-500">
                  <i className={`fa-solid ${dursOpen ? 'fa-chevron-up' : 'fa-chevron-down'} text-amber-700`} aria-hidden="true"></i>
                  <span>{tx('Duración de cada acorde')}</span>
                  {dursOpen ? <span className="normal-case font-normal tracking-normal">· {tx('toca para cambiar')}</span> : custom && <span className="normal-case font-bold tracking-normal text-amber-800">· {tx('personalizada')}</span>}
                </button>
                {dursOpen && custom && <button type="button" onClick={() => saveDurs([])} className="text-[10px] font-bold text-amber-800 shrink-0">{tx('Restablecer')}</button>}
              </div>
              {dursOpen && <div className="flex flex-wrap gap-1 mt-1 max-h-24 overflow-y-auto">
                {songChords.map((c, k) => { const d = durOf(k); return (
                  <button key={k} type="button" data-dur-chip={k} onClick={() => cycleDur(k)} title={`${d} ${tx('tiempos')}`}
                    className={`px-1.5 py-0.5 rounded-md border text-[11px] font-mono font-bold ${d === B ? 'border-[#E6DEC8] bg-stone-50 text-stone-800' : 'border-amber-500 bg-amber-100 text-amber-900'}`}>
                    {show(c)}<span className="ml-1 text-[9px] font-sans text-stone-500">{d === B * 2 ? `2 ${tx('comp.')}` : d === B ? `1 ${tx('comp.')}` : `${d}${tx('t')}`}</span>
                  </button>); })}
              </div>}
            </div>
          )}
          <div className="bg-white border border-[#E6DEC8] rounded-lg p-2 min-w-0">
            <div className="text-[9px] font-bold uppercase tracking-wider text-stone-500">{tx('Ritmo')}</div>
            <div className="text-[12px] font-extrabold text-stone-900 leading-tight">{tx(sug.rhythm.name)}</div>
            <div className="text-[10px] font-mono font-bold text-amber-800">{tx(sug.rhythm.compas)} · {sug.rhythm.bpm} BPM · {(rhythm.bars || []).slice(0, 8).map(show).join(' ')}{(rhythm.bars?.length ?? 0) > 8 ? ` … (${rhythm.bars!.length})` : ''}</div>
            {/* Rejilla: mismo HTML que en Aprende › Ritmos; solo datos de la biblioteca. */}
            <div className="contents" dangerouslySetInnerHTML={{ __html: rhythmGridIcons(sug.rhythm, tx).replace(/ id="rhy-grid-/, ' data-grid="') }} />
            <div className="flex gap-1.5 mt-1.5">
              <button type="button" data-listen="" data-playing={playing === 'rhythm' || undefined} onClick={playRhythm} aria-pressed={playing === 'rhythm'} className="flex-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold">
                <i className={`fa-solid ${playing === 'rhythm' ? 'fa-stop' : 'fa-play'} mr-1`} aria-hidden="true"></i>{playing === 'rhythm' ? tx('Parar') : tx('Escuchar con sus acordes')}
              </button>
              <button type="button" onClick={openRhythm} className="px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-[11px] font-bold">{tx('Ver en Ritmos')}</button>
            </div>
          </div>
          <div className="bg-white border border-[#E6DEC8] rounded-lg p-2 min-w-0">
            <div className="text-[9px] font-bold uppercase tracking-wider text-stone-500">{tx('Arpegio')}</div>
            <div className="text-[12px] font-extrabold text-stone-900 leading-tight">{tx(sug.arpeggio.name)}</div>
            <div className="text-[10px] font-mono font-bold text-amber-800">{tx(sug.arpeggio.rhythm)} · {sug.arpeggio.fingers}</div>
            {/* Tablatura sobre el primer acorde de la canción: solo datos del diccionario. */}
            <div className="mt-1" dangerouslySetInnerHTML={{ __html: buildArpeggioTabHtml(sug.arpeggio, firstChord) }} />
            <div className="flex gap-1.5 mt-1.5">
              <button type="button" data-listen="" data-playing={playing === 'arp' || undefined} onClick={playArpeggio} aria-pressed={playing === 'arp'} className="flex-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold">
                <i className={`fa-solid ${playing === 'arp' ? 'fa-stop' : 'fa-play'} mr-1`} aria-hidden="true"></i>{playing === 'arp' ? tx('Parar') : tx('Escuchar con sus acordes')}
              </button>
              <button type="button" onClick={openArpeggio} className="px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-[11px] font-bold">{tx('Ver en Arpegios')}</button>
            </div>
          </div>
          {!sug.tag && (
            <p className="text-[10px] text-stone-500 sm:col-span-2 lg:col-span-1">
              <i className="fa-solid fa-tag mr-1" aria-hidden="true"></i>{tx('Añade una etiqueta de estilo (por ejemplo #rumba, #balada, #rock o #bolero) y la sugerencia se adapta.')}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
