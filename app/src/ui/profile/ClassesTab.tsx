// Pestaña «Clases» del perfil (traslado de renderClassesTab / renderClassDetail / createClass / joinClassByCode /
// createClassTask / toggleClassTaskDone / leaveClass de Trasteo clásico). Mismas tablas, columnas y RPC (classes,
// class_members, class_assignments, class_assignment_done, join_class); los permisos los pone Supabase (RLS).
import { openProModal } from '../settings/MoreOptions';
import { useCallback, useEffect, useState } from 'react';
import { getSupabase } from '../../data/supabase';
import type { Song } from '../../data/types';
import { DIFFICULTY, groupedStyles, type Difficulty } from '../../features/games/mastil';
import { sharedName } from '../../features/games/scores';
import { cleanCode, genCode, songsPayload } from '../../features/library/sharedSetlists';
import { RHYTHM_LIBRARY } from '../../features/learn/rhythmData';
import { FREE_LAUNCH } from '../../features/pro/checkout';

export interface ClassTask { id: string; class_id: string; kind: 'song' | 'rhythm' | 'mastil' | 'free'; payload: Record<string, unknown> | null; note: string | null; due_date: string | null }
interface ClassRow { id: string; code: string; name: string; teacher_id: string; teacher_name: string | null }
const KINDS: Record<string, string> = { song: 'Canción', rhythm: 'Ritmo', mastil: 'Héroe del Mástil', free: 'Tarea libre' };
const SALTO_RHYTHMS = RHYTHM_LIBRARY.filter((r) => r.salto);
const practice = (min: number) => (min < 60 ? `${min} min de uso` : `${Math.floor(min / 60)} h ${min % 60} min de uso`);
const day = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

export function ClassesTab({ me, isPro, songs, tx, toast, onSignIn, onPractice, onOpenProfile }: {
  me: { id: string; name: string } | null; isPro: boolean; songs: Song[]; tx(s: string): string; toast(m: string): void;
  onSignIn(): void; onPractice(t: ClassTask): void; onOpenProfile(id: string, name: string): void;
}) {
  const [classes, setClasses] = useState<ClassRow[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [newName, setNewName] = useState('');
  const myName = me ? sharedName(me.name) : '';

  const loadList = useCallback(async () => {
    if (!me) return;
    const sb = getSupabase();
    try {
      const { data: mem } = await sb.from('class_members').select('class_id').eq('user_id', me.id);
      const ids = (mem || []).map((m) => m.class_id as string);
      const { data: own } = await sb.from('classes').select('id, code, name, teacher_id, teacher_name').eq('teacher_id', me.id);
      let joined: ClassRow[] = [];
      if (ids.length) { const { data } = await sb.from('classes').select('id, code, name, teacher_id, teacher_name').in('id', ids); joined = (data || []) as ClassRow[]; }
      const map = new Map<string, ClassRow>(); [...((own || []) as ClassRow[]), ...joined].forEach((c) => map.set(c.id, c));
      setClasses([...map.values()]);
    } catch { setClasses([]); }
  }, [me]);
  useEffect(() => { if (!openId) void loadList(); }, [openId, loadList]);

  if (!me) return (
    <div id="classes-body">
      <div className="text-[11px] text-stone-500">{tx('Inicia sesión para unirte a una clase o crear la tuya.')}</div>
      <button type="button" onClick={onSignIn} className="mt-2 w-full py-2 rounded-xl bg-amber-600 text-white text-xs font-bold">{tx('Iniciar sesión')}</button>
    </div>
  );

  const create = async () => {
    const name = newName.trim();
    if (!name) { toast(tx('Ponle un nombre a la clase')); return; }
    if (!isPro) { openProModal('Crear clases para tus alumnos es parte de Trasteo PRO.'); return; }
    const sb = getSupabase();
    for (let i = 0; i < 4; i++) {
      const { data, error } = await sb.from('classes').insert({ code: genCode(), name, teacher_id: me.id, teacher_name: myName }).select('id, code').single();
      if (!error && data) {
        try { await navigator.clipboard.writeText(data.code); } catch { /* sin portapapeles */ }
        toast(tx(`Clase creada · código ${data.code} (copiado)`)); setNewName(''); setOpenId(data.id); return;
      }
      if (!/duplicate|unique/i.test(error?.message || '')) { toast(`${tx('No se pudo crear la clase')}: ${error?.message || '?'}`); return; }
    }
  };
  const join = async () => {
    const code = cleanCode(joinCode);
    if (code.length < 6) { toast(tx('Escribe el código de 6 caracteres de tu profesor')); return; }
    const { data, error } = await getSupabase().rpc('join_class', { p_code: code, p_name: myName });
    if (error) { toast(tx('No se pudo unir a la clase')); return; }
    const row = (Array.isArray(data) ? data[0] : data) as { id: string; name: string } | null;
    if (!row) { toast(tx('No existe ninguna clase con ese código')); return; }
    toast(tx(`Te has unido a «${row.name}»`)); setJoinCode(''); setOpenId(row.id);
  };

  if (openId) return <ClassDetail id={openId} me={me} songs={songs} tx={tx} toast={toast} onBack={() => setOpenId(null)} onPractice={onPractice} onOpenProfile={onOpenProfile} />;

  return (
    <div id="classes-body">
      {classes === null ? <div className="text-[11px] text-stone-400">{tx('Cargando clases…')}</div>
        : classes.length ? classes.map((c) => (
          <button key={c.id} type="button" onClick={() => setOpenId(c.id)} className="w-full flex items-center justify-between bg-white border border-[#E6DEC8] rounded-xl px-2.5 py-2 text-xs mb-1 text-left">
            <span className="min-w-0 truncate"><i className={`fa-solid ${c.teacher_id === me.id ? 'fa-chalkboard-user text-amber-600' : 'fa-graduation-cap text-sky-600'} mr-1.5`} aria-hidden="true"></i><span className="font-bold text-stone-800">{c.name}</span>
              <span className="text-stone-500"> · {c.teacher_id === me.id ? tx('eres el profesor') : `${tx('prof.')} ${c.teacher_name || ''}`}</span></span>
            <i className="fa-solid fa-chevron-right text-stone-400 text-[10px]" aria-hidden="true"></i>
          </button>)) : <div className="text-[11px] text-stone-400 mb-1">{tx('Aún no estás en ninguna clase.')}</div>}
      <form className="mt-2 flex gap-1.5" onSubmit={(e) => { e.preventDefault(); void join(); }}>
        <input id="class-join-code" value={joinCode} onChange={(e) => setJoinCode(e.target.value.toUpperCase())} maxLength={8} placeholder={tx('Código de clase')} autoCapitalize="characters" className="flex-1 bg-white border border-[#DED5C1] rounded-lg px-2.5 py-1.5 text-xs font-mono uppercase" />
        <button type="submit" className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold"><i className="fa-solid fa-graduation-cap mr-1" aria-hidden="true"></i>{tx('Unirme')}</button>
      </form>
      <p className="text-[10px] text-stone-500 mt-1">{tx('Para los alumnos es gratis.')}</p>
      <div className="mt-3 pt-3 border-t border-[#E6DEC8]">
        <div className="text-[11px] font-extrabold text-stone-800 mb-1"><i className="fa-solid fa-chalkboard-user text-amber-600 mr-1" aria-hidden="true"></i>{tx('¿Das clases?')}</div>
        <form className="flex gap-1.5" onSubmit={(e) => { e.preventDefault(); void create(); }}>
          <input id="class-new-name" value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={40} placeholder={tx('Nombre de la clase (ej. Guitarra martes)')} className="flex-1 bg-white border border-[#DED5C1] rounded-lg px-2.5 py-1.5 text-xs" />
          <button type="submit" className="px-3 py-1.5 rounded-lg bg-stone-900 text-white text-xs font-bold">{tx('Crear')}</button>
        </form>
        {!FREE_LAUNCH && <p className="text-[10px] text-stone-500 mt-1">{tx('Crear clases es parte de Trasteo PRO.')}</p>}
      </div>
    </div>
  );
}

function ClassDetail({ id, me, songs, tx, toast, onBack, onPractice, onOpenProfile }: {
  id: string; me: { id: string; name: string }; songs: Song[]; tx(s: string): string; toast(m: string): void;
  onBack(): void; onPractice(t: ClassTask): void; onOpenProfile(id: string, name: string): void;
}) {
  type Member = { user_id: string; display_name: string | null };
  type Score = { user_id: string; daily_streak?: number; minutes_used?: number; rc_best_score?: number; gh_best_score?: number; last_active_day?: string | null };
  const [st, setSt] = useState<{ cls: ClassRow; tasks: ClassTask[]; done: { assignment_id: string; user_id: string }[]; members: Member[]; scores: Score[] } | null | 'error'>(null);
  const [rev, setRev] = useState(0);
  useEffect(() => {
    let alive = true;
    void (async () => {
      const sb = getSupabase();
      try {
        const { data: cls, error } = await sb.from('classes').select('id, code, name, teacher_id, teacher_name').eq('id', id).single();
        if (error || !cls) throw error;
        const isTeacher = cls.teacher_id === me.id;
        const { data: tasks } = await sb.from('class_assignments').select('*').eq('class_id', id).order('created_at', { ascending: false });
        const ids = (tasks || []).map((t) => t.id);
        let done: { assignment_id: string; user_id: string }[] = [];
        if (ids.length) {
          const q = sb.from('class_assignment_done').select('assignment_id, user_id, done_at').in('assignment_id', ids);
          const { data } = isTeacher ? await q : await q.eq('user_id', me.id);
          done = (data || []) as typeof done;
        }
        let members: Member[] = [], scores: Score[] = [];
        if (isTeacher) {
          const { data: mm } = await sb.from('class_members').select('user_id, display_name, joined_at').eq('class_id', id);
          members = (mm || []) as Member[];
          const uids = members.map((m) => m.user_id);
          if (uids.length) { const { data } = await sb.from('user_scores').select('user_id, daily_streak, minutes_used, rc_best_score, gh_best_score, last_active_day').in('user_id', uids); scores = (data || []) as Score[]; }
        }
        if (alive) setSt({ cls: cls as ClassRow, tasks: (tasks || []) as ClassTask[], done, members, scores });
      } catch { if (alive) setSt('error'); }
    })();
    return () => { alive = false; };
  }, [id, me.id, rev]);

  // Formulario de nueva tarea (solo el profesor)
  const [kind, setKind] = useState<'song' | 'rhythm' | 'mastil' | 'free'>('song');
  const [freeTitle, setFreeTitle] = useState('');
  const [songId, setSongId] = useState(String(songs.find((s) => !s.isDemo)?.id ?? songs[0]?.id ?? ''));
  const [trn, setTrn] = useState(0);
  const [pattern, setPattern] = useState(SALTO_RHYTHMS[0]?.salto ?? 'rumba');
  const [style, setStyle] = useState('pop');
  const [diff, setDiff] = useState<Difficulty>('normal');
  const [bpm, setBpm] = useState('');
  const [note, setNote] = useState('');
  const [due, setDue] = useState('');

  if (st === null) return <div id="classes-body" className="text-[11px] text-stone-400">{tx('Cargando…')}</div>;
  if (st === 'error') return <div id="classes-body"><button type="button" onClick={onBack} className="text-[11px] text-stone-500 mb-2"><i className="fa-solid fa-arrow-left mr-1" aria-hidden="true"></i>{tx('Mis clases')}</button><div className="text-[11px] text-rose-700">{tx('No se pudo cargar la clase: revisa el script de clases en Supabase.')}</div></div>;
  const { cls, tasks, done, members, scores } = st;
  const isTeacher = cls.teacher_id === me.id;
  const mine = new Set(done.filter((d) => d.user_id === me.id).map((d) => d.assignment_id));

  const label = (a: ClassTask) => {
    const p = a.payload || {};
    if (a.kind === 'free') return String(p.title || tx('Tarea libre'));
    if (a.kind === 'song') return `${String(p.title || tx('Canción'))}${p.transpose ? ` · ${tx('tono')} ${Number(p.transpose) > 0 ? '+' : ''}${p.transpose}` : ''}`;
    const dn = DIFFICULTY[p.difficulty as Difficulty]?.name;
    if (a.kind === 'rhythm') { const r = RHYTHM_LIBRARY.find((x) => x.salto === p.pattern); return `${tx(r?.name || 'Ritmo')}${dn ? ` · ${tx(dn)}` : ''}${p.bpm ? ` · ${p.bpm} BPM` : ''}`; }
    const name = groupedStyles().flatMap(([, l]) => l).find(([k]) => k === p.style)?.[1].name;
    return `${tx(name || 'Estilo')}${dn ? ` · ${tx(dn)}` : ''}${p.bpm ? ` · ${p.bpm} BPM` : ''}`;
  };
  const createTask = async () => {
    let payload: Record<string, unknown>;
    if (kind === 'free') {
      const title = freeTitle.trim();
      if (!title) { toast(tx('Escribe qué tienen que hacer')); return; }
      payload = { title };
    } else if (kind === 'song') {
      const song = songs.find((s) => String(s.id) === songId);
      if (!song) { toast(tx('Elige una canción')); return; }
      payload = { ...songsPayload({ id: 't', name: '', songIds: [song.id], songMeta: {} }, songs)[0], transpose: trn };
    } else {
      const b = Number(bpm);
      payload = { difficulty: diff, bpm: b >= 50 && b <= 180 ? b : null, ...(kind === 'rhythm' ? { pattern } : { style }) };
    }
    const { error } = await getSupabase().from('class_assignments').insert({ class_id: id, kind, payload, note: note.trim() || null, due_date: due || null });
    if (error) { toast(`${tx('No se pudo crear la tarea')}: ${error.message}`); return; }
    toast(tx('Tarea enviada a la clase')); setNote(''); setDue(''); setFreeTitle(''); setRev((r) => r + 1);
  };
  const removeTask = async (tid: string) => {
    if (!window.confirm(tx('¿Borrar esta tarea?'))) return;
    await getSupabase().from('class_assignments').delete().eq('id', tid); setRev((r) => r + 1);
  };
  const toggleDone = async (tid: string, isDone: boolean) => {
    const sb = getSupabase();
    if (isDone) await sb.from('class_assignment_done').delete().eq('assignment_id', tid).eq('user_id', me.id);
    else { await sb.from('class_assignment_done').insert({ assignment_id: tid, user_id: me.id }); toast(tx('¡Tarea hecha! Tu profe lo verá.')); }
    setRev((r) => r + 1);
  };
  const leave = async () => {
    if (!window.confirm(tx('¿Salir de esta clase?'))) return;
    await getSupabase().from('class_members').delete().eq('class_id', id).eq('user_id', me.id); onBack();
  };
  const SEL = 'w-full bg-white border border-[#DED5C1] rounded-lg px-2 py-1';

  return (
    <div id="classes-body">
      <button type="button" onClick={onBack} className="text-[11px] text-stone-500 mb-2"><i className="fa-solid fa-arrow-left mr-1" aria-hidden="true"></i>{tx('Mis clases')}</button>
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="min-w-0"><div className="text-sm font-extrabold text-stone-900 truncate">{cls.name}</div>
          <div className="text-[11px] text-stone-500">{isTeacher ? tx('Eres el profesor') : `${tx('Profesor')}: ${cls.teacher_name || ''}`}</div></div>
        {isTeacher
          ? <button type="button" onClick={() => { try { void navigator.clipboard.writeText(cls.code); } catch { /* */ } toast(tx(`Código copiado: ${cls.code}`)); }} className="shrink-0 px-2 py-1 rounded-lg bg-amber-50 border border-amber-300 font-mono font-extrabold text-amber-900 text-xs">{cls.code} <i className="fa-regular fa-copy" aria-hidden="true"></i></button>
          : <button type="button" onClick={() => void leave()} className="shrink-0 text-[11px] text-rose-600">{tx('Salir')}</button>}
      </div>
      {isTeacher && (
        <details className="mt-2 bg-[#F7F4EE] border border-[#E6DEC8] rounded-xl p-2.5">
          <summary className="text-[11px] font-extrabold text-stone-800 cursor-pointer"><i className="fa-solid fa-plus mr-1 text-amber-600" aria-hidden="true"></i>{tx('Nueva tarea')}</summary>
          <div className="space-y-1.5 mt-2 text-xs">
            <select id="ct-kind" value={kind} onChange={(e) => setKind(e.target.value as typeof kind)} className={SEL}>
              <option value="song">{tx('Practicar una canción')}</option><option value="rhythm">{tx('Ritmo (en el Héroe del Mástil)')}</option><option value="mastil">{tx('Estilo en el Héroe del Mástil')}</option><option value="free">{tx('Tarea libre (escríbela tú)')}</option>
            </select>
            {kind === 'song' && <div className="flex gap-1.5">
              <select id="ct-song" value={songId} onChange={(e) => setSongId(e.target.value)} className="flex-1 min-w-0 bg-white border border-[#DED5C1] rounded-lg px-2 py-1">{songs.slice(0, 400).map((s) => <option key={String(s.id)} value={String(s.id)}>{s.title}{s.artist ? ' · ' + s.artist : ''}</option>)}</select>
              <select value={trn} onChange={(e) => setTrn(Number(e.target.value))} className="w-20 bg-white border border-[#DED5C1] rounded-lg px-1 py-1" aria-label={tx('Tono')}>{Array.from({ length: 23 }, (_, k) => k - 11).map((v) => <option key={v} value={v}>{v > 0 ? '+' + v : v}</option>)}</select>
            </div>}
            {kind === 'rhythm' && <select value={pattern} onChange={(e) => setPattern(e.target.value)} className={SEL}>{SALTO_RHYTHMS.map((r) => <option key={r.id} value={r.salto!}>{tx(r.name)}</option>)}</select>}
            {kind === 'mastil' && <select value={style} onChange={(e) => setStyle(e.target.value)} className={SEL}>{groupedStyles().map(([g, list]) => <optgroup key={g} label={tx(g)}>{list.map(([k, v]) => <option key={k} value={k}>{tx(v.name)}</option>)}</optgroup>)}</select>}
            {kind === 'free' && <input id="ct-free" value={freeTitle} onChange={(e) => setFreeTitle(e.target.value)} maxLength={120} placeholder={tx('Qué tienen que hacer (ej. 10 minutos de escalas con metrónomo)')} className={SEL} />}
            {kind !== 'song' && kind !== 'free' && <div className="flex gap-1.5">
              <select value={diff} onChange={(e) => setDiff(e.target.value as Difficulty)} className="flex-1 bg-white border border-[#DED5C1] rounded-lg px-2 py-1">{(Object.keys(DIFFICULTY) as Difficulty[]).map((k) => <option key={k} value={k}>{tx(DIFFICULTY[k].name)}</option>)}</select>
              <input type="number" min={50} max={180} value={bpm} onChange={(e) => setBpm(e.target.value)} placeholder="BPM" className="w-20 bg-white border border-[#DED5C1] rounded-lg px-2 py-1" />
            </div>}
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={140} placeholder={tx('Indicaciones (ej. cuida el cambio de F a G)')} className={SEL} />
            <label className="flex items-center gap-1.5 text-[11px] text-stone-600">{tx('Para el día')} <input type="date" value={due} onChange={(e) => setDue(e.target.value)} className="flex-1 bg-white border border-[#DED5C1] rounded-lg px-2 py-1" /></label>
            <button type="button" id="ct-send" onClick={() => void createTask()} className="w-full py-1.5 rounded-lg bg-stone-900 text-white font-bold">{tx('Enviar a la clase')}</button>
          </div>
        </details>
      )}
      <div className="text-[11px] font-extrabold uppercase text-stone-500 mt-3 mb-1">{tx('Tareas')}</div>
      {tasks.length ? tasks.map((a) => {
        const n = done.filter((d) => d.assignment_id === a.id).length, isDone = mine.has(a.id);
        return (
          <div key={a.id} className={`bg-white border ${isDone ? 'border-emerald-300' : 'border-[#E6DEC8]'} rounded-xl p-2 text-xs mb-1.5`}>
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase text-stone-500">{tx(KINDS[a.kind] || '')}{a.due_date ? ` · ${tx('para el')} ${day(a.due_date)}` : ''}</div>
                <div className="font-bold text-stone-800 truncate">{label(a)}</div>
                {a.note && <div className="text-[11px] text-stone-600 mt-0.5">{a.note}</div>}
              </div>
              <div className="flex flex-col gap-1 shrink-0">
                {a.kind !== 'free' && <button type="button" onClick={() => onPractice(a)} className="px-2 py-1 rounded-lg bg-amber-600 text-white text-[11px] font-bold"><i className="fa-solid fa-play mr-1" aria-hidden="true"></i>{tx('Practicar')}</button>}
                {isTeacher ? <>
                  <span className="text-[10px] text-stone-500 text-center">{n} {tx(n === 1 ? 'hecha' : 'hechas')}</span>
                  <button type="button" onClick={() => void removeTask(a.id)} className="text-[10px] text-rose-600">{tx('Borrar')}</button>
                </> : <button type="button" onClick={() => void toggleDone(a.id, isDone)} className={`px-2 py-1 rounded-lg ${isDone ? 'bg-emerald-600 text-white' : 'bg-stone-100 text-stone-700'} text-[11px] font-bold`}>{isDone ? <><i className="fa-solid fa-check mr-1" aria-hidden="true"></i>{tx('Hecha')}</> : tx('Marcar hecha')}</button>}
              </div>
            </div>
          </div>);
      }) : <div className="text-[11px] text-stone-400">{tx('Todavía no hay tareas.')}</div>}
      {isTeacher && (
        <div className="mt-3">
          <div className="text-[11px] font-extrabold uppercase text-stone-500 mb-1">{tx('Alumnos')} · {members.length}</div>
          {members.length ? members.map((m) => {
            const sc = scores.find((s) => s.user_id === m.user_id) || ({} as Score);
            const nDone = done.filter((d) => d.user_id === m.user_id).length;
            return (
              <button key={m.user_id} type="button" onClick={() => onOpenProfile(m.user_id, m.display_name || '')} className="w-full text-left bg-white border border-[#E6DEC8] rounded-xl px-2.5 py-1.5 text-xs mb-1">
                <div className="flex items-center justify-between"><span className="font-bold text-stone-800 truncate">{m.display_name || tx('Alumno')}</span><span className="font-mono text-[11px] text-amber-700">{nDone}/{tasks.length} {tx('tareas')}</span></div>
                <div className="text-[10px] text-stone-500">🔥 {sc.daily_streak || 0} {tx('días')} · {tx(practice(sc.minutes_used || 0))}{sc.last_active_day ? ` · ${tx('último día')} ${day(sc.last_active_day)}` : ''} · {tx('Mástil')} {sc.gh_best_score || 0}</div>
              </button>);
          }) : <div className="text-[11px] text-stone-400">{tx('Comparte el código para que se unan tus alumnos.')}</div>}
        </div>
      )}
    </div>
  );
}
