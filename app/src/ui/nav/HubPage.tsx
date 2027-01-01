// Páginas «Útiles», «Juegos» y «Tú». En escritorio, herramientas y juegos se ven a la vez.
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

export function HubPage({ hub, onSettings, onAccount, onRequests, onCreateSong }: {
  hub: Hub; onSettings(): void; onAccount(): void; onRequests(): void; onCreateSong(): void;
}) {
  const { tr } = usePrefs();
  const { tx } = tr;
  const loggedIn = !!useOptionalAuth()?.user;
  const run = (t: NavTarget) => { if (t === 'settings') onSettings(); else if (t === 'account') onAccount(); else if (t === 'requests') onRequests(); else openView(t as LegacyView); };
  const tile = (it: SheetItem, wide = false, k?: string) => (
    <button key={it.label} type="button" onClick={() => run(it.target)} className={`lt-tile${wide ? ' wide' : ''}`}>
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
      <main className="lt-body lt-top"><div className="two">
        <section className="lt-sec lt-tools of-tools">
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
        </section>
        <section className="lt-sec of-games">
          <h2 className="lt-desk">{tx('Juegos')}</h2>
          <div className="lt-neo">
            <button type="button" className="lt-hero" onClick={() => run('mastil')}>
              <HeroArt />
              <span className="ht"><span className="lt-g"><b>{tx(games[0]!.label)}</b><small>{tx(games[0]!.sub)}</small></span><span className="play"><i className="fa-solid fa-play" aria-hidden="true"></i>{tx('Jugar')}</span></span>
            </button>
            <div className="lt-tg">{games.slice(1).map((g, i) => tile(g, false, STRINGS[(i + 1) % 6]))}</div>
          </div>
          {loggedIn && <WeeklyChallenge onCreateSong={onCreateSong} />}
        </section>
      </div></main>
    </div>
  );
}
