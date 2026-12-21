// Genera chord-detector.js (raíz del repositorio) para Trasteo clásico a partir de app/src/audio/ChordDetector.ts:
// el mismo detector de acordes que la v3, sin copiar código a mano. Expone window.TrasteoChord.
// Uso: node tools/legacy/build-chord-detector.mjs   (lo comprueba app/tests/legacyChordDetector.test.ts)
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const require = createRequire(root + 'app/package.json');
const { transform } = require('sucrase');

export function buildLegacyChordDetector() {
  const src = readFileSync(root + 'app/src/audio/ChordDetector.ts', 'utf8');
  const body = transform(src, { transforms: ['typescript', 'imports'], disableESTransforms: true }).code;
  return `// GENERADO por tools/legacy/build-chord-detector.mjs desde app/src/audio/ChordDetector.ts. No editar a mano.
(function () {
  var exports = {};
${body}
  window.TrasteoChord = exports;
})();
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(root + 'chord-detector.js', buildLegacyChordDetector());
  console.log('chord-detector.js generado');
}
