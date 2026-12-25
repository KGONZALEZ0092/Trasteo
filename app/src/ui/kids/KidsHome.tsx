// Modo niños: pantalla de inicio sencilla con 4 botones grandes (Aprende, Juega, Canciones, Afinar), lecciones con
// dibujos, canciones infantiles con acordes de 1–2 dedos en colores y un álbum de pegatinas. Para salir hay que
// resolver una suma.
import { useEffect, useMemo, useState } from 'react';
import { usePrefs } from '../../state/prefs';
import { ensureAudio } from '../../audio/synth';
import { playChordAudio } from '../../audio/chordSound';
import { playStrumEvents } from '../../audio/guitar';
import { FINGER_COLORS, KIDS_CHORDS, KIDS_LESSONS, KIDS_SONGS, STICKERS, exitQuestion, giveSticker, kidsLineParts, kidsStickers, setKidsOn, type KidsLesson } from '../../features/kids/kids';

type Screen = { k: 'home' } | { k: 'learn' } | { k: 'lesson'; i: number } | { k: 'play' } | { k: 'songs' } | { k: 'song'; id: string } | { k: 'album' };
export type KidsGame = 'notas' | 'eco' | 'dosmanos' | 'tuner';

const playKidsChord = (id: string) => { const c = KIDS_CHORDS[id]; if (c && ensureAudio()) playChordAudio(c.name, 'guitar', false, c.shape); };
const OPEN_FREQ = [82.41, 110, 146.83, 196, 246.94, 329.63];
const playString = (s: number) => { if (ensureAudio()) void playStrumEvents([{ kind: 'string', freq: OPEN_FREQ[s]!, string: s, duration: 1.4, delay: 0.02, velocity: 0.85 }]); };

export function KidsChordDiagram({ id, size = 150 }: { id: string; size?: number }) {
  const c = KIDS_CHORDS[id]; if (!c) return null;
  const W = 120, H = 150, x0 = 18, gap = (W - 2 * x0) / 5, y0 = 30, fh = 26;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={size} height={size * H / W} role="img" aria-label={c.label}>
      <rect x={x0} y={y0 - 4} width={W - 2 * x0} height="5" rx="2" fill="#44403c" />
      {[1, 2, 3, 4].map((f) => <line key={f} x1={x0} x2={W - x0} y1={y0 + f * fh} y2={y0 + f * fh} stroke="#a8a29e" strokeWidth="1.5" />)}
      {c.shape.map((_, s) => <line key={s} x1={x0 + s * gap} x2={x0 + s * gap} y1={y0} y2={y0 + 4 * fh} stroke="#78716c" strokeWidth={2.2 - s * 0.25} />)}
      {c.shape.map((f, s) => f < 0
        ? <text key={s} x={x0 + s * gap} y={y0 - 10} textAnchor="middle" fontSize="12" fontWeight="900" fill="#a8a29e">✕</text>
        : f === 0 ? <circle key={s} cx={x0 + s * gap} cy={y0 - 14} r="5" fill="none" stroke="#16a34a" strokeWidth="2.2" />
        : <g key={s}><circle cx={x0 + s * gap} cy={y0 + (f - 0.5) * fh} r="10" fill={FINGER_COLORS[c.fingers[s]!]} /><text x={x0 + s * gap} y={y0 + (f - 0.5) * fh + 4.5} textAnchor="middle" fontSize="13" fontWeight="900" fill="#fff">{c.fingers[s]}</text></g>)}
    </svg>
  );
}

function Art({ l, tx, onSong }: { l: KidsLesson; tx(s: string): string; onSong(id: string): void }) {
  const [strum, setStrum] = useState(-1);
  if (l.art === 'guitar') return (
    <svg viewBox="0 0 320 130" className="w-full max-w-md mx-auto" role="img" aria-label={tx('Guitarra')}>
      <rect x="6" y="48" width="44" height="34" rx="8" fill="#92400e" />{[0, 1, 2].map((i) => <g key={i}><circle cx={14 + i * 14} cy="44" r="4" fill="#facc15" /><circle cx={14 + i * 14} cy="86" r="4" fill="#facc15" /></g>)}
      <rect x="50" y="55" width="140" height="20" fill="#78350f" />{[0, 1, 2, 3, 4, 5, 6].map((i) => <line key={i} x1={62 + i * 19} x2={62 + i * 19} y1="55" y2="75" stroke="#e7e5e4" strokeWidth="2" />)}
      <path d="M190 65 C190 20 240 18 250 40 C258 20 316 22 316 65 C316 108 258 110 250 90 C240 112 190 110 190 65 Z" fill="#f59e0b" stroke="#b45309" strokeWidth="3" />
      <circle cx="262" cy="65" r="15" fill="#422006" /><rect x="292" y="52" width="8" height="26" rx="2" fill="#78350f" />
      {[[28, 22, 'Cabeza'], [120, 22, 'Mástil'], [120, 108, 'Trastes'], [262, 124, 'Boca'], [214, 12, 'Cuerpo']].map(([x, y, t]) => <text key={String(t)} x={Number(x)} y={Number(y)} textAnchor="middle" fontSize="13" fontWeight="800" fill="currentColor">{tx(String(t))}</text>)}
    </svg>
  );
  if (l.art === 'hold') return <div className="text-7xl text-center py-2" aria-hidden="true">🧒🎸🪑</div>;
  if (l.art === 'strings') return (
    <div className="space-y-2 py-1">
      {[5, 4, 3, 2, 1, 0].map((s) => (
        <button key={s} type="button" onClick={() => playString(s)} className="w-full flex items-center gap-3 py-2 px-3 rounded-2xl bg-white/80 border-2 border-amber-200 active:scale-[.98]">
          <span className="w-10 text-left text-lg font-black text-amber-700">{6 - s}ª</span>
          <span className="flex-1 rounded-full bg-stone-500" style={{ height: [7, 6, 5, 4, 3, 2][s] }}></span>
          <span className="text-2xl" aria-hidden="true">{s <= 1 ? '🐻' : s >= 4 ? '🐦' : '🎵'}</span>
        </button>
      ))}
    </div>
  );
  if (l.art === 'hand') return (
    <svg viewBox="0 0 200 170" className="w-56 mx-auto" role="img" aria-label={tx('Mano')}>
      <rect x="45" y="85" width="110" height="75" rx="30" fill="#fcd9b6" />
      <rect x="10" y="95" width="45" height="22" rx="11" fill="#e7c39f" transform="rotate(-25 30 106)" />
      {[[58, 1], [86, 2], [114, 3], [140, 4]].map(([x, f]) => (
        <g key={f}><rect x={x! - 12} y={f === 4 ? 40 : f === 2 ? 8 : 20} width="24" height={f === 4 ? 60 : f === 2 ? 92 : 80} rx="12" fill="#fcd9b6" />
          <circle cx={x} cy={f === 4 ? 52 : f === 2 ? 22 : 34} r="11" fill={FINGER_COLORS[f!]} /><text x={x} y={(f === 4 ? 52 : f === 2 ? 22 : 34) + 5} textAnchor="middle" fontSize="14" fontWeight="900" fill="#fff">{f}</text></g>
      ))}
    </svg>
  );
  if (l.art === 'strum') {
    const go = () => { if (!ensureAudio()) return; [0, 1, 2, 3].forEach((i) => setTimeout(() => { setStrum(i); playChordAudio('Em', 'guitar', false, KIDS_CHORDS.Em!.shape); }, i * 800)); setTimeout(() => setStrum(-1), 3300); };
    return (
      <div className="text-center py-2">
        <div className="flex justify-center gap-3 text-4xl font-black mb-3">{[1, 2, 3, 4].map((n, i) => <span key={n} className={`w-14 h-14 rounded-2xl flex items-center justify-center ${strum === i ? 'bg-amber-400 text-white scale-110' : 'bg-white/80 text-amber-700'} transition`}>{n}</span>)}</div>
        <button type="button" onClick={go} className="px-6 py-3 rounded-2xl bg-amber-500 text-white text-lg font-black"><i className="fa-solid fa-play mr-2" aria-hidden="true"></i>{tx('Escuchar')}</button>
      </div>
    );
  }
  if (l.art === 'chord' && l.chord) return (
    <div className="flex flex-col items-center gap-2 py-1"><KidsChordDiagram id={l.chord} size={170} />
      <button type="button" onClick={() => playKidsChord(l.chord!)} className="px-6 py-3 rounded-2xl bg-amber-500 text-white text-lg font-black"><i className="fa-solid fa-volume-high mr-2" aria-hidden="true"></i>{tx('Escuchar')}</button></div>
  );
  if (l.art === 'change' && l.chords) {
    const go = () => { [0, 1, 2, 3, 4, 5, 6, 7].forEach((i) => setTimeout(() => playKidsChord(l.chords![Math.floor(i / 4) % 2]!), i * 700)); };
    return (
      <div className="flex flex-col items-center gap-2 py-1"><div className="flex gap-4">{l.chords.map((c) => <div key={c} className="text-center"><KidsChordDiagram id={c} size={120} /><div className="font-black text-amber-800">{tx(KIDS_CHORDS[c]!.label)}</div></div>)}</div>
        <button type="button" onClick={go} className="px-6 py-3 rounded-2xl bg-amber-500 text-white text-lg font-black"><i className="fa-solid fa-play mr-2" aria-hidden="true"></i>{tx('Escuchar')}</button></div>
    );
  }
  if (l.art === 'song' && l.song) return <div className="text-center py-2"><button type="button" onClick={() => onSong(l.song!)} className="px-6 py-4 rounded-2xl bg-pink-500 text-white text-xl font-black">🐣 {tx('Abrir la canción')}</button></div>;
  return null;
}

let lastScreen: Screen = { k: 'home' };

export function KidsHome({ onOpenGame }: { onOpenGame(g: KidsGame): void }) {
  const { tr, toast } = usePrefs();
  const { tx } = tr;
  const [scr, setScr0] = useState<Screen>(lastScreen);
  const setScr = (s: Screen) => { lastScreen = s; setScr0(s); };
  const [stickers, setStickers] = useState(kidsStickers);
  const [gate, setGate] = useState<{ a: number; b: number } | null>(null);
  const [ans, setAns] = useState('');
  useEffect(() => { const h = () => setStickers(kidsStickers()); window.addEventListener('trasteo:kids', h); return () => window.removeEventListener('trasteo:kids', h); }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [scr]);
  const reward = (id: string) => { if (giveSticker(id)) toast(`${STICKERS[id] ?? '⭐'} ${tx('¡Pegatina nueva para tu álbum!')}`); else toast(tx('¡Muy bien!')); };
  const total = Object.keys(STICKERS).length;

  const big = 'rounded-3xl p-4 text-white font-black text-xl flex flex-col items-center justify-center gap-2 shadow-lg active:scale-95 transition min-h-[130px]';
  const back = (to: Screen) => (
    <button type="button" onClick={() => setScr(to)} className="w-12 h-12 rounded-2xl bg-white/90 border-2 border-amber-200 text-amber-700 text-xl flex items-center justify-center" aria-label={tx('Volver')}><i className="fa-solid fa-arrow-left" aria-hidden="true"></i></button>
  );

  const song = scr.k === 'song' ? KIDS_SONGS.find((s) => s.id === scr.id) : undefined;
  const songChords = useMemo(() => (song ? [...new Set([...song.body.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]!))] : []), [song]);

  return (
    <div id="kids-home" className="min-h-screen bg-gradient-to-b from-amber-100 via-orange-50 to-pink-100 text-stone-800 px-4 pt-4 pb-10 select-none">
      {scr.k === 'home' && (<>
        <div className="flex items-center justify-between mb-4">
          <div className="text-3xl font-black text-amber-600 tracking-tight">Trasteo <span className="text-pink-500">Kids</span></div>
          <button type="button" id="kids-exit" onClick={() => { setAns(''); setGate(exitQuestion()); }} className="text-[11px] text-stone-500 underline">{tx('Salir del modo niños')}</button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <button type="button" id="kids-learn" onClick={() => setScr({ k: 'learn' })} className={`${big} bg-gradient-to-br from-amber-400 to-orange-500`}><span className="text-5xl" aria-hidden="true">📚</span>{tx('Aprende')}</button>
          <button type="button" id="kids-play" onClick={() => setScr({ k: 'play' })} className={`${big} bg-gradient-to-br from-emerald-400 to-teal-500`}><span className="text-5xl" aria-hidden="true">🎮</span>{tx('Juega')}</button>
          <button type="button" id="kids-songs" onClick={() => setScr({ k: 'songs' })} className={`${big} bg-gradient-to-br from-pink-400 to-rose-500`}><span className="text-5xl" aria-hidden="true">🎵</span>{tx('Canciones')}</button>
          <button type="button" id="kids-tune" onClick={() => onOpenGame('tuner')} className={`${big} bg-gradient-to-br from-sky-400 to-indigo-500`}><span className="text-5xl" aria-hidden="true">🎯</span>{tx('Afinar')}</button>
        </div>
        <button type="button" id="kids-album" onClick={() => setScr({ k: 'album' })} className="mt-4 w-full rounded-3xl bg-white/90 border-2 border-amber-200 p-3 flex items-center gap-3 text-left">
          <span className="text-4xl" aria-hidden="true">📒</span>
          <span className="flex-1"><span className="block font-black text-lg text-amber-800">{tx('Mi álbum de pegatinas')}</span><span className="text-sm text-stone-600">{stickers.length} / {total} {tx('pegatinas')}</span></span>
          <span className="text-2xl tracking-tight">{stickers.slice(-4).map((s) => STICKERS[s]).join('')}</span>
        </button>
      </>)}

      {scr.k === 'learn' && (<>
        <div className="flex items-center gap-3 mb-3">{back({ k: 'home' })}<h1 className="text-2xl font-black text-amber-700">{tx('Aprende')}</h1></div>
        <div className="space-y-2">
          {KIDS_LESSONS.map((l, i) => (
            <button key={l.id} type="button" onClick={() => setScr({ k: 'lesson', i })} className="w-full flex items-center gap-3 rounded-2xl bg-white/90 border-2 border-amber-200 p-3 text-left active:scale-[.98]">
              <span className="text-3xl" aria-hidden="true">{l.emoji}</span>
              <span className="flex-1 font-extrabold text-lg">{i + 1}. {tx(l.title)}</span>
              {stickers.includes(l.id) && <span className="text-xl" aria-label={tx('Hecho')}>✅</span>}
            </button>
          ))}
        </div>
      </>)}

      {scr.k === 'lesson' && (() => { const l = KIDS_LESSONS[scr.i]!; return (<>
        <div className="flex items-center gap-3 mb-3">{back({ k: 'learn' })}<h1 className="text-xl font-black text-amber-700 flex-1">{l.emoji} {tx(l.title)}</h1></div>
        <div id="kids-lesson" className="rounded-3xl bg-white/90 border-2 border-amber-200 p-4 space-y-3">
          <Art l={l} tx={tx} onSong={(id) => setScr({ k: 'song', id })} />
          <ul className="space-y-2 text-lg leading-snug">{l.text.map((t, i) => <li key={i} className="flex gap-2"><span className="text-amber-500 font-black">•</span><span>{tx(t)}</span></li>)}</ul>
        </div>
        <div className="flex gap-2 mt-3">
          <button type="button" id="kids-done" onClick={() => { reward(l.id); if (scr.i < KIDS_LESSONS.length - 1) setScr({ k: 'lesson', i: scr.i + 1 }); else setScr({ k: 'learn' }); }} className="flex-1 py-4 rounded-2xl bg-emerald-500 text-white text-xl font-black">{tx('¡Lo hice!')} ⭐</button>
        </div>
      </>); })()}

      {scr.k === 'play' && (<>
        <div className="flex items-center gap-3 mb-3">{back({ k: 'home' })}<h1 className="text-2xl font-black text-emerald-700">{tx('Juega')}</h1></div>
        <div className="space-y-3">
          {([['notas', '🎯', 'Notas de las cuerdas', 'Se ilumina una cuerda al aire: ¿qué nota es?'], ['eco', '👏', 'Eco rítmico', 'Escucha el ritmo y repítelo'], ['dosmanos', '🥁', 'Dos manos', 'Toca grave y agudo, despacito']] as [KidsGame, string, string, string][]).map(([g, e, t, d]) => (
            <button key={g} type="button" id={`kids-game-${g}`} onClick={() => onOpenGame(g)} className="w-full flex items-center gap-3 rounded-3xl bg-white/90 border-2 border-emerald-200 p-4 text-left active:scale-[.98]">
              <span className="text-4xl" aria-hidden="true">{e}</span><span className="flex-1"><span className="block font-black text-xl">{tx(t)}</span><span className="text-sm text-stone-600">{tx(d)}</span></span>
            </button>
          ))}
        </div>
      </>)}

      {scr.k === 'songs' && (<>
        <div className="flex items-center gap-3 mb-3">{back({ k: 'home' })}<h1 className="text-2xl font-black text-pink-600">{tx('Canciones')}</h1></div>
        <div className="space-y-2">
          {KIDS_SONGS.map((s) => (
            <button key={s.id} type="button" onClick={() => setScr({ k: 'song', id: s.id })} className="w-full flex items-center gap-3 rounded-2xl bg-white/90 border-2 border-pink-200 p-3 text-left active:scale-[.98]">
              <span className="text-3xl" aria-hidden="true">{s.emoji}</span><span className="flex-1 font-extrabold text-lg">{s.title}</span>
              {stickers.includes('s-' + s.id) && <span className="text-xl">✅</span>}
            </button>
          ))}
        </div>
      </>)}

      {scr.k === 'song' && song && (<>
        <div className="flex items-center gap-3 mb-2">{back({ k: 'songs' })}<h1 className="text-xl font-black text-pink-600 flex-1">{song.emoji} {song.title}</h1></div>
        <div className="text-[11px] text-stone-500 mb-2">{tx(song.origin)}</div>
        <div className="flex gap-3 justify-center mb-3">{songChords.map((c) => (
          <button key={c} type="button" onClick={() => playKidsChord(c)} className="rounded-2xl bg-white/90 border-2 border-pink-200 p-1.5 text-center">
            <KidsChordDiagram id={c} size={84} /><div className="font-black text-pink-700 text-sm">{tx(KIDS_CHORDS[c]?.label ?? c)}</div>
          </button>
        ))}</div>
        <div id="kids-song" className="rounded-3xl bg-white/90 border-2 border-pink-200 p-4 space-y-4">
          {song.body.split('\n').map((line, i) => (
            <div key={i} className="flex flex-wrap items-end leading-tight">
              {kidsLineParts(line).map((p, j) => (
                <span key={j} className="inline-flex flex-col">
                  <span className="h-8">{p.chord && <button type="button" onClick={() => playKidsChord(p.chord!)} className="px-2 py-0.5 rounded-lg text-white font-black text-base" style={{ background: p.chord === 'C' ? '#f97316' : p.chord === 'G7' ? '#8b5cf6' : '#0ea5e9' }}>{p.chord}</button>}</span>
                  <span className="text-xl font-semibold whitespace-pre">{p.text || ' '}</span>
                </span>
              ))}
            </div>
          ))}
        </div>
        <button type="button" id="kids-song-done" onClick={() => reward('s-' + song.id)} className="mt-3 w-full py-4 rounded-2xl bg-emerald-500 text-white text-xl font-black">{tx('¡La he tocado!')} 🎉</button>
      </>)}

      {scr.k === 'album' && (<>
        <div className="flex items-center gap-3 mb-3">{back({ k: 'home' })}<h1 className="text-2xl font-black text-amber-700">{tx('Mi álbum de pegatinas')}</h1></div>
        <div id="kids-album-grid" className="grid grid-cols-4 gap-3">
          {Object.entries(STICKERS).map(([id, e]) => (
            <div key={id} className={`aspect-square rounded-2xl flex items-center justify-center text-4xl border-2 ${stickers.includes(id) ? 'bg-white border-amber-300 shadow' : 'bg-white/40 border-dashed border-stone-300 grayscale opacity-40'}`}>{stickers.includes(id) ? e : '❔'}</div>
          ))}
        </div>
        <p className="text-sm text-stone-600 mt-3 text-center">{tx('Completa lecciones y canciones para conseguir todas las pegatinas.')}</p>
      </>)}

      {gate && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-3xl p-5 w-full max-w-xs text-center space-y-3">
            <div className="font-black text-lg">{tx('Pregunta para mayores')}</div>
            <div className="text-3xl font-black text-amber-600">{gate.a} + {gate.b} = ?</div>
            <input id="kids-gate-input" inputMode="numeric" value={ans} onChange={(e) => setAns(e.target.value.replace(/\D/g, '').slice(0, 3))} className="w-full text-center text-2xl font-black border-2 border-stone-300 rounded-2xl py-2" autoFocus />
            <div className="flex gap-2">
              <button type="button" onClick={() => setGate(null)} className="flex-1 py-2.5 rounded-2xl bg-stone-200 font-bold">{tx('Cancelar')}</button>
              <button type="button" id="kids-gate-ok" onClick={() => { if (Number(ans) === gate.a + gate.b) { setGate(null); lastScreen = { k: 'home' }; setKidsOn(false); } else { setAns(''); setGate(exitQuestion()); toast(tx('No es correcto')); } }} className="flex-1 py-2.5 rounded-2xl bg-amber-500 text-white font-black">{tx('Salir')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
