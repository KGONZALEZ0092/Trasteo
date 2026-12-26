// Editor «Arrastrar» de la ventana de subir canción: cada línea de la letra lleva encima su carril de acordes.
// Los acordes se arrastran desde la paleta (o se mueven entre carriles) con el dedo o el ratón; al tocar uno se
// edita escribiendo, y al tocar un hueco del carril se escribe uno nuevo ahí. Lo que se escribe tiene que ser un
// acorde válido. Guarda en el mismo formato [Am]letra que el modo Texto.
import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  normalizeChordInput, parseBracketLines, placeChord, removeChord, serializeBracketLines, songChordPalette, type EditorLine,
} from '../../features/contrib/chordEditor';
import { usePrefs } from '../../state/prefs';

const BASIC = ['C', 'G', 'D', 'A', 'E', 'Am', 'Em', 'Dm', 'F', 'B7'];
const MONO = 'font-mono text-[13px]';

interface Drag { chord: string; from?: { li: number; ci: number }; x: number; y: number; sx: number; sy: number; moved: boolean; grab: number }
interface Editing { li: number; pos: number; ci?: number; text: string; bad?: boolean }

export function ChordDragEditor({ value, onChange }: { value: string; onChange(v: string): void }) {
  const { tr, toast } = usePrefs();
  const { tx } = tr;
  const lines = useMemo(() => parseBracketLines(value), [value]);
  const [extra, setExtra] = useState<string[]>([]);
  const [newChord, setNewChord] = useState('');
  const [drag, setDrag] = useState<Drag | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [hoverLi, setHoverLi] = useState<number | null>(null);
  const [full, setFull] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const charW = useRef(7.8);
  const meter = useRef<HTMLSpanElement>(null);
  const dragRef = useRef<Drag | null>(null);
  const editInput = useRef<HTMLInputElement>(null);

  useEffect(() => { if (meter.current) charW.current = meter.current.getBoundingClientRect().width / 20 || 7.8; });
  useEffect(() => { editInput.current?.focus(); }, [editing?.li, editing?.pos]);

  const palette = useMemo(() => {
    const p = songChordPalette(lines).filter((c) => normalizeChordInput(c) === c);
    for (const c of [...extra, ...BASIC]) if (!p.includes(c)) p.push(c);
    return p;
  }, [lines, extra]);

  const commit = (next: EditorLine[]) => onChange(serializeBracketLines(next));

  /** Posición (carácter) de un punto de la pantalla dentro de la línea li. */
  const posAt = (lane: HTMLElement, clientX: number, li: number, grab = 0) => {
    const r = lane.getBoundingClientRect();
    const max = (lines[li]?.text.length ?? 0) + 24;
    return Math.max(0, Math.min(max, Math.round((clientX - r.left - grab) / charW.current)));
  };
  const laneUnder = (x: number, y: number): { el: HTMLElement; li: number } | null => {
    const el = (document.elementFromPoint(x, y) as HTMLElement | null)?.closest('[data-li]') as HTMLElement | null;
    return el ? { el: el.querySelector('[data-lane]') as HTMLElement ?? el, li: Number(el.dataset.li) } : null;
  };

  const startDrag = (e: RPointerEvent<HTMLElement>, chord: string, from?: { li: number; ci: number }) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault(); e.stopPropagation();
    const grab = from ? Math.min(e.clientX - e.currentTarget.getBoundingClientRect().left, charW.current) : 0;
    const d: Drag = { chord, from, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false, grab };
    dragRef.current = d; setDrag(d);
  };

  useEffect(() => {
    if (!drag) return;
    const move = (e: PointerEvent) => {
      const d = dragRef.current; if (!d) return;
      const moved = d.moved || Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 6;
      const nd = { ...d, x: e.clientX, y: e.clientY, moved };
      dragRef.current = nd; setDrag(nd);
      setHoverLi(moved ? laneUnder(e.clientX, e.clientY)?.li ?? null : null);
      e.preventDefault();
    };
    const up = (e: PointerEvent) => {
      const d = dragRef.current; dragRef.current = null; setDrag(null); setHoverLi(null);
      if (!d) return;
      if (!d.moved) {
        // Toque sin arrastrar: en un acorde colocado, editarlo; en la paleta, nada (hay que arrastrarlo).
        if (d.from) { const c = lines[d.from.li]?.chords[d.from.ci]; if (c) setEditing({ li: d.from.li, pos: c.pos, ci: d.from.ci, text: c.chord }); }
        else toast(tx('Arrastra el acorde hasta su sitio, encima de la letra'));
        return;
      }
      const hit = laneUnder(e.clientX, e.clientY);
      if (hit && lines[hit.li] && (lines[hit.li]!.text || lines[hit.li]!.chords.length || hit.li < lines.length)) {
        commit(placeChord(lines, hit.li, posAt(hit.el, e.clientX, hit.li, d.grab), d.chord, d.from));
      } else if (d.from) {
        commit(removeChord(lines, d.from.li, d.from.ci)); // arrastrado fuera: se quita
      }
    };
    // Desplazamiento automático mientras se arrastra: si el dedo se queda cerca del borde de arriba o de abajo
    // (de la zona visible de la letra), la letra sigue moviéndose aunque el dedo esté quieto.
    let raf = 0;
    const tick = () => {
      const d = dragRef.current; const sc = scroller.current;
      if (d && d.moved && sc) {
        const r = sc.getBoundingClientRect();
        const top = Math.max(r.top, 0), bottom = Math.min(r.bottom, window.innerHeight);
        const edge = Math.min(90, (bottom - top) / 4);
        let dy = 0;
        if (d.y < top + edge) dy = -Math.ceil((top + edge - d.y) / 5);
        else if (d.y > bottom - edge) dy = Math.ceil((d.y - (bottom - edge)) / 5);
        if (dy) {
          const before = sc.scrollTop; sc.scrollTop += dy;
          // Si la letra ya no puede moverse más, se mueve la ventana que la contiene.
          if (sc.scrollTop === before) { const outer = sc.closest('.overflow-y-auto:not(#chord-drag-scroll)') as HTMLElement | null; if (outer) outer.scrollTop += dy; }
          setHoverLi(laneUnder(d.x, d.y)?.li ?? null);
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
  }, [drag !== null, lines]); // eslint-disable-line react-hooks/exhaustive-deps

  const finishEdit = (ed: Editing | null = editing) => {
    if (!ed) return;
    const txt = ed.text.trim();
    if (!txt) { if (ed.ci != null) commit(removeChord(lines, ed.li, ed.ci)); setEditing(null); return; }
    const c = normalizeChordInput(txt);
    if (!c) { setEditing({ ...ed, bad: true }); toast(`«${txt}» ${tx('no es un acorde válido (ej.: Am, G7, F#m, C/G)')}`); return; }
    commit(placeChord(lines, ed.li, ed.pos, c, ed.ci != null ? { li: ed.li, ci: ed.ci } : undefined));
    setEditing(null);
  };

  const addToPalette = () => {
    const c = normalizeChordInput(newChord);
    if (!c) { toast(`«${newChord.trim()}» ${tx('no es un acorde válido (ej.: Am, G7, F#m, C/G)')}`); return; }
    if (!palette.includes(c)) setExtra((x) => [c, ...x]);
    setNewChord('');
  };

  const hasLyrics = lines.some((l) => l.text.trim());

  const ui = (
    <div id="chord-drag-editor" className={full ? 'fixed inset-0 z-[70] bg-white flex flex-col' : 'rounded-xl border border-[#DED5C1] bg-white'}>
      <span ref={meter} aria-hidden="true" className={`${MONO} absolute invisible whitespace-pre`}>{'M'.repeat(20)}</span>
      <div className={`sticky top-0 z-10 bg-[#FFFDF9] border-b border-[#EFE9DC] p-2 ${full ? 'pt-[max(0.5rem,env(safe-area-inset-top))]' : 'rounded-t-xl'}`}>
        <div className="flex justify-end mb-1.5">
          <button type="button" id="chord-editor-full" onClick={() => setFull((f) => !f)} className="px-2.5 py-1 rounded-lg bg-stone-900 text-white text-[11px] font-bold flex items-center gap-1.5">
            <i className={`fa-solid ${full ? 'fa-compress' : 'fa-expand'}`} aria-hidden="true"></i>{full ? tx('Listo') : tx('Pantalla completa')}
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5" id="chord-palette">
          {palette.map((c) => (
            <button key={c} type="button" data-palette-chord={c} onPointerDown={(e) => startDrag(e, c)}
              className="px-2 py-1 rounded-lg bg-amber-100 border border-amber-300 text-amber-900 font-mono text-xs font-extrabold cursor-grab select-none" style={{ touchAction: 'none' }}>{c}</button>
          ))}
          <span className="flex items-center gap-1">
            <input id="chord-palette-new" value={newChord} onChange={(e) => setNewChord(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addToPalette(); } }}
              placeholder={tx('Otro…')} aria-label={tx('Añadir un acorde a la paleta')} maxLength={14}
              className="w-16 px-2 py-1 rounded-lg border border-[#DED5C1] font-mono text-xs" />
            <button type="button" onClick={addToPalette} aria-label={tx('Añadir')} className="w-7 h-7 rounded-lg bg-stone-900 text-white text-xs"><i className="fa-solid fa-plus" aria-hidden="true"></i></button>
          </span>
        </div>
        <p className="text-[10px] text-stone-500 mt-1.5 leading-snug">{tx('Arrastra un acorde encima de la sílaba donde cambia. Toca un acorde para cambiarlo o escribe en el hueco de encima de cada línea. Sácalo fuera para quitarlo.')}</p>
      </div>
      <div ref={scroller} id="chord-drag-scroll" className={`overflow-x-auto overflow-y-auto p-2 ${full ? 'flex-1 pb-[max(1rem,env(safe-area-inset-bottom))]' : 'max-h-[60vh] lg:min-h-[34vh] lg:max-h-[50vh]'}`}>
        {!hasLyrics && <p className="text-[11px] text-stone-500 p-2">{tx('Escribe o pega primero la letra en el modo Texto; aquí colocas los acordes encima.')}</p>}
        {lines.map((l, li) => (!l.text.trim() && !l.chords.length) ? <div key={li} className="h-3" /> : (
          <div key={li} data-li={li} className={`rounded-md ${hoverLi === li ? 'bg-amber-50' : ''}`}>
            <div data-lane="" onClick={(e) => { if (drag || editing) return; setEditing({ li, pos: posAt(e.currentTarget, e.clientX, li), text: '' }); }}
              className={`relative h-6 ${MONO} cursor-text border-b border-dashed border-amber-200`} style={{ minWidth: `${l.text.length + 6}ch` }}>
              {l.chords.map((c, ci) => (editing && editing.li === li && editing.ci === ci) ? null : (
                <button key={`${ci}-${c.pos}`} type="button" data-placed-chord={c.chord} onPointerDown={(e) => startDrag(e, c.chord, { li, ci })} onClick={(e) => e.stopPropagation()}
                  className={`absolute top-0.5 px-0.5 rounded ${normalizeChordInput(c.chord) ? 'text-amber-700' : /^[A-Za-zÁÉÍÓÚÜáéíóúüÑñ ]{4,}\d*:?$/.test(c.chord) ? 'text-stone-500 italic' : 'text-red-600 line-through'} font-extrabold leading-5 hover:bg-amber-100 select-none ${drag?.from?.li === li && drag.from.ci === ci && drag.moved ? 'opacity-30' : ''}`}
                  style={{ left: `${c.pos}ch`, touchAction: 'none' }}>{c.chord}</button>
              ))}
              {editing && editing.li === li && (
                <input ref={editInput} value={editing.text} maxLength={14} aria-label={tx('Acorde')}
                  onChange={(e) => setEditing({ ...editing, text: e.target.value, bad: false })}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); finishEdit(); } else if (e.key === 'Escape') setEditing(null); }}
                  onBlur={() => finishEdit()} onClick={(e) => e.stopPropagation()}
                  className={`absolute top-0 z-10 w-16 h-6 px-1 rounded border ${editing.bad ? 'border-red-500 bg-red-50' : 'border-amber-500 bg-white'} ${MONO} font-extrabold`}
                  style={{ left: `${editing.pos}ch` }} />
              )}
            </div>
            <div className={`${MONO} whitespace-pre text-stone-800 leading-6`}>{l.text || ' '}</div>
          </div>
        ))}
      </div>
      {drag?.moved && (
        <div className="fixed z-[100] pointer-events-none px-2 py-1 rounded-lg bg-amber-500 text-zinc-950 font-mono text-xs font-extrabold shadow-lg"
          style={{ left: drag.x - drag.grab, top: drag.y - 34 }}>{drag.chord}</div>
      )}
    </div>
  );
  return full ? createPortal(ui, document.body) : ui;
}
