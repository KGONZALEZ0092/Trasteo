// «Mapa de acordes»: eliges un acorde y la app te enseña a cuáles puedes ir y que suene bien.
// Dos vistas: «Pasos» (opciones seguras, con tensión y con color, más caminos conocidos) y «Árbol» (ramas con su
// puente de séptima). Lo que vas eligiendo forma «Tu camino», que se escucha con guitarra y se puede llevar a Componer.
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { ALL_KEYS, branches, chordRef, nameOf, sameChord, keyFromChord, keyName, pathsFrom, stepOptions, type Branch, type MapKey, type StepKind, type StepOption } from '../../features/compose/chordMap';
import { readDraft, saveDraft } from '../../features/compose/composer';
import { chordNotes } from '../../audio/chordSound';
import { playGuitarNotes, stopGuitar, type GuitarNote } from '../../audio/guitar';
import { formatChordDisplay } from '../../music/notes';
import { getChordVoicings } from '../../music/voicings';
import { usePrefs } from '../../state/prefs';
import { MicLevelMeter } from '../common/MicLevelMeter';
import { DEFAULT_OPTIONS, spectrumToChroma } from '../../audio/ChordDetector';
import { MIC_MIN_RMS, micSource } from '../../audio/micInput';
import { ensureAudio } from '../../audio/synth';
import { chordDecision } from '../../features/games/mastilMic';
import { SHARP_NOTES } from '../../music/notes';
import { ChordDiagram } from '../chords/ChordDiagram';

const MIC_CANDIDATES = SHARP_NOTES.flatMap((r) => [r, r + 'm', r + '7']).map((label) => ({ label, isChord: true }));

let preset: string | null = null;
/** Abre el mapa empezando en este acorde (desde el diccionario). */
export function presetChordMap(chord: string | null): void { preset = chord; }

const KIND_COL: Record<StepKind, string> = { seguro: '#10b981', tension: '#f59e0b', color: '#8b5cf6' };
const KIND_LABEL: Record<StepKind, string> = { seguro: 'Seguro', tension: 'Con tensión', color: 'Con color' };
const MAJ = '#fbbf24', MIN = '#34d399', BR = '#c084fc';
const treeCol = (c: string) => (/^[A-G][#b]?m(?!aj)/.test(c) ? MIN : /7$/.test(c) ? BR : MAJ);

/** Toca una secuencia de acordes con la guitarra (cada uno ~1 s). */
/** Mientras suena la propia app, el micro no escucha (para no «oírse» a sí misma). */
let ignoreMicUntil = 0;
function playSeq(chords: string[], gap = 1.05): void {
  ignoreMicUntil = performance.now() + chords.length * gap * 1000 + 900;
  const all: GuitarNote[] = [];
  chords.forEach((ch, i) => {
    const shape = getChordVoicings(ch)[0]?.shape ?? null;
    chordNotes(ch, shape).forEach((n) => all.push({ ...n, delay: n.delay + i * gap, duration: Math.min(1.5, gap + 0.25) }));
  });
  void playGuitarNotes(all);
}

type Sel = { kind: 'step'; opt: StepOption } | { kind: 'tree'; b: Branch; b2?: Branch } | null;

export function ChordMapModal({ open, onClose, onCompose }: { open: boolean; onClose(): void; onCompose(): void }) {
  const { prefs, tr, toast } = usePrefs();
  const { tx } = tr;
  const fmt = (c: string) => formatChordDisplay(c, prefs.notation);
  const [view, setView] = useState<'steps' | 'tree'>('steps');
  const [key, setKey] = useState<MapKey>({ pc: 0, minor: false });
  const [path, setPath] = useState<string[]>(['C']);
  const [sel, setSel] = useState<Sel>(null);
  // «Escuchar mi guitarra»: cada acorde que reconoce con claridad se añade al camino y el mapa propone desde él.
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState<{ chord: string; kind: StepKind | null } | null>(null);
  const mic = useRef<{ stream: MediaStream; raf: number } | null>(null);
  const pathRef = useRef(path); pathRef.current = path;
  const keyRef = useRef(key); keyRef.current = key;
  const stopMic = () => {
    const m = mic.current; if (!m) return;
    cancelAnimationFrame(m.raf); m.stream.getTracks().forEach((t) => t.stop()); mic.current = null; setListening(false); setHeard(null);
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
      setListening(true); setHeard(null);
      const loop = (ts: number) => {
        if (!mic.current) return;
        mic.current.raf = requestAnimationFrame(loop);
        if (ts - last < 70) return; last = ts;
        if (performance.now() < ignoreMicUntil) { n = 0; return; }
        an.getFloatTimeDomainData(time);
        let rms = 0; for (let i = 0; i < time.length; i++) rms += time[i]! * time[i]!;
        if (Math.sqrt(rms / time.length) < MIC_MIN_RMS) { n = 0; return; }
        an.getFloatFrequencyData(freq);
        const dec = chordDecision(spectrumToChroma(freq, ctx.sampleRate, an.fftSize, chroma, DEFAULT_OPTIONS), MIC_CANDIDATES);
        if (!dec) return;
        if (dec.label === cand) n++; else { cand = dec.label; n = 1; }
        if (n !== 3) return;
        const r = chordRef(dec.label); if (!r) return;
        const ch = nameOf(r.pc, r.q);
        const p = pathRef.current, at = p[p.length - 1]!;
        if (sameChord(ch, at) && (r.q === '7') === at.endsWith('7')) return;
        // ¿Era una de las opciones que proponía el mapa?
        const o = stepOptions(at, keyRef.current).find((x) => sameChord(x.chord, ch));
        setHeard({ chord: ch, kind: o?.kind ?? null });
        setPath([...p, ch].slice(-24)); setSel(null);
      };
      mic.current = { stream, raf: requestAnimationFrame(loop) };
    } catch { toast(tx('No pude acceder al micrófono')); }
  };
  useEffect(() => {
    if (!open) { stopGuitar(); stopMic(); return; }
    const start = preset || 'C'; preset = null;
    setKey(keyFromChord(start)); setPath([start]); setSel(null);
  }, [open]);
  const cur = path[path.length - 1]!;
  const opts = useMemo(() => stepOptions(cur, key), [cur, key]);
  const paths = useMemo(() => pathsFrom(cur, key), [cur, key]);
  const br = useMemo(() => branches(cur), [cur]);
  if (!open) return null;

  const go = (chords: string[]) => { setPath((p) => [...p, ...chords].slice(-24)); setSel(null); };
  const changeKey = (v: string) => { const k = ALL_KEYS[Number(v)]!; setKey(k); setPath([keyName(k)]); setSel(null); };
  const tag = (k: StepKind) => <span className="inline-block text-[10px] font-extrabold px-2 py-0.5 rounded-full align-middle ml-1" style={{ background: KIND_COL[k] + '22', color: KIND_COL[k] }}>{tx(KIND_LABEL[k])}</span>;
  const why = (o: StepOption) => tx(o.why).replace(/\{a\}/g, fmt(cur)).replace(/\{b\}/g, fmt(o.chord)).replace(/\{t\}/g, fmt(keyName(key))).replace(/\{c\}/g, fmt(o.target ?? ''));
  const optLabel = (o: StepOption) => (o.label === 'tensión hacia' ? `${tx('tensión hacia')} ${fmt(o.target ?? '')}` : tx(o.label));
  const treeSeq = (s: Extract<Sel, { kind: 'tree' }>) => [s.b.bridge, s.b.to, ...(s.b2 ? [s.b2.bridge, s.b2.to] : [])];
  const selSeq = !sel ? [] : sel.kind === 'step' ? [sel.opt.chord] : treeSeq(sel);
  const dest = selSeq[selSeq.length - 1];

  // ---------- Vista Pasos ----------
  const stepsSvg = () => {
    const W = 400, H = 390, cx = W / 2, cy = H / 2, R = 112, nr = 28, cr = 42;
    const n = opts.length;
    const pos = opts.map((o, i) => { const a = (-90 + (360 / n) * i) * Math.PI / 180; return { o, x: cx + R * Math.cos(a), y: cy + R * Math.sin(a), a }; });
    const selected = sel?.kind === 'step' ? sel.opt.chord : null;
    const sp = pos.find((p) => p.o.chord === selected);
    const ghosts = !sp ? [] : (() => {
      // Primero, el acorde al que resuelve (si la opción es una séptima); después, las opciones seguras.
      const list = stepOptions(sp.o.chord, key).filter((g) => g.kind !== 'color' && g.chord !== cur);
      const t = sp.o.target ? [{ chord: sp.o.target, kind: 'seguro' as StepKind, label: '', why: '' }] : [];
      return [...t, ...list.filter((g) => !t.some((x) => x.chord === g.chord))].slice(0, 3);
    })();
    return (
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-h-[52vh]" role="img" aria-label={tx('Mapa de acordes')}>
        <circle cx={cx} cy={cy} r={R + 36} fill="none" stroke="#E6DEC8" strokeDasharray="3 6" />
        {sp && ghosts.map((g, k) => {
          const ang = sp.a + (k - 1) * 0.78, gx = sp.x + 66 * Math.cos(ang), gy = sp.y + 66 * Math.sin(ang);
          return (<g key={'g' + k} opacity={0.75} className="cursor-pointer" onClick={() => { go([sp.o.chord]); setSel({ kind: 'step', opt: { ...g } }); }}>
            <line x1={sp.x} y1={sp.y} x2={gx} y2={gy} stroke={KIND_COL[g.kind]} strokeWidth={1.5} strokeDasharray="4 4" />
            <circle cx={gx} cy={gy} r={17} fill="#FFFDF9" stroke={KIND_COL[g.kind]} strokeWidth={1.5} strokeDasharray="3 3" />
            <text x={gx} y={gy + 4} textAnchor="middle" fontSize={10.5} fontWeight={800} fill="#78716c">{fmt(g.chord)}</text></g>);
        })}
        {pos.map(({ o, x, y }) => { const dx = x - cx, dy = y - cy, L = Math.hypot(dx, dy); const on = o.chord === selected;
          return <line key={'l' + o.chord} x1={cx + dx / L * (cr + 4)} y1={cy + dy / L * (cr + 4)} x2={x - dx / L * (nr + 4)} y2={y - dy / L * (nr + 4)} stroke={KIND_COL[o.kind]} strokeWidth={on ? 4 : 2} opacity={on ? 1 : 0.7} />; })}
        {pos.map(({ o, x, y }) => { const on = o.chord === selected, c = KIND_COL[o.kind];
          return (<g key={o.chord} data-chord={o.chord} className="cursor-pointer map-node" onClick={() => { setSel({ kind: 'step', opt: o }); playSeq([cur, o.chord]); }}>
            {on && <circle cx={x} cy={y} r={nr + 10} fill={c} opacity={0.18} />}
            <circle cx={x} cy={y} r={nr} fill={on ? c : '#FFFDF9'} stroke={c} strokeWidth={3} />
            <text x={x} y={y + 5} textAnchor="middle" fontSize={fmt(o.chord).length > 4 ? 11 : 15} fontWeight={900} fill={on ? '#fff' : '#1c1917'}>{fmt(o.chord)}</text>
            <text x={x} y={y >= cy - 5 ? y + nr + 13 : y - nr - 6} textAnchor="middle" fontSize={10} fontWeight={700} fill={c}>{optLabel(o)}</text></g>); })}
        <circle cx={cx} cy={cy} r={cr} fill="#1c1917" stroke="#fbbf24" strokeWidth={4} />
        <text x={cx} y={cy + 2} textAnchor="middle" fontSize={fmt(cur).length > 4 ? 16 : 24} fontWeight={900} fill="#fcd34d">{fmt(cur)}</text>
        <text x={cx} y={cy + 18} textAnchor="middle" fontSize={8.5} fontWeight={700} fill="#d6d3d1">{tx('ESTÁS AQUÍ')}</text>
      </svg>
    );
  };

  // ---------- Vista Árbol ----------
  const pill = (x: number, y: number, t: string, w: number, h: number, opts2: { on?: boolean; filled?: boolean; dim?: boolean; fs?: number }) => {
    const c = treeCol(t);
    return (<g opacity={opts2.dim ? 0.3 : 1}>
      {opts2.on && <rect x={x - w / 2 - 5} y={y - h / 2 - 5} width={w + 10} height={h + 10} rx={h / 2 + 5} fill={c} opacity={0.25} />}
      <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={h / 2} fill={opts2.filled ? c : '#141210'} stroke={c} strokeWidth={2} />
      <text x={x} y={y + (opts2.fs ?? 13) * 0.36} textAnchor="middle" fontSize={opts2.fs ?? 13} fontWeight={900} fill={opts2.filled ? '#141210' : c}>{fmt(t)}</text></g>);
  };
  const bridgeTag = (x: number, y: number, t: string, dim: boolean, big: boolean) => {
    const w = 10 + fmt(t).length * (big ? 7.6 : 6.4), h = big ? 18 : 15;
    return (<g opacity={dim ? 0.28 : 1}><rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={5} fill="#1f1530" stroke={BR} strokeWidth={1.2} />
      <text x={x} y={y + (big ? 4 : 3.5)} textAnchor="middle" fontSize={big ? 11 : 9.5} fontWeight={800} fill={BR}>{fmt(t)}</text></g>);
  };
  const treeSvg = () => {
    const W = 380, H = 380, cx = W / 2, cy = H / 2, R1 = 86, R2 = 158, spread = 17;
    const selB = sel?.kind === 'tree' ? sel.b.to : null, selB2 = sel?.kind === 'tree' ? sel.b2?.to : null;
    const L: ReactElement[] = [], B: ReactElement[] = [], N: ReactElement[] = [];
    br.forEach((b, i) => {
      const a = (-90 + 60 * i) * Math.PI / 180, x = cx + R1 * Math.cos(a), y = cy + R1 * Math.sin(a), on = b.to === selB;
      L.push(<line key={'l' + i} x1={cx} y1={cy} x2={x} y2={y} stroke={treeCol(b.to)} strokeWidth={on ? 4 : 2.2} strokeLinecap="round" />);
      B.push(<g key={'b' + i}>{bridgeTag((cx + x) / 2, (cy + y) / 2, b.bridge, false, on)}</g>);
      branches(b.to).slice(0, 3).forEach((b2, k) => {
        const a2 = a + (k - 1) * spread * Math.PI / 180, x2 = cx + R2 * Math.cos(a2), y2 = cy + R2 * Math.sin(a2), hl = on && b2.to === selB2;
        L.push(<line key={`l${i}-${k}`} x1={x} y1={y} x2={x2} y2={y2} stroke={treeCol(b2.to)} strokeWidth={hl ? 3.2 : 1.5} opacity={on ? 1 : 0.22} strokeDasharray={on ? undefined : '3 4'} />);
        B.push(<g key={`b${i}-${k}`}>{bridgeTag((x + x2) / 2, (y + y2) / 2, b2.bridge, !on, hl)}</g>);
        N.push(<g key={`n${i}-${k}`} data-chord={b2.to} className={on ? 'cursor-pointer map-node2' : ''} onClick={() => { if (!on) return; setSel({ kind: 'tree', b, b2 }); playSeq([b.to, b2.bridge, b2.to]); }}>
          {pill(x2, y2, b2.to, hl ? 42 : 36, hl ? 26 : 22, { on: hl, dim: !on, fs: hl ? 13 : 11 })}</g>);
      });
      N.push(<g key={'n' + i} data-chord={b.to} className="cursor-pointer map-node" onClick={() => { setSel({ kind: 'tree', b }); playSeq([cur, b.bridge, b.to]); }}>{pill(x, y, b.to, 44, 27, { on, filled: on, fs: 14 })}</g>);
    });
    return (
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-h-[56vh]" role="img" aria-label={tx('Árbol de acordes')}>
        <circle cx={cx} cy={cy} r={R1} fill="none" stroke="#3a332b" strokeDasharray="2 6" />
        <circle cx={cx} cy={cy} r={R2} fill="none" stroke="#2a2520" strokeDasharray="2 6" />
        {L}{B}{N}
        {pill(cx, cy, cur, 60, 38, { on: true, fs: fmt(cur).length > 4 ? 15 : 20 })}
      </svg>
    );
  };

  const chipCls = () => `px-2.5 py-1 rounded-full text-xs font-black border-[1.5px] ${view === 'tree' ? 'bg-[#141210]' : 'bg-white'}`;
  const trail = (
    <div className="flex items-center gap-1.5 flex-wrap px-2 pt-1">
      <div className={`w-full text-[10px] font-extrabold uppercase tracking-wider ${view === 'tree' ? 'text-stone-400' : 'text-stone-500'}`}>{tx('Tu camino')}</div>
      <div id="map-trail" className="flex items-center gap-1 flex-wrap min-w-0 flex-1">
        {path.map((c, i) => (<span key={i} className="flex items-center gap-1">{i > 0 && <span className="text-stone-400 font-black">›</span>}
          <span className={chipCls()} style={{ borderColor: view === 'tree' ? treeCol(c) : (i === path.length - 1 ? '#1c1917' : '#DED5C1'), color: view === 'tree' ? treeCol(c) : '#1c1917' }}>{fmt(c)}</span></span>))}
        {dest && <span className="flex items-center gap-1"><span className="text-stone-400 font-black">›</span><span className="px-2.5 py-1 rounded-full text-xs font-black border-2 border-dashed border-amber-500 text-amber-600">{fmt(dest)} ?</span></span>}
      </div>
      <div className="flex gap-1 ml-auto">
        <button type="button" id="map-mic" onClick={() => (listening ? stopMic() : void startMic())} className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold ${listening ? 'bg-rose-600 text-white' : 'bg-stone-900 text-white'}`} title={tx('Escuchar mi guitarra')}><i className={`fa-solid ${listening ? 'fa-stop' : 'fa-microphone'} mr-1`} aria-hidden="true"></i>{tx(listening ? 'Parar' : 'Mi guitarra')}</button>
        {path.length > 1 && <button type="button" id="map-undo" onClick={() => { setPath((p) => p.slice(0, -1)); setSel(null); }} className="px-2 py-1.5 rounded-lg bg-stone-200 text-stone-800 text-[11px] font-bold" title={tx('Deshacer')} aria-label={tx('Deshacer')}><i className="fa-solid fa-rotate-left" aria-hidden="true"></i></button>}
        <button type="button" id="map-play" onClick={() => playSeq(path)} className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold"><i className="fa-solid fa-play mr-1" aria-hidden="true"></i>{tx('Tocar')}</button>
      </div>
    </div>
  );

  const legend = view === 'steps'
    ? <div className="flex gap-1.5 justify-center flex-wrap py-1">{(['seguro', 'tension', 'color'] as StepKind[]).map((k) => <span key={k} className="text-[10.5px] font-extrabold px-2 py-1 rounded-full bg-white border border-[#E6DEC8] flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full" style={{ background: KIND_COL[k] }}></span>{tx(KIND_LABEL[k])}</span>)}</div>
    : <div className="flex gap-1.5 justify-center flex-wrap py-1">{[[MAJ, 'Mayor'], [MIN, 'Menor'], [BR, 'Puente (séptima)']].map(([c, l]) => <span key={l} className="text-[10.5px] font-extrabold px-2 py-1 rounded-full bg-[#141210] border border-[#2e2a25] text-stone-300 flex items-center gap-1"><span className="w-3.5 h-2 rounded border-2" style={{ borderColor: c }}></span>{tx(l!)}</span>)}</div>;

  const diag = (c: string, label: string) => (
    <div className="w-[70px] shrink-0 text-center"><div className="[&_svg]:w-full [&_svg]:h-auto"><ChordDiagram chord={c} inst="guitar" compact leftHanded={prefs.leftHanded} accentKey={prefs.accentTheme} /></div>
      <div className="text-xs font-black" style={{ color: label }}>{fmt(c)}</div></div>
  );
  const card = !sel ? (
    <div className="bg-[#FFFDF9] border border-[#E6DEC8] rounded-2xl p-3 text-xs text-stone-600">{view === 'steps' ? tx('Toca un acorde del mapa para escucharlo y ver por qué suena bien.') : tx('Toca una rama: suena el puente y el acorde al que lleva. Luego puedes seguir por sus ramas.')}</div>
  ) : sel.kind === 'step' ? (
    <div id="map-card" className="bg-[#FFFDF9] border border-[#E6DEC8] rounded-2xl p-3 flex gap-3">
      {diag(sel.opt.chord, KIND_COL[sel.opt.kind])}
      <div className="min-w-0">
        <div className="text-base font-black text-stone-900">{fmt(sel.opt.chord)} {tag(sel.opt.kind)}</div>
        <p className="text-xs text-stone-700 mt-1 leading-snug">{why(sel.opt)}</p>
        <div className="flex gap-1.5 mt-2 flex-wrap">
          <button type="button" id="map-listen" onClick={() => playSeq([cur, sel.opt.chord])} className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold"><i className="fa-solid fa-play mr-1" aria-hidden="true"></i>{tx('Escuchar')}</button>
          <button type="button" id="map-add" onClick={() => go([sel.opt.chord])} className="px-2.5 py-1.5 rounded-lg bg-amber-600 text-white text-[11px] font-bold">{tx('Ir a')} {fmt(sel.opt.chord)}</button>
        </div>
      </div>
    </div>
  ) : (
    <div id="map-card" className="bg-[#FFFDF9] border border-[#E6DEC8] rounded-2xl p-3">
      <div className="flex items-start gap-1.5 overflow-x-auto no-scrollbar">
        {diag(sel.b2 ? sel.b.to : cur, treeCol(sel.b2 ? sel.b.to : cur))}
        {(sel.b2 ? [sel.b2.bridge, sel.b2.to] : [sel.b.bridge, sel.b.to]).map((c) => <span key={c} className="flex items-start gap-1.5"><span className="text-violet-500 font-black mt-6">→</span>{diag(c, c.endsWith('7') ? '#7c3aed' : treeCol(c) === MIN ? '#059669' : '#b45309')}</span>)}
      </div>
      <p className="text-xs text-stone-700 mt-1.5 leading-snug">
        {tx('{p} es la séptima de {d}: tiene una nota que tira hacia {d}, así que llegar allí suena a resolución.').replace(/\{p\}/g, fmt(sel.b2 ? sel.b2.bridge : sel.b.bridge)).replace(/\{d\}/g, fmt(sel.b2 ? sel.b2.to : sel.b.to))}
      </p>
      <div className="flex gap-1.5 mt-2 flex-wrap">
        <button type="button" id="map-listen" onClick={() => playSeq(sel.b2 ? [sel.b.to, sel.b2.bridge, sel.b2.to] : [cur, sel.b.bridge, sel.b.to])} className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold"><i className="fa-solid fa-play mr-1" aria-hidden="true"></i>{tx('Escuchar')}</button>
        <button type="button" id="map-add" onClick={() => go(treeSeq(sel))} className="px-2.5 py-1.5 rounded-lg bg-amber-600 text-white text-[11px] font-bold">{tx('Ir a')} {fmt(dest!)}</button>
      </div>
    </div>
  );

  const extras = (
    <>
      {view === 'steps' ? (
        <div>
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-stone-500 mb-1.5">{tx('Caminos que suenan bien desde aquí')}</div>
          {paths.map((p) => (
            <div key={p.name} className="map-path flex items-center gap-2 bg-white border border-[#E6DEC8] rounded-xl px-2.5 py-1.5 mb-1.5">
              <button type="button" onClick={() => playSeq(p.chords)} className="w-7 h-7 shrink-0 rounded-lg bg-emerald-50 text-emerald-700 text-[11px]" aria-label={tx('Escuchar')}><i className="fa-solid fa-play" aria-hidden="true"></i></button>
              <div className="min-w-0 flex-1"><div className="text-[13px] font-black text-stone-900 truncate">{p.chords.map(fmt).join(' → ')}</div><div className="text-[10.5px] text-stone-500 truncate">{tx(p.name)}{p.style ? ' · ' + tx(p.style) : ''}</div></div>
              <button type="button" onClick={() => go(p.chords.slice(1))} className="shrink-0 px-2 py-1 rounded-lg border border-[#DED5C1] bg-white text-[11px] font-bold text-stone-700">{tx('Usar')}</button>
            </div>))}
        </div>
      ) : (
        <div className="text-[11px] text-stone-600 bg-[#F2EEE4] rounded-xl px-3 py-2 leading-snug">💡 <b>{tx('La regla del árbol:')}</b> {tx('para ir a cualquier acorde, pasa antes por su séptima (la que está una quinta por encima). Así cualquier rama que sigas suena bien.')}</div>
      )}
      {path.length > 1 && (
        <div className="flex gap-1.5 flex-wrap">
          <button type="button" id="map-compose" onClick={() => { const d = readDraft(); saveDraft({ ...d, custom: path.slice(0, 16), key: keyName(key).replace(/m$/, '') }); toast(tx('Progresión guardada como «Mi idea»')); onCompose(); }} className="px-2.5 py-1.5 rounded-lg border border-[#DED5C1] bg-white text-[11px] font-bold text-stone-800"><i className="fa-solid fa-pen-nib mr-1 text-violet-500" aria-hidden="true"></i>{tx('Abrir en Componer')}</button>
          <button type="button" id="map-reset" onClick={() => { setPath([cur]); setSel(null); }} className="px-2.5 py-1.5 rounded-lg border border-[#DED5C1] bg-white text-[11px] font-bold text-stone-800">{tx('Empezar desde aquí')}</button>
        </div>
      )}
    </>
  );

  return (
    <div id="chord-map" className="fixed inset-0 z-50 bg-[#F7F2E7] flex flex-col" role="dialog" aria-modal="true" aria-labelledby="chord-map-title">
      <div className="flex items-center gap-2 px-3 py-2.5 bg-[#FFFDF9] border-b border-[#E6DEC8]">
        <button type="button" onClick={onClose} className="w-9 h-9 rounded-xl bg-stone-100 text-stone-700 shrink-0" aria-label={tx('Volver')}><i className="fa-solid fa-arrow-left" aria-hidden="true"></i></button>
        <div className="min-w-0 flex-1"><h3 id="chord-map-title" className="text-sm font-extrabold text-stone-900 truncate">{tx('Mapa de acordes')}</h3>
          <div className="text-[10.5px] text-stone-500 truncate">{view === 'steps' ? tx('Elige el siguiente acorde y escucha cómo suena') : tx('Sigue las ramas: cada puente lleva al siguiente acorde')}</div></div>
        <select id="map-key" value={ALL_KEYS.findIndex((k) => k.pc === key.pc && k.minor === key.minor)} onChange={(e) => changeKey(e.target.value)} className="bg-white border border-[#DED5C1] rounded-lg px-1.5 py-1 text-[11px] font-bold max-w-[92px]" aria-label={tx('Tonalidad')}>
          {ALL_KEYS.map((k, i) => <option key={i} value={i}>{fmt(keyName(k))}</option>)}
        </select>
      </div>
      <div className="flex gap-1 bg-[#F2EEE4] rounded-xl p-1 mx-3 mt-2 self-start">
        {(['steps', 'tree'] as const).map((v) => <button key={v} type="button" id={`map-view-${v}`} onClick={() => { setView(v); setSel(null); }} className={`px-3 py-1 rounded-lg text-[11px] font-bold ${view === v ? 'bg-stone-900 text-amber-300' : 'text-stone-600'}`}>{tx(v === 'steps' ? 'Pasos' : 'Árbol')}</button>)}
      </div>
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-5xl mx-auto lg:grid lg:grid-cols-[1.4fr_1fr] lg:gap-4 p-3 space-y-3 lg:space-y-0">
          <div className={`rounded-2xl p-1.5 ${view === 'tree' ? 'map-stage-dark' : 'bg-[#FFFDF9] border border-[#E6DEC8]'}`} style={view === 'tree' ? { background: 'radial-gradient(circle at 50% 45%, #221d17, #0c0b0a 72%)' } : undefined}>
            {trail}
            {listening && (
              <div id="map-listening" className="px-2 pt-1.5">
                <MicLevelMeter tx={tx} />
                <div className={`text-[11px] mt-1 font-bold ${view === 'tree' ? 'text-stone-300' : 'text-stone-600'}`}>
                  {heard
                    ? <>{tx('Has tocado')} <span className="font-black">{fmt(heard.chord)}</span>{heard.kind ? <> · <span style={{ color: KIND_COL[heard.kind] }}>{tx(KIND_LABEL[heard.kind])}</span></> : <> · {tx('fuera de las propuestas')}</>}. {tx('Mira las nuevas opciones y toca la siguiente.')}</>
                    : <>{tx('Toca un acorde de los que propone el mapa (o el que quieras): lo añadiré a tu camino.')}</>}
                </div>
              </div>
            )}
            {view === 'steps' ? stepsSvg() : treeSvg()}
            {legend}
          </div>
          <div className="space-y-3">{card}{extras}</div>
        </div>
      </div>
    </div>
  );
}
