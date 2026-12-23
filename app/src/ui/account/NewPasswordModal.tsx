// Contraseña nueva tras abrir el enlace del correo «Cambiar la contraseña» (Supabase PASSWORD_RECOVERY).
import { useState } from 'react';
import { useOptionalAuth } from '../../state/auth';
import { Modal } from '../Modal';

export function NewPasswordModal({ tx }: { tx(s: string): string }) {
  const auth = useOptionalAuth();
  const [pw, setPw] = useState(''); const [pw2, setPw2] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  if (!auth?.recovery) return null;
  const save = async () => {
    if (pw.length < 6) { setErr(tx('La contraseña debe tener al menos 6 caracteres')); return; }
    if (pw !== pw2) { setErr(tx('Las contraseñas no coinciden')); return; }
    setErr(''); setBusy(true); await auth.updatePassword(pw); setBusy(false);
  };
  const IN = 'w-full bg-white border border-[#DED5C1] rounded-xl px-3 py-2 text-xs text-stone-800';
  return (
    <Modal open onClose={auth.clearRecovery} labelledBy="new-pw-title" panelClassName="bg-[#FFFDF9] rounded-2xl w-full max-w-sm p-4 shadow-2xl border border-[#E6DEC8]">
      <form id="new-password-form" className="space-y-2" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <h3 id="new-pw-title" className="text-sm font-extrabold text-stone-900"><i className="fa-solid fa-key text-amber-600 mr-1.5" aria-hidden="true"></i>{tx('Elige tu contraseña nueva')}</h3>
        <input id="new-password" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder={tx('Contraseña nueva')} aria-label={tx('Contraseña nueva')} className={IN} />
        <input id="new-password-2" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} placeholder={tx('Repite la contraseña')} aria-label={tx('Repite la contraseña')} className={IN} />
        {err && <p className="text-[11px] text-rose-700 font-bold">{err}</p>}
        <div className="flex gap-2">
          <button type="button" onClick={auth.clearRecovery} className="flex-1 py-2 rounded-xl bg-stone-100 text-stone-700 text-xs font-bold">{tx('Ahora no')}</button>
          <button type="submit" disabled={busy} className="flex-1 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold disabled:opacity-60">{tx('Guardar contraseña')}</button>
        </div>
      </form>
    </Modal>
  );
}
