import { useMemo } from 'react';
import { accentHex, chordDiagramSvg, type DiagramInstrument } from '../../music/diagram';
import type { FretShape } from '../../music/voicings';

// El SVG se genera con la misma función que la app actual. Solo contiene números y colores calculados,
// nunca texto del usuario, por eso se puede insertar como HTML.
export function ChordDiagram({ chord, inst, compact = false, shape = null, leftHanded, accentKey }: {
  chord: string; inst: DiagramInstrument; compact?: boolean; shape?: FretShape | null; leftHanded: boolean; accentKey: string;
}) {
  const svg = useMemo(() => chordDiagramSvg(chord, inst, { compact, shapeOverride: shape, leftHanded, accent: (s) => accentHex(s) }),
    // accentKey: vuelve a calcular los colores al cambiar de tema
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [chord, inst, compact, shape, leftHanded, accentKey]);
  return <span className="contents" dangerouslySetInnerHTML={{ __html: svg }} />;
}
