// Los juegos se juegan en vertical. Donde el navegador lo permite (Android instalada o a pantalla completa) se bloquea
// el giro; en iPhone la web no puede bloquearlo, así que en horizontal se tapa el juego con un aviso para girar el móvil.
import { useEffect } from 'react';

export function RotateHint({ tx }: { tx(s: string): string }) {
  useEffect(() => {
    const o = (screen as Screen & { orientation?: ScreenOrientation & { lock?(o: string): Promise<void> } }).orientation;
    o?.lock?.('portrait').catch(() => { /* no se permite: queda el aviso */ });
    return () => { try { o?.unlock?.(); } catch { /* nada */ } };
  }, []);
  return (
    <div className="game-rotate-hint" role="alert">
      <i className="fa-solid fa-mobile-screen-button" aria-hidden="true"></i>
      <b>{tx('Gira el móvil')}</b>
      <span>{tx('Los juegos se juegan en vertical')}</span>
    </div>
  );
}
