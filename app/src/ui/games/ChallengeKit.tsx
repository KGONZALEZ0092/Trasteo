// Piezas comunes del reto entre amigos: aviso al empezar, resultado frente a la marca y botón «Retar a un amigo».
import { useState } from 'react';
import { useOptionalAuth } from '../../state/auth';
import { sharedName } from '../../features/games/scores';
import { saveChallengeName, savedChallengeName, shareChallenge, type Challenge } from '../../features/games/challenge';

export function ChallengeBanner({ c, tx }: { c: Challenge; tx(s: string): string }) {
  return (
    <div id="challenge-banner" className="rounded-xl bg-gradient-to-r from-fuchsia-600/30 to-amber-500/20 border border-fuchsia-500/50 px-3 py-2 text-[12px] text-white flex items-center gap-2">
      <i className="fa-solid fa-trophy text-amber-400" aria-hidden="true"></i>
      <span className="min-w-0"><b>{c.n}</b> {tx('te reta')}: <b className="text-amber-300">{c.s.toLocaleString()} {tx('puntos')}</b>. {tx('¡Supéralo con la misma partida!')}</span>
    </div>
  );
}

export function ChallengeOutcome({ c, score, tx }: { c: Challenge; score: number; tx(s: string): string }) {
  const won = score > c.s, tie = score === c.s;
  return (
    <div id="challenge-outcome" className={`rounded-xl px-3 py-2 text-center text-sm font-extrabold ${won ? 'bg-emerald-600/25 text-emerald-300 border border-emerald-500/50' : tie ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' : 'bg-rose-600/20 text-rose-300 border border-rose-500/40'}`}>
      {won ? `🏆 ${tx('¡Has ganado el reto de')} ${c.n}!` : tie ? `${tx('Empate con')} ${c.n}` : `${tx('Te faltaron')} ${(c.s - score).toLocaleString()} ${tx('puntos para ganar a')} ${c.n}`}
    </div>
  );
}

/** Botón para retar: pide un nombre solo si no hay sesión iniciada. */
export function ChallengeShare({ make, score, gameName, tx, toast, again }: { make(name: string): Challenge; score: number; gameName: string; tx(s: string): string; toast(s: string): void; again?: boolean }) {
  const auth = useOptionalAuth();
  const logged = auth?.user ? sharedName(auth.user.name) : '';
  const [name, setName] = useState(() => logged || savedChallengeName());
  if (score <= 0) return null;
  const go = async () => {
    const n = (logged || name).trim() || tx('Un amigo');
    if (!logged) saveChallengeName(n);
    const c = make(n);
    const text = `${tx('Te reto a superar mis')} ${score.toLocaleString()} ${tx('puntos en')} ${tx(gameName)} ${tx('en Trasteo')} 🎸`;
    const r = await shareChallenge(c, text);
    if (r === 'copied') toast(tx('Enlace del reto copiado: pégalo en WhatsApp o donde quieras'));
    else if (r === 'failed') toast(tx('No se pudo compartir el reto'));
  };
  return (
    <div className="flex gap-1.5 items-center">
      {!logged && <input value={name} onChange={(e) => setName(e.target.value.slice(0, 24))} placeholder={tx('Tu nombre')} aria-label={tx('Tu nombre')} className="w-28 shrink-0 px-2 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-white text-xs" />}
      <button type="button" id="challenge-share" onClick={go} className="flex-1 py-2 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 text-white font-extrabold text-xs">
        <i className="fa-solid fa-share-nodes mr-1.5" aria-hidden="true"></i>{tx(again ? 'Devolver el reto' : 'Retar a un amigo')}
      </button>
    </div>
  );
}
