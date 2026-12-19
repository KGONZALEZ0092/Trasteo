// Vista de canción: traslado de #view-song y renderSongView() de index.html (mismo marcado y clases).
// Incluye lo que ya funciona en la v3: transposición, cejilla, versión fácil, notación, tamaño de letra,
// «Solo acordes», versiones y favorita. El resto de controles llega en sus bloques (ver informe).
import { useEffect, useMemo, useState } from 'react';
import type { Song } from '../../data/types';
import { bestVotedVersion, isSongUnreviewed, versionVoteScore } from '../../features/library/filterSongs';
import { bestEasyCapo } from '../../music/easy';
import { formatChordDisplay } from '../../music/notes';
import { chordRowPieces, layoutSong, targetKey } from '../../music/songLayout';
import { displaySongTitle } from '../../music/text';
import { FREE_FAVORITES_LIMIT, useLibrary } from '../../state/library';
import { usePrefs } from '../../state/prefs';
import { clampSongFontSize, clampUiScale } from '../theme';

const HDR_BTN = 'w-7 h-7 rounded-lg bg-zinc-900 hover:bg-zinc-800 active:scale-95 flex items-center justify-center border border-zinc-700 transition text-[11px]';
const SMALL = 'px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-white text-stone-800 border border-[#DED5C1] hover:bg-stone-100';

export function SongView({ song, onBack }: { song: Song; onBack(): void }) {
  const { prefs, update, tr, toast, store } = usePrefs();
  const { t, tx } = tr;
  const { favorites, toggleFavorite } = useLibrary();
  const [versionId, setVersionId] = useState(() => bestVotedVersion(song).id);
  const version = song.versions.find((v) => v.id === versionId) ?? bestVotedVersion(song);
  const [transpose, setTranspose] = useState(0);
  const [easy, setEasy] = useState(() => store.readEasyMode());
  const [capo, setCapo] = useState(() => (store.readEasyMode() ? bestEasyCapo(version.content, 0) : 0));
  const [chordsOnly, setChordsOnly] = useState(false);

  useEffect(() => { window.scrollTo?.(0, 0); }, [song.id]);

  // En el móvil los controles van plegados bajo «Controles» (preferencia compartida con la app actual).
  const [collapsed, setCollapsed] = useState(() => {
    try { const v = window.localStorage.getItem('trasteo_song_controls_collapsed'); return v === null ? true : v === '1'; } catch { return true; }
  });
  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    try { window.localStorage.setItem('trasteo_song_controls_collapsed', next ? '1' : '0'); } catch { /* sin almacenamiento */ }
  };

  const shift = transpose - capo;
  const tk = targetKey(version.key || song.key || 'C', shift);
  const show = (ch: string) => formatChordDisplay(ch, prefs.notation);
  const layout = useMemo(() => layoutSong(version.content || '', { shift, flats: tk.flats, easy }), [version.content, shift, tk.flats, easy]);
  const scale = clampUiScale(prefs.uiScale);
  const fsL = Math.round(prefs.fontSizePx * scale);
  const fsC = Math.round(Math.max(12, prefs.fontSizePx - 1) * scale);
  const isFav = favorites.has(String(song.id));

  const changeCapo = (delta: number) => {
    const next = Math.max(0, Math.min(9, capo + delta));
    setCapo(next);
    if (next === capo && delta > 0) toast(tx('La cejilla llega hasta el traste 9'));
    else if (next > 0) toast(tx(`Cejilla en el traste ${next}: los acordes que ves son las formas que tocas`));
    else toast(tx('Sin cejilla: los acordes suenan tal cual'));
  };
  const toggleEasy = () => {
    const on = !easy;
    setEasy(on);
    store.writeEasyMode(on);
    if (on) {
      const c = bestEasyCapo(version.content, transpose);
      setCapo(c);
      toast(c ? tx(`Versión fácil: pon la cejilla en el traste ${c}`) : tx('Versión fácil: acordes abiertos sin cejilla'));
    } else {
      setCapo(0);
      toast(tx('Acordes originales'));
    }
  };
  const changeFontSize = (delta: number) => {
    const fontSizePx = clampSongFontSize(prefs.fontSizePx + delta);
    update({ fontSizePx });
    toast(tx(`Tamaño de letra: ${fontSizePx}px`));
  };
  const onFav = () => { if (!toggleFavorite(song.id)) toast(tx(`Límite de ${FREE_FAVORITES_LIMIT} favoritos alcanzado en la versión gratis. Activa PRO para ilimitados.`)); };

  const verAuthor = version.submittedBy || song.submittedBy || '';
  const chordToken = (ch: string, shown: string, key: string | number) => (
    <span key={key} className="chord-token" data-ch={ch}>{shown}</span>
  );

  return (
    <div className="flex-1 flex flex-col">
      <header className="app-bar sticky top-0 z-20 bg-black text-white border-b border-zinc-800 px-2 lg:px-6 py-1.5 flex flex-wrap lg:flex-nowrap items-center justify-start lg:justify-between gap-1">
        <button type="button" onClick={onBack} className={`${HDR_BTN} text-zinc-100 shrink-0`} title={tx('Volver')} aria-label={tx('Volver')}>
          <i className="fa-solid fa-arrow-left" aria-hidden="true"></i>
        </button>
        <div className="min-w-0 order-last w-full lg:order-none lg:w-auto lg:flex-1 px-1 pt-0.5 lg:pt-0">
          <div className="flex items-baseline gap-1.5 truncate">
            <h2 className="text-[13px] lg:text-base font-bold truncate leading-none">{displaySongTitle(song)}</h2>
            <span className="text-[11px] text-zinc-400 truncate leading-none">{(song.artist || '') + (song.submittedBy ? ` · ${t('sentBy')} ${song.submittedBy}` : '')}</span>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0 ml-auto lg:ml-0">
          <button type="button" onClick={onFav} className={`${HDR_BTN} text-zinc-300`} title={tx('Favorita')} aria-label={tx('Favorita')} aria-pressed={isFav}>
            <i className={`fa-${isFav ? 'solid' : 'regular'} fa-star ${isFav ? 'text-amber-400' : ''}`} aria-hidden="true"></i>
          </button>
        </div>
      </header>

      <div className="flex-1 flex flex-col lg:grid lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-5 lg:order-2 lg:sticky lg:top-10 lg:max-h-[calc(100vh-2.5rem)] lg:overflow-y-auto lg:border-l lg:border-[#E6DEC8] bg-[#FAF7F2]/60">
          <div id="song-controls-bar" className={`bg-[#F7F4EE] border-b border-[#E6DEC8] px-2 py-1 space-y-1 ${collapsed ? 'ctl-collapsed' : ''}`}>
            <div id="song-controls-mini" className="flex items-center gap-1.5">
              <button type="button" onClick={toggleCollapsed} aria-expanded={!collapsed} className="flex items-center gap-1.5 px-2.5 rounded-lg bg-white border border-[#DED5C1] text-stone-800 font-bold">
                <i className="fa-solid fa-sliders text-amber-700" aria-hidden="true"></i><span>{tx('Controles')}</span>
                <i className={`fa-solid fa-chevron-${collapsed ? 'down' : 'up'} text-[10px] text-stone-500`} aria-hidden="true"></i>
              </button>
              <span className="flex-1 min-w-0 truncate text-stone-600 font-semibold">{[`Tono ${show(tk.key)}`, capo ? `Cejilla ${capo}` : ''].filter(Boolean).join(' · ')}</span>
            </div>
            {song.versions.length > 1 && (
              <div className="bg-[#F7F4EE] border border-[#E6DEC8] rounded-lg px-2 py-1 flex items-center justify-between gap-1.5 text-[10px]">
                <div className="flex items-center gap-1 flex-1 min-w-0">
                  <i className="fa-solid fa-code-branch text-amber-700 text-[10px] shrink-0" aria-hidden="true"></i>
                  <select value={version.id} onChange={(e) => setVersionId(e.target.value)} aria-label={tx('Versiones')}
                    className="flex-1 min-w-0 bg-white border border-[#DED5C1] rounded-lg px-1.5 py-0.5 text-[11px] font-bold text-stone-800 truncate focus:outline-none focus:border-amber-600">
                    {song.versions.map((v, idx) => {
                      const sc = versionVoteScore(v);
                      return <option key={v.id} value={v.id}>{`${v.label || `${t('versionWord')} ${idx + 1}`} (${sc >= 0 ? '+' + sc : sc})`}</option>;
                    })}
                  </select>
                </div>
              </div>
            )}
            <div className="ctl-row flex flex-wrap lg:flex-nowrap items-center justify-start lg:justify-between gap-1 text-[11px]">
              <div className="flex items-center gap-0.5 bg-white border border-[#DED5C1] rounded-md px-0.5 py-0.5 shrink-0">
                <button type="button" onClick={() => setTranspose((n) => n - 1)} className="w-4 h-5 rounded hover:bg-stone-100 font-bold text-stone-700 text-[10px]" title={tx('Bajar medio tono')} aria-label={tx('Bajar medio tono')}>-½</button>
                <span className="font-bold text-amber-700 min-w-[1.8rem] text-center text-[10px]" aria-live="polite">{show(tk.key)}</span>
                <button type="button" onClick={() => setTranspose((n) => n + 1)} className="w-4 h-5 rounded hover:bg-stone-100 font-bold text-stone-700 text-[10px]" title={tx('Subir medio tono')} aria-label={tx('Subir medio tono')}>+½</button>
              </div>
              <div className="flex items-center gap-0.5 bg-white border border-[#DED5C1] rounded-md px-1 py-0.5 shrink-0">
                <span className="text-[9px] text-stone-500 font-semibold">Capo</span>
                <button type="button" onClick={() => changeCapo(-1)} className="w-3.5 h-5 rounded hover:bg-stone-100 font-bold text-stone-700 text-[10px]" aria-label={tx('Bajar cejilla')}>-</button>
                <span className="font-bold text-stone-800 w-3 text-center text-[10px]">{capo}</span>
                <button type="button" onClick={() => changeCapo(1)} className="w-3.5 h-5 rounded hover:bg-stone-100 font-bold text-stone-700 text-[10px]" aria-label={tx('Subir cejilla')}>+</button>
              </div>
              <button type="button" onClick={toggleEasy} aria-pressed={easy} title={tx('Versión fácil: acordes sencillos y cejilla sugerida')}
                className={`flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold shrink-0 border transition ${easy ? 'bg-emerald-600 border-emerald-600 text-white' : 'bg-white border-[#DED5C1] text-stone-700'}`}>
                <i className="fa-solid fa-seedling" aria-hidden="true"></i><span>{tx('Fácil')}</span>
              </button>
              <div className="flex items-center gap-0.5 bg-white border border-[#DED5C1] rounded-md px-0.5 py-0.5 shrink-0">
                <button type="button" onClick={() => changeFontSize(-1)} className="w-4 h-5 rounded hover:bg-stone-100 font-bold text-stone-700 text-[10px]" title={tx('Reducir letra')} aria-label={tx('Reducir letra')}>A-</button>
                <button type="button" onClick={() => changeFontSize(1)} className="w-4 h-5 rounded hover:bg-stone-100 font-bold text-stone-700 text-[10px]" title={tx('Aumentar letra')} aria-label={tx('Aumentar letra')}>A+</button>
              </div>
              <button type="button" onClick={() => setChordsOnly((v) => !v)} aria-pressed={chordsOnly} title={tx('Solo acordes')}
                className={`px-1.5 py-0.5 rounded-md border font-semibold text-[10px] shrink-0 ${chordsOnly ? 'bg-amber-500 text-zinc-950 border-amber-500' : 'bg-white border-[#DED5C1] text-stone-700'}`}>{tx('Acordes')}</button>
              <button type="button" onClick={() => update({ notation: prefs.notation === 'english' ? 'latin' : 'english' })} className={SMALL} title={tx('Cambiar notación')}>
                {prefs.notation === 'english' ? 'C D E' : 'Do Re Mi'}
              </button>
            </div>
          </div>
        </div>

        <main id="song-content" className="lg:col-span-7 lg:order-1 flex-1 px-3.5 lg:px-8 py-3 lg:py-6 overflow-x-auto">
          {layout.lines.map((line) => {
            if (line.kind === 'section') return <div key={line.index} className="mt-4 mb-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-700">{line.name}</div>;
            if (line.kind === 'text') return chordsOnly ? null : <div key={line.index} className="lyric-line" style={{ fontSize: fsL }}>{line.text || ' '}</div>;
            if (!chordsOnly && line.lyric.trim()) {
              return (
                <div key={line.index} className="song-seg-line mb-2">
                  {line.segments.map((s, i) => (
                    <span key={i} className="seg">
                      <span className="chord-line seg-ch" style={{ fontSize: fsC }}>{s.chord ? chordToken(s.chord, show(s.chord), 0) : ' '}</span>
                      <span className="lyric-line seg-ly" style={{ fontSize: fsL }}>{s.lyric || ' '}</span>
                    </span>
                  ))}
                </div>
              );
            }
            return (
              <div key={line.index} className="mb-2">
                <div className="chord-line" style={{ fontSize: fsC }}>
                  {chordRowPieces(line.segments, show).map((p, i) => <span key={i}>{p.pad}{chordToken(p.chord, p.shown, 0)}</span>)}
                </div>
                {!chordsOnly && <div className="lyric-line" style={{ fontSize: fsL }}>{line.lyric}</div>}
              </div>
            );
          })}
          <div className="mt-8 pt-3 border-t border-[#EFE9DC] flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-500">
            <span>
              {verAuthor ? `${version.label || tx('Versión')} · ${t('sentBy')} ${verAuthor}` : (version.label || '')}
              {isSongUnreviewed(song) && <> · <span className="text-sky-700 font-bold">{tx('sin revisar')}</span></>}
            </span>
          </div>
        </main>
      </div>
    </div>
  );
}
