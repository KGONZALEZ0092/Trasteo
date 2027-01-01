// Ventana «Nueva canción o versión» (create-song-modal de la app actual): importador de acordes (pegar,
// convertir, foto y deshacer), comprobaciones antispam, límite de 3 subidas al día sin cuenta, y publicación
// en public.songs o, si la canción ya existe, como versión nueva en song_versions.
import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent } from 'react';
import { GUEST_DAILY_UPLOADS, publishSong, publishVersion, validateSongSubmission } from '../../data/contrib';
import { getSupabase } from '../../data/supabase';
import type { Song } from '../../data/types';
import { cleanTagLabel } from '../../features/song/tags';
import { readChordsFromPhoto } from '../../features/contrib/ocr';
import { syncWeeklyTasks, weeklyEvent } from '../../features/progress/weekly';
import { convertChordsOverLyrics, importDetectKey, normalizeTextForMatch } from '../../music';
import { useOptionalAuth } from '../../state/auth';
import { useLibrary } from '../../state/library';
import { usePrefs } from '../../state/prefs';
import { Modal } from '../Modal';
import { LegalModal } from '../legal/LegalModal';
import { ChordDragEditor } from './ChordDragEditor';
import { PhotoCropper } from './PhotoCropper';
import { normalizeChordInput } from '../../features/contrib/chordEditor';

/** Acordes entre corchetes que no son acordes válidos (los rótulos de solo letras, como [Estribillo], se respetan). */
export function invalidChordTokens(content: string): string[] {
  const bad: string[] = [];
  for (const m of content.matchAll(/\[([^\]\n]{1,20})\]/g)) {
    const tok = m[1]!.trim();
    if (normalizeChordInput(tok) || /^[A-Za-zÁÉÍÓÚÜáéíóúüÑñ ]{4,}\d*:?$/.test(tok)) continue;
    if (!bad.includes(tok)) bad.push(tok);
  }
  return bad;
}

const KEYS = ['C', 'Cm', 'D', 'Dm', 'E', 'Em', 'F', 'Fm', 'G', 'Gm', 'A', 'Am', 'B', 'Bm'];
const INPUT = 'w-full bg-white border border-[#DED5C1] rounded-xl px-3 py-2 text-xs';

export interface SongDraft { title: string; artist: string; key: string; versionLabel: string; tags: string; content: string }
export const EMPTY_DRAFT: SongDraft = { title: '', artist: '', key: 'Am', versionLabel: '', tags: '', content: '' };

export function CreateSongModal({ open, prefill, onClose, onReopen, onPublished, pendingRequest = null, onRequestDone }: {
  open: boolean;
  /** Cambia (nuevo objeto) cada vez que se abre desde cero; el formulario se reinicia con él. */
  prefill: SongDraft;
  onClose(): void;
  onReopen(): void;
  onPublished(songId: string | number, versionId: string): void;
  /** Petición que se está subiendo («La subo yo»): al publicar la canción se avisa del premio. */
  pendingRequest?: { title: string } | null;
  onRequestDone?(): void;
}) {
  const { tr, toast, store } = usePrefs();
  const { t, tx } = tr;
  const auth = useOptionalAuth();
  const user = auth?.user ?? null;
  const { songs, addSong, addVersion, setSongTags } = useLibrary();
  const [d, setD] = useState<SongDraft>(prefill);
  const [author, setAuthor] = useState('');
  const [undoText, setUndoText] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [mode, setMode] = useState<'text' | 'drag'>('text');
  const photo = useRef<HTMLInputElement>(null);
  // Recorte de cada foto antes de leerla (se resuelve con la foto recortada, la entera o null si se cancela).
  const [cropping, setCropping] = useState<{ file: File; index: number; total: number; done(f: File | null): void } | null>(null);
  const askCrop = (file: File, index: number, total: number) => new Promise<File | null>((res) => setCropping({ file, index, total, done: (f) => { setCropping(null); res(f); } }));
  const contentRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { setD(prefill); setAuthor(''); setUndoText(null); setHint(null); }, [prefill]);
  const set = (patch: Partial<SongDraft>) => setD((cur) => ({ ...cur, ...patch }));

  // applyImportedText de la app actual.
  const applyImported = (raw: string, original: string) => {
    const result = convertChordsOverLyrics(raw);
    if (!result.converted) { set({ content: raw }); toast(t('importNone')); return; }
    let body = result.text;
    const patch: Partial<SongDraft> = {};
    if (!d.title.trim() && !d.artist.trim()) {
      const first = body.split('\n')[0] || '';
      const hm = first.match(/^([^[\]]{2,60}?)\s+[-–—]\s+([^[\]]{2,60})$/);
      if (hm) { patch.title = hm[1]!.trim(); patch.artist = hm[2]!.trim(); body = body.split('\n').slice(1).join('\n').replace(/^\n+/, ''); }
    }
    const key = importDetectKey(result.chords);
    let keyMsg = '';
    if (key && KEYS.includes(key)) { patch.key = key; keyMsg = ' · ' + key; }
    setUndoText(original);
    set({ ...patch, content: body });
    toast(t('importDone') + keyMsg);
  };

  const pasteAndConvert = async () => {
    let clip = '';
    try { clip = await navigator.clipboard.readText(); } catch { clip = ''; }
    if (clip && clip.trim()) applyImported(clip, d.content);
    else if (d.content.trim()) applyImported(d.content, d.content);
    else { toast(t('importClipboardBlocked')); contentRef.current?.focus(); }
  };
  const convertCurrent = () => { if (!d.content.trim()) { toast(t('importEmpty')); return; } applyImported(d.content, d.content); };
  const undo = () => { if (undoText !== null) set({ content: undoText }); setUndoText(null); };

  // Al pegar en la caja: si el texto trae acordes sobre la letra, se convierte solo.
  const onPaste = (ev: ClipboardEvent<HTMLTextAreaElement>) => {
    const pasted = ev.clipboardData?.getData('text') || '';
    if (!pasted || pasted.indexOf('\n') === -1) return;
    const result = convertChordsOverLyrics(pasted);
    if (!result.converted) return;
    ev.preventDefault();
    const el = ev.currentTarget;
    const before = el.value;
    if (!before.trim()) { applyImported(pasted, ''); return; }
    const start = el.selectionStart || 0; const end = el.selectionEnd || 0;
    setUndoText(before);
    set({ content: before.slice(0, start) + result.text + before.slice(end) });
    toast(t('importDone'));
  };

  // Una o varias fotos (por ejemplo, una canción en varias páginas): se leen en orden y se juntan.
  const reading = useRef(false); // recortando o leyendo: no se acepta otra foto hasta acabar
  const fromPhoto = async (files: File[]) => {
    if (!files.length || reading.current) return;
    reading.current = true;
    try {
      const cropped: File[] = [];
      for (let i = 0; i < files.length; i++) { const f = await askCrop(files[i]!, i, files.length); if (f) cropped.push(f); }
      if (!cropped.length) return;
      files = cropped;
      const parts: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const prefix = files.length > 1 ? `${tx('Foto')} ${i + 1}/${files.length} · ` : '';
        const t = await readChordsFromPhoto(files[i]!, (h) => setHint(prefix + h));
        if (t.trim()) parts.push(t.trim());
      }
      const text = parts.join('\n\n');
      if (!text.trim()) { setHint(tx('No he encontrado texto en la foto. Prueba con más luz y la hoja recta.')); return; }
      applyImported(text, d.content);
      setHint(tx('Revisa el resultado: la lectura de fotos puede confundir alguna letra o acorde.'));
    } catch (e) {
      setHint(tx('No se pudo leer la foto: ') + ((e as Error)?.message || 'error'));
      toast(tx('No se pudo leer la foto'));
    } finally { reading.current = false; }
  };

  // Foto copiada: Ctrl+V en cualquier parte de la ventana, o el botón «Pegar foto». Si lo copiado trae también
  // texto (por ejemplo, desde un procesador de textos), se pega el texto como siempre.
  const fromPhotoRef = useRef(fromPhoto); fromPhotoRef.current = fromPhoto;
  useEffect(() => {
    if (!open) return;
    const h = (ev: globalThis.ClipboardEvent) => {
      const dt = ev.clipboardData;
      const imgs = Array.from(dt?.files ?? []).filter((f) => f.type.startsWith('image/'));
      if (!dt || !imgs.length || dt.getData('text/plain').trim()) return;
      ev.preventDefault();
      void fromPhotoRef.current(imgs);
    };
    document.addEventListener('paste', h);
    return () => document.removeEventListener('paste', h);
  }, [open]);
  const pastePhoto = async () => {
    const files: File[] = [];
    try {
      for (const it of await navigator.clipboard.read()) {
        const type = it.types.find((x) => x.startsWith('image/'));
        if (type) files.push(new File([await it.getType(type)], 'foto', { type }));
      }
    } catch { /* sin permiso o navegador sin esta función: queda Ctrl+V */ }
    if (files.length) void fromPhoto(files);
    else setHint(tx('No encuentro ninguna foto copiada. Copia la imagen y pulsa Ctrl+V (⌘V en Mac) o toca otra vez «Pegar foto».'));
  };

  const hasDraft = () => [d.title, d.artist, d.content].some((x) => x.trim());
  const close = () => {
    const draft = hasDraft();
    onClose();
    if (draft) toast(tx('Has cerrado el editor; tu texto sigue guardado'), { label: tx('Volver'), run: onReopen });
  };

  const afterUpload = () => {
    if (!user) store.bumpGuestUploads();
    const msg = weeklyEvent(store, 'upload');
    if (msg) setTimeout(() => toast(tx(msg)), 1800);
    if (user) void syncWeeklyTasks(getSupabase(), store);
  };

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (busy) return;
    const title = d.title.trim(); const artistInput = d.artist.trim(); const artist = artistInput || 'Desconocido';
    const content = d.content.trim();
    const tags = Array.from(new Set(d.tags.split(',').map(cleanTagLabel).filter(Boolean)));
    if (!title || !content) return;
    const badChords = invalidChordTokens(content);
    if (badChords.length) { toast(`${tx('Revisa estos acordes, no son válidos:')} ${badChords.map((b) => `[${b}]`).join(' ')}`); return; }
    const problems = validateSongSubmission(title, artistInput, content);
    if (problems.length) { toast(tx('No se puede publicar: ') + problems.map((p) => tx(p)).join(', ')); return; }
    if (!user && store.readGuestUploadsToday() >= GUEST_DAILY_UPLOADS) { toast(tx('Sin cuenta puedes subir 3 canciones al día. Inicia sesión para subir más.')); return; }
    const alias = (user?.name || '').trim();
    const submittedBy = user ? (alias && !alias.includes('@') ? alias : t('anonName')) : (author.trim().slice(0, 40) || t('anonName'));
    const sb = getSupabase();
    const nt = normalizeTextForMatch(title); const na = normalizeTextForMatch(artist);
    const existing: Song | undefined = songs.find((s) => normalizeTextForMatch(s.title) === nt && normalizeTextForMatch(s.artist || '') === na);

    if (existing && !existing.isDemo) {
      if (!window.confirm(tx(`«${existing.title}» de ${existing.artist || 'este artista'} ya está en Trasteo. Tu aportación se añadirá como una versión nueva de esa canción. ¿Continuar?`))) return;
      setBusy(true);
      const label = d.versionLabel.trim() || `Versión de ${submittedBy}`;
      const r = await publishVersion(sb, { songId: existing.id, label, key: d.key, content, submittedBy, userId: user?.id ?? null });
      setBusy(false);
      if (!r.ok) { toast(tx(/limit|límite/i.test(r.error.message) ? 'Has llegado al límite de subidas por hoy' : 'No se pudo publicar la versión. Inténtalo más tarde.')); return; }
      const versionId = 'sv-' + r.value;
      addVersion(existing.id, { id: versionId, label, key: d.key, content, votes: {}, submittedBy, submittedById: user?.id ?? null });
      onClose(); setD(EMPTY_DRAFT); setUndoText(null);
      onPublished(existing.id, versionId);
      toast(tx('Versión publicada en la canción existente'));
      afterUpload();
      return;
    }

    setBusy(true);
    const r = await publishSong(sb, { title, artist, content, submittedBy, userId: user?.id ?? null });
    setBusy(false);
    if (!r.ok) { toast(tx('No se pudo publicar: ') + (r.error.message || tx('error desconocido'))); return; }
    const song: Song = { ...r.value, key: d.key, tags, versions: r.value.versions.map((v, i) => (i === 0 ? { ...v, key: d.key, label: d.versionLabel.trim() || 'Original' } : v)) };
    addSong(song);
    // Mejora sobre la app actual: las etiquetas se guardan (allí se perdían al recargar, como en B23).
    if (tags.length) setSongTags(song.id, tags);
    onClose(); setD(EMPTY_DRAFT); setUndoText(null);
    onPublished(song.id, 'v-1');
    toast(tx('Canción publicada en el catálogo público'));
    if (pendingRequest) { const pr = pendingRequest; onRequestDone?.(); setTimeout(() => toast(tx(`🎁 Petición «${pr.title}» conseguida: +30 puntos`)), 1800); }
    afterUpload();
  };

  const keys = KEYS.includes(d.key) ? KEYS : [...KEYS, d.key];
  return (
    <Modal open={open} onClose={close} labelledBy="create-song-title" panelClassName="bg-[#FFFDF9] border border-[#E6DEC8] rounded-2xl w-full max-w-md lg:max-w-6xl lg:min-h-[85vh] p-4 lg:p-6 space-y-3 shadow-xl max-h-[94vh] overflow-y-auto">
      <div className="flex items-center justify-between">
        <div>
          <h3 id="create-song-title" className="text-sm font-bold">{tx('Nueva canción o versión')}</h3>
          <p className="text-[11px] text-stone-500">{tx('Si el título ya existe, se añadirá como nueva versión')}</p>
        </div>
        <button type="button" onClick={close} className="w-7 h-7 rounded-lg bg-stone-100 text-stone-700 text-xs" title={tx('Cerrar')} aria-label={tx('Cerrar')}><i className="fa-solid fa-xmark" aria-hidden="true"></i></button>
      </div>
      <form onSubmit={submit} className="space-y-2.5">
        <div className="grid grid-cols-2 gap-2">
          <input type="text" id="new-song-title" required value={d.title} onChange={(e) => set({ title: e.target.value })} placeholder={tx('Título')} aria-label={tx('Título')} className={`${INPUT} font-semibold`} />
          <input type="text" id="new-song-artist" value={d.artist} onChange={(e) => set({ artist: e.target.value })} placeholder={tx('Artista')} aria-label={tx('Artista')} className={INPUT} />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <select id="new-song-key" value={d.key} onChange={(e) => set({ key: e.target.value })} aria-label={tx('Tono')} className="bg-white border border-[#DED5C1] rounded-xl px-2.5 py-2 text-xs font-bold">
            {keys.map((k) => <option key={k} value={k}>{k}</option>)}
          </select>
          <input type="text" id="new-song-version-label" value={d.versionLabel} onChange={(e) => set({ versionLabel: e.target.value })} placeholder={tx('Nombre de versión (ej. Acústica, Ceja 2...)')} aria-label={tx('Nombre de versión')} className="col-span-2 bg-white border border-[#DED5C1] rounded-xl px-3 py-2 text-xs" />
        </div>
        <input type="text" id="new-song-tags" value={d.tags} onChange={(e) => set({ tags: e.target.value })} placeholder={tx('Etiquetas separadas por coma (ej. Rumba, Acústica, Capo 2)')} aria-label={tx('Etiquetas')} className={INPUT} />
        {!user && (
          <div>
            <input type="text" id="new-song-author" maxLength={40} value={author} onChange={(e) => setAuthor(e.target.value)} placeholder={tx('Tu nombre (opcional)')} aria-label={tx('Tu nombre (opcional)')} className={INPUT} />
            <p className="text-[10px] text-stone-500 mt-1 leading-snug">{tx('Si lo dejas en blanco, aparecerá "Enviado por Anónimo".')}</p>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" onClick={() => void pasteAndConvert()} className="px-2.5 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-[11px] font-bold transition flex items-center gap-1.5"><i className="fa-solid fa-paste" aria-hidden="true"></i><span>{tx('Pegar y convertir')}</span></button>
          <button type="button" onClick={convertCurrent} className="px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-[11px] font-bold transition flex items-center gap-1.5"><i className="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i><span>{tx('Convertir texto')}</span></button>
          <button type="button" onClick={() => photo.current?.click()} className="px-2.5 py-1.5 rounded-lg bg-sky-100 hover:bg-sky-200 text-sky-900 text-[11px] font-bold transition flex items-center gap-1.5"><i className="fa-solid fa-camera" aria-hidden="true"></i><span>{tx('Desde foto')}</span></button>
          <button type="button" id="paste-photo-btn" onClick={() => void pastePhoto()} title="Ctrl+V" className="px-2.5 py-1.5 rounded-lg bg-sky-100 hover:bg-sky-200 text-sky-900 text-[11px] font-bold transition flex items-center gap-1.5"><i className="fa-solid fa-image" aria-hidden="true"></i><span>{tx('Pegar foto')}</span></button>
          <input ref={photo} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { void fromPhoto(Array.from(e.target.files ?? [])); e.target.value = ''; }} />
          {cropping && <PhotoCropper key={cropping.index} file={cropping.file} index={cropping.index} total={cropping.total} tx={tx} onDone={cropping.done} />}
          {undoText !== null && (
            <button type="button" onClick={undo} className="px-2 py-1.5 rounded-lg text-stone-500 hover:text-stone-800 text-[11px] font-bold transition flex items-center gap-1"><i className="fa-solid fa-rotate-left" aria-hidden="true"></i><span>{tx('Deshacer')}</span></button>
          )}
        </div>
        <p className="text-[10px] text-stone-500 leading-snug -mt-1" aria-live="polite">{hint ?? tx('Pega acordes encima de la letra y los pasamos a [Am] en su sitio.')}</p>
        <div className="grid grid-cols-2 gap-1 bg-[#EFE9DC] p-1 rounded-xl border border-[#E6DEC8]" role="tablist" aria-label={tx('Cómo editar los acordes')}>
          <button type="button" id="editor-mode-text" role="tab" aria-selected={mode === 'text'} onClick={() => setMode('text')} className={`py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 ${mode === 'text' ? 'bg-amber-600 text-white' : 'text-stone-700'}`}><i className="fa-solid fa-keyboard" aria-hidden="true"></i>{tx('Texto')}</button>
          <button type="button" id="editor-mode-drag" role="tab" aria-selected={mode === 'drag'} onClick={() => setMode('drag')} className={`py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 ${mode === 'drag' ? 'bg-amber-600 text-white' : 'text-stone-700'}`}><i className="fa-solid fa-hand-pointer" aria-hidden="true"></i>{tx('Arrastrar acordes')}</button>
        </div>
        {mode === 'text' ? <textarea ref={contentRef} id="new-song-content" rows={8} required value={d.content} onChange={(e) => set({ content: e.target.value })} onPaste={onPaste} placeholder={tx('[Am]Letra con [G]acordes')} aria-label={tx('Letra con acordes')} className="w-full bg-white border border-[#DED5C1] rounded-xl p-2.5 text-xs lg:text-sm font-mono leading-relaxed lg:min-h-[38vh]"></textarea> : <ChordDragEditor value={d.content} onChange={(v) => set({ content: v })} />}
        {invalidChordTokens(d.content).length > 0 && (
          <p id="new-song-bad-chords" className="text-[10px] text-red-600 font-bold -mt-1">{tx('Revisa estos acordes, no son válidos:')} {invalidChordTokens(d.content).map((b) => `[${b}]`).join(' ')}</p>
        )}
        <button type="submit" id="save-new-song-btn" disabled={busy} className={`w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold transition flex items-center justify-center gap-1.5 ${busy ? 'opacity-60' : ''}`}>
          <i className="fa-solid fa-floppy-disk" aria-hidden="true"></i>
          <span>{tx('Guardar canción')}</span>
        </button>
        <p id="new-song-rights" className="text-[10px] text-stone-500 leading-snug text-center">
          {tx('Al guardar confirmas que tienes derecho a publicar este contenido.')}{' '}
          <button type="button" onClick={() => setTermsOpen(true)} className="underline font-bold text-stone-600">{tx('Condiciones de uso')}</button>
        </p>
      </form>
      {termsOpen && <LegalModal initial="condiciones" onClose={() => setTermsOpen(false)} />}
    </Modal>
  );
}
