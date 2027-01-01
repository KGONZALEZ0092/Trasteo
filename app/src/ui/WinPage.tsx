import type { ReactNode, Ref } from 'react';
import { usePrefs } from '../state/prefs';
import { PageLayer } from './PageLayer';

/** Página de una herramienta (Diccionario, Mapa, Componer, Perfil…): flecha de volver, título y contenido. */
export function WinPage({ id, titleId, title, sub, actions, bodyId, bodyRef, onClose, children }: {
  id?: string; titleId: string; title: ReactNode; sub?: ReactNode; actions?: ReactNode; bodyId?: string; bodyRef?: Ref<HTMLDivElement>; onClose(): void; children: ReactNode;
}) {
  const { tr } = usePrefs();
  const { tx } = tr;
  return (
    <PageLayer open onClose={onClose} labelledBy={titleId} id={id} className="lt-top">
      <header className="lt-head">
        <button type="button" onClick={onClose} className="lt-ib" title={tx('Volver')} aria-label={tx('Volver')}><i className="fa-solid fa-arrow-left rtl:rotate-180" aria-hidden="true"></i></button>
        <div className="lt-g"><h2 id={titleId}>{title}</h2>{sub && <p className="lt-small">{sub}</p>}</div>
        {actions}
      </header>
      <div id={bodyId} ref={bodyRef} className="lt-body lt-win">{children}</div>
    </PageLayer>
  );
}
