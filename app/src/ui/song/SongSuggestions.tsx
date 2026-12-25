// «Cómo tocarla»: ritmo y arpegio sugeridos según las etiquetas de la canción (función nueva de Trasteo 3.0).
// Se escuchan con los acordes de la propia canción y llevan a su ficha en Aprende › Ritmos o en el diccionario.
import { useEffect, useMemo, useRef, useState } from 'react';
import { playGuitarNotes, playStrumEvents, prefetchGuitar, stopGuitar, type GuitarTone } from '../../audio/guitar';
import { ToneSelect, saveTone, savedTone } from '../learn/guitarTones';
import { rhythmDemo, rhythmGridHtml, usesFlamencoStrum } from '../../features/learn/rhythms';
import { rhythmWithSongChords, suggestForTags } from '../../features/song/suggest';
import { arpeggioScheduleStrings, buildArpeggioTabHtml } from '../../music/arpeggios';
import { formatChordDisplay } from '../../music/notes';
import { usePrefs } from '../../state/prefs';
import { openView } from '../nav/legacy';
import { focusRhythm } from '../learn/RhythmsTab';
import { focusArpeggio } from '../tools/ChordExplorerModal';

const COLLAPSED_KEY = 'trasteo_v3_suggest_collapsed';
// Por defecto, plegada en el móvil (para no apartar la letra) y desplegada en escritorio (columna lateral).
const readCollapsed = (): boolean => {
  try { const v = localStorage.getItem(COLLAPSED_KEY); if (v === '1' || v === '0') return v === '1'; } catch { /* sin almacenamiento */ }
  return typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 1023px)').matches;
};

export function SongSuggestions({ tags, chords }: { tags: readonly string[]; chords: readonly string[] }) {
  const { prefs, tr } = usePrefs();
  const { tx } = tr;
  const show = (c: string) => formatChordDisplay(c, prefs.notation);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [playing, setPlaying] = useState<'rhythm' | 'arp' | null>(null);
  const [gtr, setGtr] = useState<GuitarTone>(savedTone);
  const timers = useRef<number[]>([]);
  const sug = useMemo(() => suggestForTags(tags), [tags]);
  const songChords = useMemo(() => chords.filter((c, i, a) => c && c !== a[i - 1]), [chords]);
  const rhythm = useMemo(() => rhythmWithSongChords(sug.rhythm, songChords), [sug, songChords]);
  const firstChord = songChords[0] || 'C';

  const token = useRef(0);
  const stop = () => {
    token.current++; stopGuitar();
    timers.current.forEach(clearTimeout); timers.current = [];
    document.querySelectorAll('#song-suggest .rhy-step-live').forEach((e) => e.classList.remove('rhy-step-live'));
    setPlaying(null);
  };
  useEffect(() => () => { token.current++; stopGuitar(); timers.current.forEach(clearTimeout); timers.current = []; }, []);
  useEffect(() => { if (!collapsed) prefetchGuitar(); }, [collapsed]);
  useEffect(() => { stop(); }, [sug.rhythm.id, sug.arpeggio.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleCollapsed = () => {
    const v = !collapsed; setCollapsed(v);
    try { localStorage.setItem(COLLAPSED_KEY, v ? '1' : '0'); } catch { /* sin almacenamiento */ }
    if (v) stop();
  };

  const playRhythm = () => {
    if (playing === 'rhythm') { stop(); return; }
    stop();
    saveTone(gtr);
    const my = token.current;
    setPlaying('rhythm');
    // En bucle (todos los acordes de la canción, una y otra vez) hasta pulsar «Parar» o salir.
    const round = () => {
      if (my !== token.current) return;
      const demo = rhythmDemo(rhythm, 2, true, { flamenco: usesFlamencoStrum(rhythm) });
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
    const perChord = (2 * arp.steps.length * arp.stepMs) / 1000; // arpeggioSchedule toca el patrón dos veces
    const list = songChords.length ? songChords : ['C'];
    const notes = list.flatMap((c, k) => arpeggioScheduleStrings(arp, c, false, gtr === 'ukulele').map((p) => ({ ...p, delay: p.delay + k * perChord })));
    const my = token.current;
    setPlaying('arp');
    const round = () => {
      if (my !== token.current) return;
      void playGuitarNotes(notes, { tone: gtr }).then(() => { if (my === token.current) { timers.current = [window.setTimeout(round, list.length * perChord * 1000)]; } });
    };
    round();
  };

  const openRhythm = () => { stop(); focusRhythm(sug.rhythm.id); openView('aprende-rhythms'); };
  const openArpeggio = () => { stop(); focusArpeggio(sug.arpeggio.id, firstChord); openView('diccionario'); };

  return (
    <section id="song-suggest" data-collapsed={collapsed ? "1" : undefined} aria-labelledby="song-suggest-title" className="mx-2 my-1.5 lg:mx-0 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-2">
      <div className="flex items-center justify-between gap-2">
        <button type="button" onClick={toggleCollapsed} aria-expanded={!collapsed} className="flex items-center gap-1.5 min-w-0 text-left">
          <i className="fa-solid fa-lightbulb text-amber-500 text-xs" aria-hidden="true"></i>
          <span id="song-suggest-title" className="text-[11px] font-extrabold text-stone-900">{tx('Cómo tocarla')}</span>
          <span className="text-[10px] text-stone-500 truncate">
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
          <div className="bg-white border border-[#E6DEC8] rounded-lg p-2 min-w-0">
            <div className="text-[9px] font-bold uppercase tracking-wider text-stone-500">{tx('Ritmo')}</div>
            <div className="text-[12px] font-extrabold text-stone-900 leading-tight">{tx(sug.rhythm.name)}</div>
            <div className="text-[10px] font-mono font-bold text-amber-800">{tx(sug.rhythm.compas)} · {sug.rhythm.bpm} BPM · {(rhythm.bars || []).slice(0, 8).map(show).join(' ')}{(rhythm.bars?.length ?? 0) > 8 ? ` … (${rhythm.bars!.length})` : ''}</div>
            {/* Rejilla: mismo HTML que en Aprende › Ritmos; solo datos de la biblioteca. */}
            <div className="contents" dangerouslySetInnerHTML={{ __html: rhythmGridHtml(sug.rhythm, tx).replace(/ id="rhy-grid-/, ' data-grid="') }} />
            <div className="flex gap-1.5 mt-1.5">
              <button type="button" onClick={playRhythm} aria-pressed={playing === 'rhythm'} className="flex-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold">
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
              <button type="button" onClick={playArpeggio} aria-pressed={playing === 'arp'} className="flex-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold">
                <i className={`fa-solid ${playing === 'arp' ? 'fa-stop' : 'fa-play'} mr-1`} aria-hidden="true"></i>{playing === 'arp' ? tx('Parar') : tx('Escuchar con sus acordes')}
              </button>
              <button type="button" onClick={openArpeggio} className="px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-[11px] font-bold">{tx('Ver en el diccionario')}</button>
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
