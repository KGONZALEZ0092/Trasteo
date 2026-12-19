// Ventana «Compartir» (share-modal de la app actual): enlace directo, código compacto y «Enviar por app».
import { usePrefs } from '../../state/prefs';
import type { SharePayload } from '../../features/song/share';
import { Modal } from '../Modal';

export function ShareModal({ payload, onClose }: { payload: SharePayload | null; onClose(): void }) {
  const { tr, toast } = usePrefs();
  const { tx } = tr;
  const copy = async (value: string) => {
    try { await navigator.clipboard.writeText(value); } catch { /* como la app actual: se avisa igualmente */ }
    toast(tx('Copiado al portapapeles'));
  };
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  return (
    <Modal open={!!payload} onClose={onClose} labelledBy="share-modal-title" panelClassName="bg-[#FFFDF9] border border-[#E6DEC8] rounded-2xl w-full max-w-sm p-4 space-y-3 shadow-xl">
      {payload && (<>
        <div className="flex items-center justify-between">
          <div>
            <h3 id="share-modal-title" className="text-sm font-extrabold text-stone-900">{tx(payload.kind === 'setlist' ? 'Compartir setlist' : 'Compartir canción')}</h3>
            <p className="text-[11px] text-stone-500 truncate max-w-[16rem]">{payload.subtitle || payload.title}</p>
          </div>
          <button type="button" onClick={onClose} className="w-7 h-7 rounded-lg bg-stone-100 text-stone-700 text-xs" title={tx('Cerrar')} aria-label={tx('Cerrar')}><i className="fa-solid fa-xmark" aria-hidden="true"></i></button>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="share-link-input" className="block text-[10px] font-extrabold uppercase tracking-wider text-stone-500">{tx('Enlace directo')}</label>
          <div className="flex items-center gap-1.5">
            <input type="text" id="share-link-input" readOnly value={payload.url} onFocus={(e) => e.currentTarget.select()} className="flex-1 bg-white border border-[#DED5C1] rounded-xl px-2.5 py-1.5 text-[11px] font-mono text-stone-700" />
            <button type="button" onClick={() => copy(payload.url)} className="px-2.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold shrink-0">{tx('Copiar')}</button>
          </div>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="share-code-input" className="block text-[10px] font-extrabold uppercase tracking-wider text-stone-500">{tx('Código compacto (WhatsApp / Telegram)')}</label>
          <div className="flex items-center gap-1.5">
            <input type="text" id="share-code-input" readOnly value={payload.code} onFocus={(e) => e.currentTarget.select()} className="flex-1 bg-white border border-[#DED5C1] rounded-xl px-2.5 py-1.5 text-[11px] font-mono text-stone-700" />
            <button type="button" onClick={() => copy(payload.code)} className="px-2.5 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-[11px] font-bold shrink-0">{tx('Copiar')}</button>
          </div>
        </div>
        {canShare && (
          <button type="button" onClick={() => { navigator.share({ title: payload.title, text: payload.text }).catch(() => {}); }} className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition">
            <i className="fa-solid fa-arrow-up-from-bracket" aria-hidden="true"></i><span>{tx('Enviar por app')}</span>
          </button>
        )}
      </>)}
    </Modal>
  );
}
