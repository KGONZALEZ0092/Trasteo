// Comentarios al final de la canción: todos pueden leerlos; para escribir hace falta iniciar sesión.
import { useEffect, useState } from 'react';
import { addComment, commentsMissing, deleteComment, listComments, setCommentHidden, type SongComment } from '../../data/comments';
import { checkIsAdmin } from '../../data/admin';
import { useOptionalAuth } from '../../state/auth';
import { usePrefs } from '../../state/prefs';

const MAX = 1000;
const when = (iso: string) => {
  const d = new Date(iso); if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
};

export function SongComments({ songId, onOpenAccount }: { songId: string; onOpenAccount?(): void }) {
  const { tr, toast } = usePrefs(); const tx = tr.tx;
  const auth = useOptionalAuth(); const user = auth?.user ?? null;
  const [list, setList] = useState<SongComment[] | null>(null);
  const [missing, setMissing] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false); // los comentarios van plegados: se abren al tocar el título
  const [admin, setAdmin] = useState(false);

  useEffect(() => {
    let off = false;
    void listComments(songId).then((r) => { if (off) return; if ('error' in r) { setMissing(commentsMissing(r.error)); setList([]); } else setList(r); });
    return () => { off = true; };
  }, [songId]);
  useEffect(() => { let off = false; if (user) void checkIsAdmin().then((a) => { if (!off) setAdmin(a); }); else setAdmin(false); return () => { off = true; }; }, [user]);

  if (missing || list === null) return null; // sin la tabla en la base de datos, la sección no aparece

  const send = async () => {
    const body = text.trim(); if (!user || !body || busy) return;
    setBusy(true); const r = await addComment(songId, user.id, user.name, body.slice(0, MAX)); setBusy(false);
    if ('error' in r) { toast(`${tx('No se pudo publicar el comentario')}: ${r.error}`); return; }
    setList((l) => [r, ...(l ?? [])]); setText(''); toast(tx('Comentario publicado'));
  };
  const remove = async (c: SongComment) => {
    if (!window.confirm(tx('¿Borrar este comentario?'))) return;
    const e = await deleteComment(c.id); if (e) { toast(`${tx('No se pudo completar')}: ${e}`); return; }
    setList((l) => (l ?? []).filter((x) => x.id !== c.id));
  };
  const toggleHidden = async (c: SongComment) => {
    const e = await setCommentHidden(c.id, !c.hidden); if (e) { toast(`${tx('No se pudo completar')}: ${e}`); return; }
    setList((l) => (l ?? []).map((x) => (x.id === c.id ? { ...x, hidden: !c.hidden } : x)));
  };

  return (
    <section id="song-comments" className="mt-6 pt-3 border-t border-[#EFE9DC]">
      <h3 className="text-sm font-extrabold text-stone-900 mb-2"><button type="button" id="song-comments-toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="w-full flex items-center text-left min-h-[44px]">
        <i className="fa-regular fa-comments mr-1.5 text-amber-700" aria-hidden="true"></i>{tx('Comentarios')}<span className="text-stone-400 font-bold ml-1">({list.filter((c) => !c.hidden).length})</span>
        <i className={`fa-solid fa-chevron-down ml-auto text-stone-400 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true"></i></button></h3>
      {open && <>
      {user ? (
        <div className="mb-3">
          <textarea id="song-comment-text" value={text} maxLength={MAX} rows={2} onChange={(e) => setText(e.target.value)}
            placeholder={tx('Escribe un comentario: un consejo, un rasgueo que te funcione, una corrección…')}
            className="w-full px-3 py-2 rounded-xl border border-[#DED5C1] bg-white text-sm text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-500 resize-y" />
          <div className="flex items-center justify-between mt-1">
            <span className="text-[10px] text-stone-400">{text.length}/{MAX}</span>
            <button type="button" id="song-comment-send" disabled={!text.trim() || busy} onClick={() => void send()} className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-bold disabled:opacity-40">{tx('Publicar')}</button>
          </div>
        </div>
      ) : (
        <button type="button" id="song-comment-login" onClick={() => onOpenAccount?.()} className="w-full mb-3 py-2 rounded-xl border border-dashed border-[#DED5C1] text-xs font-bold text-stone-600 hover:bg-amber-50">
          <i className="fa-solid fa-right-to-bracket mr-1.5" aria-hidden="true"></i>{tx('Inicia sesión para comentar')}
        </button>
      )}
      {!list.length && <p className="text-xs text-stone-500">{tx('Todavía no hay comentarios. ¡Sé el primero!')}</p>}
      <ul className="space-y-2">
        {list.map((c) => (
          <li key={c.id} className={`rounded-xl border border-[#EFE9DC] bg-[#FBF9F4] px-3 py-2 ${c.hidden ? 'opacity-50' : ''}`}>
            <div className="flex items-center gap-2 text-[11px]">
              <span className="font-bold text-stone-800 truncate">{c.author || tx('Músico')}</span>
              <span className="text-stone-400">{when(c.createdAt)}</span>
              {c.hidden && <span className="text-rose-700 font-bold">· {tx('oculto')}</span>}
              <span className="ml-auto flex items-center gap-2">
                {admin && <button type="button" onClick={() => void toggleHidden(c)} className="text-stone-400 hover:text-amber-700">{c.hidden ? tx('Mostrar') : tx('Ocultar')}</button>}
                {(admin || (user && user.id === c.userId)) && <button type="button" onClick={() => void remove(c)} aria-label={tx('Borrar')} className="text-stone-400 hover:text-rose-600"><i className="fa-solid fa-trash-can" aria-hidden="true"></i></button>}
              </span>
            </div>
            <p className="text-[13px] text-stone-700 mt-0.5 whitespace-pre-wrap break-words">{c.body}</p>
          </li>
        ))}
      </ul>
      </>}
    </section>
  );
}
