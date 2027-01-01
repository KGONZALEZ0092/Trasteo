// Páginas «Útiles», «Juegos» y «Tú». Cada una muestra solo lo suyo; en escritorio los juegos llevan miniatura.
import { useOptionalAuth } from '../../state/auth';
import { usePrefs } from '../../state/prefs';
import { setKidsOn } from '../../features/kids/kids';
import { WeeklyChallenge } from '../list/DailyPanels';
import { openView, type LegacyView } from './legacy';
import { PageHead, type Hub } from './MainNav';
import { BN_SHEETS, type NavTarget, type SheetItem } from './navItems';

const STRINGS = ['#FF8A3D', '#B79CFF', '#4CC3FF', '#3DDC97', '#FFD23F', '#FF7EB6'];
const NOTES: [number, number, string][] = [[70, 2, '2'], [130, 1, '0'], [175, 3, '2'], [232, 4, '1'], [290, 2, '3']];
const tool = (t: NavTarget) => BN_SHEETS.tools.items.find((x) => x.target === t)!;
const GROUPS: { title?: string; items: NavTarget[] }[] = [
  { items: ['metronomo'] },
  { title: 'Acordes y escalas', items: ['diccionario', 'mapa-acordes', 'escalas'] },
  { title: 'Toca y crea', items: ['tocar', 'componer', 'aprende-riffs'] },
];

function HeroArt() {
  return (
    <svg viewBox="0 0 340 132" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {STRINGS.map((c, i) => <path key={c} d={`M0 ${16 + i * 20}H340`} stroke={c} strokeWidth="2" opacity=".55" />)}
      <path d="M70 4V128" stroke="#fff" strokeWidth="4" />
      {NOTES.map(([x, s, t]) => (
        <g key={x}>
          <path d={`M${x} ${16 + s * 20}h34`} stroke={STRINGS[s]} strokeWidth="7" opacity=".5" strokeLinecap="round" />
          <circle cx={x} cy={16 + s * 20} r="12" fill={STRINGS[s]} />
          <text x={x} y={20.5 + s * 20} textAnchor="middle" fontSize="13" fontWeight="800" fill="#24272C">{t}</text>
        </g>
      ))}
    </svg>
  );
}

const BG = '#1B1D21';
/** Miniatura de cada juego para la página Juegos (solo decoración). */
function GameArt({ target }: { target: NavTarget }) {
  const [e, v, s, g, y, p] = STRINGS as [string, string, string, string, string, string];
  let body: React.ReactNode = null;
  if (target === 'eco') {
    body = <>
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <rect key={i} x={14 + i * 27} y="16" width="22" height="30" rx="6" fill={i % 2 ? '#2E3238' : 'rgba(34,211,238,.14)'} stroke={i < 3 ? g : i === 4 ? '#fff' : '#484E58'} strokeWidth="1.5" />)}
      {[0, 2, 4, 6].map((i) => <circle key={i} cx={25 + i * 27} cy="31" r="4.5" fill={i < 3 ? g : '#22D3EE'} />)}
      <ellipse cx="120" cy="84" rx="46" ry="17" fill="#2E3238" stroke="#22D3EE" strokeWidth="2.5" />
      <ellipse cx="120" cy="84" rx="62" ry="23" fill="none" stroke="#22D3EE" strokeOpacity=".3" strokeWidth="2" />
    </>;
  } else if (target === 'notas') {
    body = <>
      {[0, 1, 2, 3, 4, 5].map((k) => <path key={k} d={`M16 ${18 + k * 15}H228`} stroke={STRINGS[5 - k]} strokeOpacity=".7" strokeWidth={1 + k * 0.3} />)}
      <path d="M16 12V98" stroke="#E4E4E7" strokeWidth="4" />
      {[1, 2, 3, 4, 5, 6].map((f) => <path key={f} d={`M${16 + f * 35} 12V98`} stroke="#4A5058" strokeWidth="1.5" />)}
      {[3, 5].map((f) => <circle key={f} cx={16 + (f - 0.5) * 35} cy="55" r="4" fill="#4A5058" />)}
      <circle cx={16 + 4.5 * 35} cy="78" r="15" fill="#22D3EE" fillOpacity=".25" /><circle cx={16 + 4.5 * 35} cy="78" r="10" fill="#22D3EE" />
      <text x={16 + 4.5 * 35} y="82.5" textAnchor="middle" fontSize="13" fontWeight="800" fill="#052329">?</text>
    </>;
  } else if (target === 'dosmanos') {
    body = <>
      <path d="M120 0V110" stroke="#2E3238" strokeWidth="2" />
      <rect x="0" y="78" width="240" height="18" fill="rgba(34,211,238,.12)" /><path d="M0 78H240M0 96H240" stroke="#22D3EE" strokeWidth="1.5" />
      {[[30, 80, y], [30, 30, y], [150, 56, v], [150, 18, v], [150, 4, v]].map(([x, yy, c], i) => <rect key={i} x={x as number} y={yy as number} width="60" height="13" rx="5" fill={c as string} />)}
      <text x="12" y="106" fontSize="9" fontWeight="700" fill={y}>GRAVE</text><text x="132" y="106" fontSize="9" fontWeight="700" fill={v}>AGUDO</text>
    </>;
  } else if (target === 'aprende-changes') {
    const d = (x: number, dots: [number, number][], c: string, n: string) => <g>
      <text x={x + 25} y="18" textAnchor="middle" fontSize="13" fontWeight="800" fill={c}>{n}</text>
      <path d={`M${x} 26H${x + 50}`} stroke="#E4E4E7" strokeWidth="2.5" />
      {[1, 2, 3].map((i) => <path key={i} d={`M${x} ${26 + i * 18}H${x + 50}`} stroke="#5B616B" />)}
      {[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M${x + i * 10} 26V80`} stroke="#7A808A" />)}
      {dots.map(([st, f], i) => <circle key={i} cx={x + st * 10} cy={26 + (f - 0.5) * 18} r="4.5" fill={c} />)}
    </g>;
    body = <>
      {d(22, [[2, 2], [3, 2], [4, 1]], g, 'Am')}
      <path d="M92 52h46m-10-8 10 8-10 8" stroke="#22D3EE" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      {d(160, [[0, 3], [1, 2], [5, 3]], p, 'G')}
      <text x="115" y="100" textAnchor="middle" fontSize="12" fontWeight="700" fill={y}>0:42</text>
    </>;
  } else if (target === 'aprende-ear') {
    body = <>
      {Array.from({ length: 30 }, (_, i) => { const h = 10 + Math.abs(Math.sin(i * 0.7) * 34) + (i % 5) * 2; return <rect key={i} x={12 + i * 7.4} y={55 - h / 2} width="4" height={h} rx="2" fill={i < 14 ? v : '#484E58'} />; })}
      {['3ª M', '5ª J', '8ª'].map((t, i) => <g key={t}><rect x={28 + i * 66} y="86" width="52" height="18" rx="9" fill="#2E3238" stroke={i === 1 ? g : '#484E58'} /><text x={54 + i * 66} y="98.5" textAnchor="middle" fontSize="10" fontWeight="700" fill={i === 1 ? g : '#D6DAE0'}>{t}</text></g>)}
    </>;
  } else if (target === 'aprende-riffs') {
    body = <>
      {[0, 1, 2, 3, 4, 5].map((k) => <path key={k} d={`M14 ${14 + k * 16}H230`} stroke={STRINGS[5 - k]} strokeOpacity=".55" strokeWidth="1.5" />)}
      <path d="M70 6V100" stroke="#22D3EE" strokeWidth="3" />
      {[[70, 0, '3', true], [112, 0, '1'], [150, 0, '0'], [188, 1, '3'], [222, 1, '1']].map(([x, k, t, hit]) => <g key={x as number}>
        <circle cx={x as number} cy={14 + (k as number) * 16} r={hit ? 11 : 9} fill={hit ? p : BG} stroke={p} strokeWidth="2" />
        <text x={x as number} y={18 + (k as number) * 16} textAnchor="middle" fontSize="11" fontWeight="800" fill={hit ? '#111317' : p}>{t as string}</text>
      </g>)}
    </>;
  }
  void e; void s;
  return <svg className="ga" viewBox="0 0 240 110" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><rect width="240" height="110" fill={BG} />{body}</svg>;
}

export function HubPage({ hub, onSettings, onAccount, onRequests, onCreateSong }: {
  hub: Hub; onSettings(): void; onAccount(): void; onRequests(): void; onCreateSong(): void;
}) {
  const { tr } = usePrefs();
  const { tx } = tr;
  const loggedIn = !!useOptionalAuth()?.user;
  const run = (t: NavTarget) => { if (t === 'settings') onSettings(); else if (t === 'account') onAccount(); else if (t === 'requests') onRequests(); else openView(t as LegacyView); };
  const tile = (it: SheetItem, wide = false, k?: string, art = false) => (
    <button key={it.label} type="button" onClick={() => run(it.target)} className={`lt-tile${wide ? ' wide' : ''}${art ? ' gm' : ''}`}>
      {art && <GameArt target={it.target} />}
      <span className="ic" style={k ? { color: k } : undefined}><i className={`fa-solid ${it.icon}`} aria-hidden="true"></i></span>
      <span className="lt-g"><b>{tx(it.label)}</b><small>{tx(it.sub)}</small></span>
    </button>
  );
  const row = (icon: string, label: string, sub: string, go: () => void) => (
    <button key={label} type="button" onClick={go} className="lt-rw">
      <i className={`ic fa-solid ${icon}`} aria-hidden="true"></i><span className="lt-g"><b>{tx(label)}</b><small>{tx(sub)}</small></span><i className="ch fa-solid fa-chevron-right" aria-hidden="true"></i>
    </button>
  );

  if (hub === 'me') {
    const me = BN_SHEETS.me.items;
    return (
      <div className="lt-hub flex-1">
        <PageHead title="Tú" />
        <main className="lt-body"><div className="lt-bx">
          {me.slice(0, 1).map((i) => row(i.icon, i.label, i.sub, () => run(i.target)))}
          {row('fa-flag-checkered', 'Ranking de la semana', 'Puntos del reto semanal', () => openView('ranking-semana'))}
          {me.slice(1).map((i) => row(i.icon, i.label, i.sub, () => run(i.target)))}
          {row('fa-child-reaching', 'Modo niños', 'Pantalla sencilla, canciones y pegatinas', () => setKidsOn(true))}
        </div></main>
      </div>
    );
  }
  const games = BN_SHEETS.games.items;
  const tuner = tool('afinador');
  return (
    <div className={`lt-hub flex-1 h-${hub}`}>
      <PageHead title={hub === 'tools' ? 'Útiles' : 'Juegos'} tuner={hub !== 'tools'} />
      <main className="lt-body lt-top"><div className="one">
        {hub === 'tools' && <section className="lt-sec lt-tools of-tools">
          <h2 className="lt-desk">{tx('Herramientas')}</h2>
          <button type="button" className="lt-tun" onClick={() => run('afinador')}>
            <span className="lt-g"><b>{tx(tuner.label)}</b><small>{tx(tuner.sub)}</small></span>
            <svg viewBox="0 0 220 64" aria-hidden="true">{Array.from({ length: 21 }, (_, i) => (
              <path key={i} d={`M${10 + i * 10} ${i === 10 ? 6 : i % 5 ? 30 : 20}V54`} stroke="currentColor" strokeWidth={i === 10 ? 4 : 2} opacity={i === 10 ? 1 : 0.45} strokeLinecap="round" />
            ))}</svg>
            <span className="ss" dir="ltr" aria-hidden="true">{['E', 'A', 'D', 'G', 'B', 'E'].map((s, i) => <span key={i}>{s}</span>)}</span>
          </button>
          {GROUPS.map((g, i) => (
            <div key={i}>{g.title && <h3>{tx(g.title)}</h3>}<div className="lt-tg">{g.items.map((t) => tile(tool(t), g.items.length === 1))}</div></div>
          ))}
        </section>}
        {hub === 'games' && <section className="lt-sec of-games">
          <h2 className="lt-desk">{tx('Juegos')}</h2>
          <div className="lt-neo">
            <button type="button" className="lt-hero" onClick={() => run('mastil')}>
              <HeroArt />
              <span className="ht"><span className="lt-g"><b>{tx(games[0]!.label)}</b><small>{tx(games[0]!.sub)}</small></span><span className="play"><i className="fa-solid fa-play" aria-hidden="true"></i>{tx('Jugar')}</span></span>
            </button>
            <div className="lt-tg lt-gg">{games.slice(1).map((g, i) => tile(g, false, STRINGS[(i + 1) % 6], true))}</div>
          </div>
          {loggedIn && <WeeklyChallenge onCreateSong={onCreateSong} />}
        </section>}
      </div></main>
    </div>
  );
}
