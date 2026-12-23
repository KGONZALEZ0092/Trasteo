// Círculo de quintas interactivo, el mismo de «Escalas y quintas», para usarlo dentro de una lección:
// tocar una tonalidad la elige y suena; abajo, sus acordes (también suenan al tocarlos).
import { useMemo, useState } from 'react';
import { playChordAudio } from '../../audio/chordSound';
import { accentHex, accentRgba } from '../../music/diagram';
import { formatChordDisplay } from '../../music/notes';
import { fifthsInfo, fifthsRootForMode, fifthsWheelSvg, type FifthsMode } from '../../music/scales';
import { usePrefs } from '../../state/prefs';

const ACCENT = { hex: (s: number) => accentHex(s), rgba: (s: number, a: number) => accentRgba(s, a) };
const MODE_ON = 'px-2 py-1 rounded-lg bg-amber-600 text-white text-[11px] font-bold';
const MODE_OFF = 'px-2 py-1 rounded-lg bg-stone-100 text-stone-700 text-[11px] font-bold';

export function FifthsWheel() {
  const { prefs, dark, tr } = usePrefs();
  const { t, tx } = tr;
  const [root, setRoot] = useState('C');
  const [mode, setMode] = useState<FifthsMode>('major');
  const show = (n: string) => formatChordDisplay(n, prefs.notation);
  const sound = (ch: string) => playChordAudio(ch, 'guitar');
  const info = fifthsInfo(root, mode);
  const svg = useMemo(() => ({ __html: fifthsWheelSvg(root, mode, prefs.notation, ACCENT, tx('Armadura')) }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [root, mode, prefs.notation, prefs.accentTheme, dark, tx]);
  const onClick = (e: React.MouseEvent) => {
    const key = (e.target as Element).closest('[data-key]')?.getAttribute('data-key');
    if (!key) return;
    setRoot(key); setMode(key.endsWith('m') ? 'minor' : 'major'); sound(key);
  };
  const setM = (m: FifthsMode) => { setMode(m); setRoot((r) => fifthsRootForMode(r, m)); };
  return (
    <div id="lesson-fifths" className="mt-3 bg-white border border-[#E6DEC8] rounded-2xl p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-extrabold text-stone-900">{t('fifthsTitle')}</span>
        <div className="flex gap-1">
          <button type="button" aria-pressed={mode === 'major'} onClick={() => setM('major')} className={mode === 'major' ? MODE_ON : MODE_OFF}>{t('majorShort')}</button>
          <button type="button" aria-pressed={mode === 'minor'} onClick={() => setM('minor')} className={mode === 'minor' ? MODE_ON : MODE_OFF}>{t('minorShort')}</button>
        </div>
      </div>
      <div className="w-full max-w-[330px] mx-auto cursor-pointer" onClick={onClick} dangerouslySetInnerHTML={svg}></div>
      <div className="flex items-center justify-between gap-2 bg-[#F7F4EE] border border-[#E6DEC8] rounded-xl px-3 py-1.5 text-[11px]">
        <span className="font-extrabold text-amber-800">{tx('Tónica')}: {show(info.root)}</span>
        <span className="font-mono font-bold text-emerald-700">{show(info.relative.chord)} ({tx(info.relative.label)})</span>
        <span className="font-mono text-stone-500">{info.signature}</span>
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {info.family.map((item) => (
          <button key={item.deg} type="button" onClick={() => sound(item.chord)} className="py-1.5 px-2 rounded-xl bg-[#F7F4EE] hover:bg-amber-50 border border-[#DED5C1] flex flex-col items-center">
            <div className="flex items-center gap-1">
              <span className="text-[9px] font-mono font-bold text-stone-400">{item.deg}</span>
              <span className="text-xs font-extrabold text-amber-900">{show(item.chord)}</span>
            </div>
            <span className="text-[9px] text-stone-500">{tx(item.role)}</span>
          </button>
        ))}
      </div>
      <p className="text-[10px] text-stone-500 text-center">{tx('Toca una tonalidad para ver y oír sus acordes')}</p>
    </div>
  );
}
