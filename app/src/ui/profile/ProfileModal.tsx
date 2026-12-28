// Perfil y ranking (traslado de openProfile / loadRanking / shareProfileCard de Trasteo clásico).
// Solo lee de Supabase las mismas tablas y columnas públicas que la clásica (user_scores, community_points,
// weekly_challenge_ranking, songs, song_votes); lo único que se escribe es la fila del propio usuario en
// user_scores (pushUserScores), igual que la clásica al guardar el perfil.
import { countryName, flag, isCountry } from '../../features/profile/countries';
import { CountrySelect } from './CountrySelect';
import { SignInLink } from '../account/SignInLink';
import { useEffect, useMemo, useState } from 'react';
import { getSupabase } from '../../data/supabase';
import { localDayKey } from '../../data/localStore';
import { SONG_POINTS } from '../../features/progress/songInvite';
import { ACHIEVEMENTS, ORIGINAL_MEMBERS, checkAchievements, lessonsProgress, type AchievementData } from '../../features/learn/learn';
import { pushUserScores, sharedName } from '../../features/games/scores';
import { isoWeekKey } from '../../features/progress/weekly';
import { accentHex } from '../../music/diagram';
import { useOptionalAuth } from '../../state/auth';
import { useLibrary } from '../../state/library';
import { usePrefs } from '../../state/prefs';
import { showBadgeUnlock } from '../badgeUnlock';
import { ClassesTab, type ClassTask } from './ClassesTab';

export type ProfileTab = 'profile' | 'ranking' | 'classes';
export type RankingKind = 'community' | 'weekly' | 'rc' | 'gh';
export interface ProfileTarget { userId?: string | null; name?: string; tab?: ProfileTab; kind?: RankingKind }

const INSTRUMENTS: Record<string, string> = { guitar: 'Guitarra', ukulele: 'Ukelele', piano: 'Piano', bass: 'Bajo', drums: 'Batería', voice: 'Voz', other: 'Otro' };
type Scores = Record<string, unknown>;
const num = (v: unknown) => Number(v) || 0;

export function cleanInstagram(v: string): string {
  const m = String(v || '').trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/[/?#].*$/, '');
  return /^[A-Za-z0-9._]{1,30}$/.test(m) ? m : '';
}
function memberSince(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso); if (isNaN(d.getTime())) return '';
  const days = Math.max(0, Math.floor((Date.now() - d.getTime()) / 86400000));
  if (days < 1) return 'Se unió hoy';
  return `${days < 30 ? `${days} días` : days < 365 ? `${Math.floor(days / 30)} meses` : `${(days / 365).toFixed(1).replace('.0', '')} años`} en Trasteo`;
}
const practice = (min: number) => (min < 60 ? `${min} min de uso` : `${Math.floor(min / 60)} h ${min % 60} min de uso`);

interface ProfileData {
  name: string; sc: { rc_best_score: number; rc_best_streak: number; gh_best_score: number; gh_best_combo: number; founder_number: number } | null;
  comm: { songs: number; votes: number; points: number }; streak: { streak: number; best: number; points: number };
  instrument: string; leftHanded: boolean | null; instagram: string; joinedAt: string | null; minutes: number; country: string;
  songs: { id: string; title: string; artist: string; score: number }[];
}

function myData(s: Scores, name: string, prefInst: string, prefLeft: boolean): ProfileData {
  const streak = { streak: num(s.dailyStreak), best: num(s.bestDailyStreak), points: num(s.dailyPoints) };
  return {
    name, sc: { rc_best_score: num(s.rcScore), rc_best_streak: num(s.rcStreak), gh_best_score: num(s.ghScore), gh_best_combo: num(s.ghStreak), founder_number: num(s.founderNumber) },
    comm: { songs: 0, votes: 0, points: streak.points }, streak,
    instrument: (s.instrument as string) || ({ guitar: 'guitar', ukulele: 'ukulele', piano: 'piano', bass: 'bass' } as Record<string, string>)[prefInst] || 'guitar',
    leftHanded: typeof s.leftHanded === 'boolean' ? s.leftHanded : prefLeft, instagram: (s.instagram as string) || '', joinedAt: (s.joinedAt as string) || null, minutes: num(s.minutes), country: isCountry(s.country) ? s.country : '', songs: [],
  };
}

export function ProfileModal({ target, onClose, onOpenSong, onPractice, onSignIn }: { target: ProfileTarget; onClose(): void; onOpenSong(id: string): void; onPractice(t: ClassTask): void; onSignIn(): void }) {
  const { prefs, tr, store, toast } = usePrefs();
  const { tx } = tr;
  const auth = useOptionalAuth();
  const me = auth?.user ?? null;
  const { setlists, songs } = useLibrary();
  const [view, setView] = useState<ProfileTarget>(target);
  useEffect(() => setView(target), [target]);
  const isMe = !view.userId || view.userId === me?.id;
  const uid = isMe ? me?.id ?? null : view.userId!;
  const [tab, setTab] = useState<ProfileTab>(target.tab ?? 'profile');
  useEffect(() => setTab(target.tab ?? 'profile'), [target]);
  const [rev, setRev] = useState(0);
  const myName = me ? sharedName(me.name) : '';
  const base = useMemo(() => isMe ? myData(store.readScores(), myName && myName !== 'Un miembro' ? myName : tx('Tu perfil'), prefs.instrument, !!prefs.leftHanded)
    : { ...myData({}, view.name || tx('Músico'), '', false), sc: null, instrument: '', leftHanded: null }, [isMe, view.name, myName, store, prefs.instrument, prefs.leftHanded, rev, tx]); // eslint-disable-line react-hooks/exhaustive-deps
  const [d, setD] = useState<ProfileData>(base);

  // Datos de la nube (mismas consultas que la clásica).
  useEffect(() => {
    setD(base);
    if (!uid) return;
    let alive = true;
    void (async () => {
      const sb = getSupabase(); let cur = { ...base };
      try {
        if (!isMe) {
          const { data } = await sb.from('user_scores').select('*').eq('user_id', uid).maybeSingle();
          if (data) cur = { ...cur, name: data.display_name || cur.name, sc: data, streak: { streak: num(data.daily_streak), best: num(data.best_daily_streak), points: num(data.daily_points) },
            instrument: data.instrument || '', leftHanded: typeof data.left_handed === 'boolean' ? data.left_handed : null, instagram: data.instagram || '', joinedAt: data.joined_at || null, minutes: num(data.minutes_used), country: isCountry(data.country) ? data.country : '' };
        }
        const { data: cp } = await sb.from('community_points').select('*').eq('user_id', uid).maybeSingle();
        if (cp) cur = { ...cur, comm: { songs: num(cp.songs), votes: num(cp.vote_sum), points: num(cp.points) },
          streak: { streak: num(cp.daily_streak), best: Math.max(num(cp.best_daily_streak), isMe ? cur.streak.best : 0), points: num(cp.daily_points) } };
        if (isMe && cur.sc && num(cp?.founder_number)) cur.sc = { ...cur.sc, founder_number: num(cp.founder_number) };
        const { data: up } = await sb.from('songs').select('id, title, artist').eq('submitted_by_id', uid).limit(50);
        const ids = (up || []).map((s) => String(s.id));
        let votes: { song_id: string; value: number }[] = [];
        if (ids.length) { const { data: vd } = await sb.from('song_votes').select('song_id, value').in('song_id', ids); votes = (vd || []) as typeof votes; }
        cur.songs = (up || []).map((s) => ({ id: String(s.id), title: s.title, artist: s.artist, score: votes.filter((v) => v.song_id === String(s.id)).reduce((a, v) => a + (v.value || 0), 0) })).sort((a, b) => b.score - a.score);
      } catch { /* sin conexión: se queda lo del dispositivo */ }
      if (!alive) return;
      setD(cur);
      if (isMe) {
        const s = store.readScores(); store.writeScores({ ...s, lastComm: { songs: cur.comm.songs, votes: cur.comm.votes } });
        const fresh = checkAchievements(store, setlists.some((x) => !!x.shared));
        if (fresh.length) setTimeout(() => showBadgeUnlock(fresh, tx), 1400);
      }
    })();
    return () => { alive = false; };
  }, [uid, isMe, base]); // eslint-disable-line react-hooks/exhaustive-deps

  const scores = isMe ? store.readScores() : {};
  const ach: AchievementData = {
    bestDaily: d.streak.best, songs: d.comm.songs, votes: d.comm.votes, rc: d.sc?.rc_best_score ?? 0, ghCombo: d.sc?.gh_best_combo ?? 0, minutes: d.minutes,
    inBand: isMe ? setlists.some((s) => !!s.shared) : false, lessons: isMe ? Object.keys(lessonsProgress(scores)).length : 0, founder: num(d.sc?.founder_number),
  };
  const shown = ACHIEVEMENTS.filter((a) => !a.founder || a.test(ach));
  const initials = String(d.name || 'M').trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  const ig = cleanInstagram(d.instagram);
  const fnum = num(d.sc?.founder_number);
  const handTxt = d.leftHanded === null ? '' : d.leftHanded ? 'Zurdo' : 'Diestro';
  const instTxt = INSTRUMENTS[d.instrument] || '';

  // Editar mi perfil
  const [eInst, setEInst] = useState(d.instrument); const [eHand, setEHand] = useState(d.leftHanded ? 'left' : 'right'); const [eIg, setEIg] = useState(d.instagram); const [eCountry, setECountry] = useState(d.country);
  useEffect(() => { setEInst(d.instrument); setEHand(d.leftHanded ? 'left' : 'right'); setEIg(d.instagram); setECountry(d.country); }, [d.instrument, d.leftHanded, d.instagram, d.country]);
  const saveProfile = () => {
    const igc = cleanInstagram(eIg);
    if (eIg.trim() && !igc) { toast(tx('Ese usuario de Instagram no parece válido')); return; }
    const s = store.readScores();
    store.writeScores({ ...s, ...(INSTRUMENTS[eInst] ? { instrument: eInst } : {}), leftHanded: eHand === 'left', instagram: igc, country: isCountry(eCountry) ? eCountry : '' });
    if (me) void pushUserScores(getSupabase(), me.id, me.name, store, prefs);
    toast(tx('Perfil guardado')); setRev((r) => r + 1);
  };

  const shareCard = () => void shareProfileCard({ name: d.name, initials, ig, founder: fnum, instTxt: tx(instTxt), handTxt: tx(handTxt), since: tx(memberSince(d.joinedAt)), practice: d.minutes ? tx(practice(d.minutes)) : '',
    points: d.comm.points, songs: d.comm.songs, streak: d.streak.streak, sc: d.sc }, tx, toast);

  const stat = (label: string, value: string | number, sub: string, icon: string) => (
    <div className="bg-[#F7F4EE] border border-[#E6DEC8] rounded-xl p-2.5">
      <div className="text-[10px] uppercase font-bold text-stone-500"><i className={`fa-solid ${icon} mr-1 text-amber-600`} aria-hidden="true"></i>{tx(label)}</div>
      <div className="text-lg font-extrabold text-stone-900 font-mono leading-tight">{value}</div>
      {sub && <div className="text-[10px] text-stone-500">{sub}</div>}
    </div>
  );
  const TAB = (k: ProfileTab) => `flex-1 py-1 rounded-lg text-[11px] font-bold transition ${tab === k ? 'bg-amber-500 text-zinc-950' : 'text-stone-600'}`;

  return (
    <div id="profile-modal" className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bg-[#FFFDF9] w-full max-w-md lg:max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl p-4 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="profile-name">
        <div className="flex items-center justify-between gap-2 mb-2">
          <h3 className="text-base font-extrabold text-stone-900 truncate"><i className="fa-solid fa-circle-user text-amber-600 mr-1.5" aria-hidden="true"></i><span id="profile-name">{d.name}</span></h3>
          <button type="button" onClick={onClose} className="w-8 h-8 rounded-lg bg-stone-100 text-stone-600" aria-label={tx('Cerrar')}>✕</button>
        </div>
        <div className="flex gap-1 bg-[#F2EEE4] rounded-xl p-1 mb-3">
          <button type="button" id="profile-tab-profile" onClick={() => setTab('profile')} className={TAB('profile')}>{tx('Perfil')}</button>
          <button type="button" id="profile-tab-classes" onClick={() => setTab('classes')} className={TAB('classes')}>{tx('Clases')}</button>
          <button type="button" id="profile-tab-ranking" onClick={() => setTab('ranking')} className={TAB('ranking')}>{tx('Ranking')}</button>
        </div>

        {tab === 'profile' ? (
          <div id="profile-body">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-14 h-14 rounded-full shrink-0 flex items-center justify-center text-lg font-extrabold text-white shadow" style={{ background: 'linear-gradient(135deg, rgb(var(--ac-400)), rgb(var(--ac-700)))' }}>{initials}</div>
              <div className="min-w-0">
                {ig ? <a href={`https://www.instagram.com/${ig}/`} target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-pink-600 hover:underline"><i className="fa-brands fa-instagram mr-1" aria-hidden="true"></i>@{ig}</a>
                  : isMe ? <span className="text-[11px] text-stone-400"><i className="fa-brands fa-instagram mr-1" aria-hidden="true"></i>{tx('Añade tu Instagram abajo')}</span> : null}
                <div className="flex flex-wrap gap-1 mt-1 text-[10px] font-bold">
                  {fnum > 0 && <span className="px-2 py-0.5 rounded-full text-white shadow-sm" style={{ background: 'linear-gradient(90deg, #B45309, #F59E0B, #B45309)' }}><i className={`fa-solid ${fnum <= ORIGINAL_MEMBERS ? 'fa-crown' : fnum <= 100 ? 'fa-gem' : 'fa-seedling'} mr-1`} aria-hidden="true"></i>{tx('Fundador')} #{fnum}</span>}
                  {d.country && <span id="profile-country" className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-700">{flag(d.country)} {countryName(d.country, prefs.uiLanguage)}</span>}
                  {instTxt && <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900"><i className="fa-solid fa-guitar mr-1" aria-hidden="true"></i>{tx(instTxt)}</span>}
                  {handTxt && <span className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-700"><i className="fa-solid fa-hand mr-1" aria-hidden="true"></i>{tx(handTxt)}</span>}
                  {d.joinedAt && <span className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-700"><i className="fa-regular fa-calendar mr-1" aria-hidden="true"></i>{tx(memberSince(d.joinedAt))}</span>}
                  {d.minutes > 0 && <span className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-700"><i className="fa-regular fa-clock mr-1" aria-hidden="true"></i>{tx(practice(d.minutes))}</span>}
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {stat('Puntos totales', d.comm.points, `${d.comm.songs} ${tx('canciones')} · ${d.comm.votes >= 0 ? '+' : ''}${d.comm.votes} ${tx('votos')} · ${d.streak.points} ${tx('por racha')}`, 'fa-star')}
              {stat('Racha diaria', `🔥 ${d.streak.streak}`, `${tx('mejor racha')}: ${d.streak.best} ${tx('días')}`, 'fa-fire')}
              {stat('Canciones subidas', d.comm.songs, tx('con acordes'), 'fa-music')}
              {stat('Héroe del Mástil', d.sc ? d.sc.gh_best_score : '—', d.sc ? `${tx('combo máx.')} ${d.sc.gh_best_combo}x` : '', 'fa-guitar')}
              {stat('Salto Rítmico', d.sc ? d.sc.rc_best_score : '—', d.sc ? `${tx('racha máx.')} ${d.sc.rc_best_streak}x` : '', 'fa-cube')}
            </div>
            {isMe && <ProgressChart history={scores.history} tx={tx} />}
            {isMe && <button type="button" id="profile-week-btn" onClick={() => { onClose(); window.dispatchEvent(new Event('trasteo:open-week')); }} className="mt-2 w-full py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-extrabold flex items-center justify-center gap-1.5"><i className="fa-solid fa-chart-column" aria-hidden="true"></i>{tx('Mi semana · compartir')}</button>}
            <div className="mt-3">
              <div className="text-[11px] font-extrabold uppercase text-stone-500 mb-1">{tx('Logros')} · {shown.filter((a) => a.test(ach)).length}/{shown.length}</div>
              <div className="grid grid-cols-5 gap-1.5">
                {shown.map((a) => { const on = a.test(ach); return (
                  <div key={a.id} title={`${tx(a.name)}: ${tx(a.desc)}`} className="flex flex-col items-center gap-0.5 text-center">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center ${on ? 'text-white shadow' : 'bg-stone-100 text-stone-300'}`} style={on ? { background: 'linear-gradient(135deg, rgb(var(--ac-400)), rgb(var(--ac-700)))' } : undefined}><i className={`fa-solid ${a.icon}`} aria-hidden="true"></i></div>
                    <span className={`text-[8px] font-bold leading-tight ${on ? 'text-stone-800' : 'text-stone-400'}`}>{tx(a.name)}</span>
                  </div>); })}
              </div>
            </div>
            <div className="mt-3">
              <div className="text-[11px] font-extrabold uppercase text-stone-500 mb-1">{tx('Canciones aportadas')}</div>
              {d.songs.length ? d.songs.map((s) => (
                <button key={s.id} type="button" onClick={() => { onClose(); onOpenSong(s.id); }} className="w-full text-left flex items-center justify-between bg-white border border-[#E6DEC8] rounded-xl px-2.5 py-1.5 text-xs mb-1">
                  <span className="truncate"><b>{s.title}</b> <span className="text-stone-500">· {s.artist}</span></span>
                  <span className={`font-mono font-bold ${s.score > 0 ? 'text-emerald-700' : s.score < 0 ? 'text-rose-700' : 'text-stone-400'}`}>{s.score > 0 ? '+' : ''}{s.score}</span>
                </button>)) : <div className="text-[11px] text-stone-400">{tx('Todavía no ha subido canciones.')}</div>}
            </div>
            <p className="text-[10px] text-stone-500 mt-2 leading-snug">{tx('Cada día que entras sumas 5 puntos, más 1 por cada día de racha (hasta +10), con bonus a los 7 y 30 días. Cada voto positivo a tus canciones suma 10 y cada negativo resta 10; votar las tuyas no cuenta.')} {tx(`Cada canción que subes con tu cuenta suma ${SONG_POINTS} puntos.`)}</p>
            {isMe && !me && <p className="text-[11px] text-amber-800 mt-2"><SignInLink label={tx('Inicia sesión')} />{tx(' para que tus récords y puntos aparezcan en el ranking.')}</p>}
            <button type="button" id="profile-share" onClick={shareCard} className="mt-3 w-full py-2 rounded-xl text-white text-xs font-extrabold shadow" style={{ background: 'linear-gradient(90deg, #F58529, #DD2A7B, #8134AF)' }}><i className="fa-brands fa-instagram mr-1.5" aria-hidden="true"></i>{tx('Compartir tarjeta en historias')}</button>
            {isMe && (
              <details className="mt-3 bg-[#F7F4EE] border border-[#E6DEC8] rounded-xl p-2.5">
                <summary className="text-[11px] font-extrabold text-stone-800 cursor-pointer"><i className="fa-solid fa-pen mr-1 text-amber-600" aria-hidden="true"></i>{tx('Editar mi perfil')}</summary>
                <div className="grid grid-cols-2 gap-2 mt-2 text-xs">
                  <label className="space-y-0.5"><span className="text-[10px] font-bold text-stone-500">{tx('Instrumento')}</span>
                    <select id="profile-edit-instrument" value={eInst} onChange={(e) => setEInst(e.target.value)} className="w-full bg-white border border-[#DED5C1] rounded-lg px-2 py-1">{Object.entries(INSTRUMENTS).map(([k, v]) => <option key={k} value={k}>{tx(v)}</option>)}</select>
                  </label>
                  <label className="space-y-0.5"><span className="text-[10px] font-bold text-stone-500">{tx('Mano')}</span>
                    <select id="profile-edit-hand" value={eHand} onChange={(e) => setEHand(e.target.value)} className="w-full bg-white border border-[#DED5C1] rounded-lg px-2 py-1"><option value="right">{tx('Diestro')}</option><option value="left">{tx('Zurdo')}</option></select>
                  </label>
                  <label className="col-span-2 space-y-0.5"><span className="text-[10px] font-bold text-stone-500">{tx('País (para el ranking por países)')}</span>
                    <CountrySelect id="profile-edit-country" value={eCountry} onChange={setECountry} lang={prefs.uiLanguage} tx={tx} className="w-full bg-white border border-[#DED5C1] rounded-lg px-2 py-1" />
                  </label>
                  <label className="col-span-2 space-y-0.5"><span className="text-[10px] font-bold text-stone-500">{tx('Usuario de Instagram (opcional)')}</span>
                    <input id="profile-edit-instagram" type="text" maxLength={60} value={eIg} onChange={(e) => setEIg(e.target.value)} placeholder={tx('@tu_usuario')} autoCapitalize="off" className="w-full bg-white border border-[#DED5C1] rounded-lg px-2 py-1" />
                  </label>
                </div>
                <button type="button" id="profile-save" onClick={saveProfile} className="mt-2 w-full py-1.5 rounded-lg bg-stone-900 text-white text-xs font-bold">{tx('Guardar')}</button>
                <p className="text-[10px] text-stone-500 mt-1 leading-snug">{tx('Tu Instagram solo se muestra como enlace en tu perfil público. No se usa para iniciar sesión.')}</p>
              </details>
            )}
          </div>
        ) : tab === 'classes' ? (
          <ClassesTab me={me ? { id: me.id, name: me.name } : null} isPro={!!auth?.isPro} songs={songs} tx={tx} toast={toast}
            onSignIn={() => { onClose(); onSignIn(); }} onPractice={(t) => { onClose(); onPractice(t); }} onOpenProfile={(id, name) => { setView({ userId: id, name }); setTab('profile'); }} />
        ) : (
          <Ranking initial={target.kind ?? 'community'} myId={me?.id ?? null} tx={tx} lang={prefs.uiLanguage} myCountry={(() => { const c = store.readScores().country; return isCountry(c) ? c : ''; })()} onPick={(id, name) => { setView({ userId: id, name }); setTab('profile'); }} />
        )}
      </div>
    </div>
  );
}

function Ranking({ initial, myId, tx, onPick, lang, myCountry }: { initial: RankingKind; myId: string | null; tx: (s: string) => string; onPick(id: string, name: string): void; lang: string; myCountry: string }) {
  const [kind, setKind] = useState<RankingKind>(initial);
  const [country, setCountry] = useState('');
  const [rows, setRows] = useState<{ id: string; name: string; val: number; sub: string }[] | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    let alive = true; setRows(null); setErr(false);
    void (async () => {
      try {
        const sb = getSupabase(); let out: { id: string; name: string; val: number; sub: string }[] = [];
        const lim = country ? 200 : 25;
        if (kind === 'weekly') {
          const { data, error } = await sb.from('weekly_challenge_ranking').select('user_id, display_name, founder_number, tasks, points').eq('week', isoWeekKey()).order('points', { ascending: false }).order('last_done', { ascending: true }).limit(lim);
          if (error) throw error;
          out = (data || []).map((r) => ({ id: r.user_id, name: (r.founder_number ? '🌱 ' : '') + (r.display_name || tx('Músico')), val: r.points, sub: `${r.tasks}/3 ${tx('pruebas')}${r.tasks >= 3 ? ' 🏆' : ''}` }));
        } else if (kind === 'community') {
          const { data, error } = await sb.from('community_points').select('user_id, display_name, points, songs, daily_streak, founder_number').order('points', { ascending: false }).limit(lim);
          if (error) throw error;
          out = (data || []).map((r) => ({ id: r.user_id, name: (r.founder_number ? '🌱 ' : '') + (r.display_name || tx('Músico')), val: r.points, sub: `${r.songs} ${tx('canc.')} · 🔥${r.daily_streak || 0}` }));
        } else {
          const col = kind === 'gh' ? 'gh_best_score' : 'rc_best_score', col2 = kind === 'gh' ? 'gh_best_combo' : 'rc_best_streak';
          let qy = sb.from('user_scores').select(`user_id, display_name, ${col}, ${col2}`).gt(col, 0);
          if (country) qy = qy.eq('country', country);
          const { data, error } = await qy.order(col, { ascending: false }).limit(25);
          if (error) throw error;
          out = ((data || []) as unknown as Record<string, unknown>[]).map((r) => ({ id: String(r.user_id), name: String(r.display_name || tx('Músico')), val: num(r[col]), sub: `${tx('racha')} ${num(r[col2])}x` }));
        }
        // País de cada uno (bandera junto al nombre) y filtro por país.
        let cmap: Record<string, string> = {};
        if (out.length) {
          const { data: cs, error: ce } = await sb.from('user_scores').select('user_id, country').in('user_id', out.map((r) => r.id));
          if (ce && country) throw ce;
          cmap = Object.fromEntries(((cs || []) as { user_id: string; country: string | null }[]).filter((r) => isCountry(r.country)).map((r) => [r.user_id, r.country as string]));
        }
        if (country) out = out.filter((r) => cmap[r.id] === country);
        out = out.slice(0, 25).map((r) => (cmap[r.id] ? { ...r, name: `${flag(cmap[r.id]!)} ${r.name}` } : r));
        if (alive) setRows(out);
      } catch { if (alive) setErr(true); }
    })();
    return () => { alive = false; };
  }, [kind, tx, country]);
  return (
    <div id="ranking-body">
      <select id="ranking-kind" value={kind} onChange={(e) => setKind(e.target.value as RankingKind)} className="w-full bg-white border border-[#DED5C1] rounded-lg px-2 py-1.5 text-xs font-bold mb-2">
        <option value="community">{tx('Puntos totales')}</option>
        <option value="weekly">{tx('Reto de la semana')}</option>
        <option value="gh">{tx('Héroe del Mástil')}</option>
        <option value="rc">{tx('Salto Rítmico')}</option>
      </select>
      <CountrySelect id="ranking-country" value={country} onChange={setCountry} lang={lang} tx={tx} emptyLabel="🌍 Todo el mundo" className="w-full bg-white border border-[#DED5C1] rounded-lg px-2 py-1.5 text-xs font-bold mb-2" />
      {myCountry && country !== myCountry && <button type="button" id="ranking-my-country" onClick={() => setCountry(myCountry)} className="mb-2 text-[11px] font-bold text-amber-700 underline">{tx('Ver solo')} {flag(myCountry)} {countryName(myCountry, lang)}</button>}
      <div id="ranking-list">
        {err ? <div className="text-[11px] text-rose-700">{tx('No se pudo cargar el ranking.')}</div>
          : rows === null ? <div className="text-[11px] text-stone-400">{tx('Cargando…')}</div>
          : !rows.length ? <div className="text-[11px] text-stone-400">{tx('Aún no hay nadie en este ranking. ¡Sé el primero!')}</div>
          : rows.map((r, i) => (
            <button key={r.id + i} type="button" onClick={() => onPick(r.id, r.name)} className={`w-full flex items-center gap-2 bg-white border ${r.id === myId ? 'border-amber-400' : 'border-[#E6DEC8]'} rounded-xl px-2.5 py-1.5 text-xs mb-1 text-left`}>
              <span className={`font-mono font-extrabold w-6 ${i < 3 ? 'text-amber-600' : 'text-stone-400'}`}>{i + 1}</span>
              <span className="flex-1 font-bold text-stone-800 truncate">{r.name}</span>
              <span className="text-[10px] text-stone-500">{r.sub}</span>
              <span className="font-mono font-extrabold text-stone-900 w-16 text-right">{r.val}</span>
            </button>))}
      </div>
    </div>
  );
}

function ProgressChart({ history, tx }: { history: unknown; tx: (s: string) => string }) {
  const hist = (history && typeof history === 'object' ? history : {}) as Record<string, { min?: number; rcAcc?: number; ghAcc?: number; ear?: number; earOk?: number }>;
  const days: string[] = [];
  for (let i = 13; i >= 0; i--) { const dt = new Date(); dt.setDate(dt.getDate() - i); days.push(localDayKey(dt)); }
  const rows = days.map((k) => hist[k] || {});
  const mins = rows.map((r) => num(r.min));
  const maxMin = Math.max(10, ...mins);
  const W = 320, H = 120, pl = 22, pb = 18, pt = 8, bw = (W - pl - 6) / 14;
  const y = (v: number) => pt + (H - pt - pb) * (1 - v);
  const acc = rows.map((r) => Math.max(num(r.rcAcc), num(r.ghAcc), r.ear ? Math.round(num(r.earOk) / num(r.ear) * 100) : 0));
  const pts = acc.map((a, i) => (a ? [pl + i * bw + bw / 2, y(a / 100)] as const : null)).filter(Boolean) as (readonly [number, number])[];
  const ac = accentHex(400);
  return (
    <div className="mt-3 bg-white border border-[#E6DEC8] rounded-xl p-2.5">
      <div className="flex items-center justify-between mb-1"><span className="text-[11px] font-extrabold uppercase text-stone-500">{tx('Tu progreso · 14 días')}</span><span className="text-[10px] text-stone-500">{mins.reduce((a, b) => a + b, 0)} min · {mins.filter(Boolean).length} {tx('días')}</span></div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={tx('Minutos de práctica y precisión de los últimos 14 días')}>
        {[0, 0.5, 1].map((g) => <g key={g}><line x1={pl} x2={W - 4} y1={y(g)} y2={y(g)} stroke="#E7E5E4" strokeWidth="1" /><text x={pl - 3} y={y(g) + 3} textAnchor="end" fontSize="8" fill="#A8A29E">{Math.round(maxMin * g)}</text></g>)}
        {mins.map((m, i) => { const x = pl + i * bw + 2, h = (H - pt - pb) * (m / maxMin); return <g key={i}><rect x={x} y={y(0) - h} width={bw - 4} height={h} rx="2" fill={ac}><title>{days[i]}: {m} min</title></rect>{(i % 2 === 1 || i === 13) && <text x={x + (bw - 4) / 2} y={H - 5} textAnchor="middle" fontSize="7.5" fill="#A8A29E">{days[i]!.slice(8)}</text>}</g>; })}
        {pts.length > 1 && <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke="#0284C7" strokeWidth="2" strokeLinejoin="round" />}
        {pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="2.5" fill="#0284C7" />)}
      </svg>
      <div className="flex gap-3 text-[10px] text-stone-500 mt-1">
        <span><span className="inline-block w-2.5 h-2.5 rounded-sm align-middle mr-1" style={{ background: ac }}></span>{tx('Minutos de práctica')}</span>
        <span><span className="inline-block w-2.5 h-2.5 rounded-full align-middle mr-1 bg-sky-600"></span>{tx('Precisión en juegos y oído')}</span>
      </div>
    </div>
  );
}

interface CardData { name: string; initials: string; ig: string; founder: number; instTxt: string; handTxt: string; since: string; practice: string; points: number; songs: number; streak: number; sc: ProfileData['sc'] }
async function shareProfileCard(d: CardData, tx: (s: string) => string, toast: (m: string) => void): Promise<void> {
  const W = 1080, H = 1920, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d'); if (!ctx) return;
  const a3 = accentHex(300), a5 = accentHex(500), a7 = accentHex(700);
  const rr = (x: number, y: number, w: number, h: number, r: number) => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); };
  const bg = ctx.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#09090B'); bg.addColorStop(1, '#18181B'); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, 520, 40, W / 2, 520, 620); glow.addColorStop(0, a5 + '59'); glow.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.fillStyle = a3; ctx.font = '800 64px Syne, Inter, sans-serif'; ctx.fillText('TRASTEO', W / 2, 170);
  const av = ctx.createLinearGradient(W / 2 - 150, 330, W / 2 + 150, 630); av.addColorStop(0, a3); av.addColorStop(1, a7);
  ctx.fillStyle = av; ctx.shadowColor = a5; ctx.shadowBlur = 60; ctx.beginPath(); ctx.arc(W / 2, 480, 150, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
  ctx.fillStyle = '#FFFFFF'; ctx.font = '800 120px Inter, sans-serif'; ctx.fillText(d.initials || 'M', W / 2, 522);
  ctx.font = '800 84px Inter, sans-serif'; ctx.fillText(String(d.name || 'Músico').slice(0, 22), W / 2, 760);
  if (d.ig) { ctx.fillStyle = '#F472B6'; ctx.font = '700 46px Inter, sans-serif'; ctx.fillText('@' + d.ig, W / 2, 835); }
  if (d.founder) {
    const label = `${tx(d.founder <= ORIGINAL_MEMBERS ? 'MIEMBRO ORIGINAL' : d.founder <= 100 ? 'FUNDADOR DE ORO' : 'FUNDADOR')} #${d.founder}`;
    ctx.font = '800 34px Inter, sans-serif'; const tw = ctx.measureText(label).width + 60;
    const fg = ctx.createLinearGradient(W / 2 - tw / 2, 0, W / 2 + tw / 2, 0); fg.addColorStop(0, '#B45309'); fg.addColorStop(0.5, '#F59E0B'); fg.addColorStop(1, '#B45309');
    ctx.fillStyle = fg; rr(W / 2 - tw / 2, 1030 - 46, tw, 64, 32); ctx.fill(); ctx.fillStyle = '#FFFFFF'; ctx.fillText(label, W / 2, 1030);
  }
  ctx.fillStyle = '#A1A1AA'; ctx.font = '600 38px Inter, sans-serif'; ctx.fillText([d.instTxt, d.handTxt].filter(Boolean).join(' · '), W / 2, 905);
  if (d.since || d.practice) ctx.fillText([d.since, d.practice].filter(Boolean).join(' · '), W / 2, 955);
  const tiles: [string, string, string][] = [
    [tx('PUNTOS'), String(d.points || 0), `${d.songs || 0} ${tx('canciones')} · ${tx('racha')} ${d.streak || 0} ${tx('días')}`],
    [tx('HÉROE DEL MÁSTIL'), String(d.sc?.gh_best_score ?? 0), `${tx('combo')} ${d.sc?.gh_best_combo ?? 0}x`],
    [tx('SALTO RÍTMICO'), String(d.sc?.rc_best_score ?? 0), `${tx('racha')} ${d.sc?.rc_best_streak ?? 0}x`],
  ];
  tiles.forEach((tl, i) => {
    const y = (d.founder ? 1090 : 1060) + i * 230;
    ctx.fillStyle = 'rgba(39,39,42,0.9)'; rr(120, y, W - 240, 190, 36); ctx.fill(); ctx.strokeStyle = accentHex(400) + '80'; ctx.lineWidth = 3; ctx.stroke();
    ctx.textAlign = 'left'; ctx.fillStyle = '#A1A1AA'; ctx.font = '700 34px Inter, sans-serif'; ctx.fillText(tl[0], 170, y + 70);
    ctx.fillStyle = '#E4E4E7'; ctx.font = '500 32px Inter, sans-serif'; ctx.fillText(tl[2], 170, y + 135);
    ctx.textAlign = 'right'; ctx.fillStyle = a3; ctx.font = '800 96px "JetBrains Mono", monospace'; ctx.fillText(tl[1], W - 170, y + 128); ctx.textAlign = 'center';
  });
  ctx.fillStyle = '#71717A'; ctx.font = '600 34px Inter, sans-serif'; ctx.fillText(tx('Toca, aprende y comparte tus canciones'), W / 2, 1810);
  const blob = await new Promise<Blob | null>((res) => cv.toBlob(res, 'image/png'));
  if (!blob) { toast(tx('No se pudo crear la imagen')); return; }
  const file = new File([blob], 'trasteo-perfil.png', { type: 'image/png' });
  try { if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: tx('Mi perfil en Trasteo') }); return; } } catch (e) { if ((e as Error)?.name === 'AbortError') return; }
  const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'trasteo-perfil.png';
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  toast(tx('Imagen descargada: súbela a tus historias de Instagram'));
}
