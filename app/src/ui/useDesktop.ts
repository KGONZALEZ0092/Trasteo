import { useEffect, useState } from 'react';

const QUERY = '(min-width: 1024px)';
const match = () => typeof window.matchMedia === 'function' && window.matchMedia(QUERY).matches;

/** Verdadero en pantallas de 1024 px o más (donde hay menú lateral). Cambia al girar o redimensionar. */
export function useDesktop(): boolean {
  const [on, setOn] = useState(match);
  useEffect(() => {
    const h = () => setOn(match());
    window.addEventListener('resize', h);
    return () => window.removeEventListener('resize', h);
  }, []);
  return on;
}
