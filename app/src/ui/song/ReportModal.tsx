// Ventana «Denunciar canción» (report-modal de la app actual). Funciona sin sesión, como la actual.
import { useEffect, useState } from 'react';
import { getSupabase } from '../../data/supabase';
import { submitSongReport } from '../../data/songs';
import type { Song, SongVersion } from '../../data/types';
import { usePrefs } from '../../state/prefs';
import { Modal } from '../Modal';

export const REPORT_REASONS: [string, string][] = [
  ['copyright', 'Infringe derechos de autor (soy el titular o lo represento)'],
  ['spam', 'Spam, texto vacío o sin sentido'],
  ['fake', 'No es una canción real o está mal identificada'],
  ['wrong', 'Acordes o letra muy incorrectos'],
  ['offensive', 'Contenido ofensivo'],
];

function reporterKey(): string {
  try {
    let k = localStorage.getItem('trasteo_reporter_v1');
    if (!k) { k = crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2); localStorage.setItem('trasteo_reporter_v1', k); }
    return k;
  } catch { return String(Math.random()).slice(2); }
}

export function ReportModal({ target, onClose }: { target: { song: Song; version: SongVersion } | null; onClose(): void }) {
  const { tr, toast } = usePrefs();
  const { tx } = tr;
  const [reason, setReason] = useState('copyright');
  const [details, setDetails] = useState('');
  const [contact, setContact] = useState('');
  const [sending, setSending] = useState(false);
  useEffect(() => { if (target) { setReason('copyright'); setDetails(''); } }, [target]);

  const submit = async () => {
    if (!target || sending) return;
    setSending(true);
    const res = await submitSongReport(getSupabase(), {
      songId: String(target.song.id), versionId: target.version.id || null, reason,
      details: details.trim().slice(0, 500), contact: contact.trim().slice(0, 120),
      reporterId: null, reporterKey: reporterKey(), // sin sesión en la v3 hasta el bloque 6
    });
    setSending(false);
    if (res.ok) { onClose(); toast(tx('Gracias. Revisaremos la canción; con varias denuncias se oculta automáticamente.')); }
    else toast(res.error.offline ? tx('Sin conexión: inténtalo más tarde') : tx('No se pudo enviar la denuncia. Inténtalo más tarde.'));
  };

  return (
    <Modal open={!!target} onClose={onClose} labelledBy="report-modal-title" panelClassName="bg-[#FFFDF9] rounded-2xl w-full max-w-sm p-4 shadow-2xl border border-[#E6DEC8]">
      {target && (<>
        <div className="flex items-center justify-between mb-1">
          <h3 id="report-modal-title" className="text-sm font-extrabold text-stone-900"><i className="fa-regular fa-flag text-rose-600 mr-1.5" aria-hidden="true"></i>{tx('Denunciar canción')}</h3>
          <button type="button" onClick={onClose} className="w-7 h-7 rounded-lg bg-stone-100 text-stone-700 text-xs" aria-label={tx('Cerrar')}><i className="fa-solid fa-xmark" aria-hidden="true"></i></button>
        </div>
        <p className="text-[11px] text-stone-500 mb-2">{`${target.song.title}${target.song.artist ? ' · ' + target.song.artist : ''}`}</p>
        <div role="radiogroup" aria-label={tx('Motivo')}>
          {REPORT_REASONS.map(([k, v]) => (
            <label key={k} className="flex items-start gap-2 text-xs text-stone-700 py-1">
              <input type="radio" name="report-reason" value={k} checked={reason === k} onChange={() => setReason(k)} className="mt-0.5" />
              <span>{tx(v)}</span>
            </label>
          ))}
        </div>
        <textarea rows={3} maxLength={500} value={details} onChange={(e) => setDetails(e.target.value)} placeholder={tx('Detalles (opcional)')} aria-label={tx('Detalles (opcional)')} className="mt-2 w-full bg-white border border-[#DED5C1] rounded-lg px-2.5 py-1.5 text-xs"></textarea>
        <input type="text" maxLength={120} value={contact} onChange={(e) => setContact(e.target.value)} placeholder={tx('Correo de contacto (opcional, para reclamaciones de derechos)')} aria-label={tx('Correo de contacto (opcional, para reclamaciones de derechos)')} className="mt-1.5 w-full bg-white border border-[#DED5C1] rounded-lg px-2.5 py-1.5 text-xs" />
        <button type="button" onClick={submit} disabled={sending} className="mt-3 w-full py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-bold">{tx('Enviar denuncia')}</button>
        <p className="text-[10px] text-stone-500 mt-2 leading-snug">{tx('Con varias denuncias de personas distintas la canción se oculta automáticamente hasta que se revise.')}</p>
      </>)}
    </Modal>
  );
}
