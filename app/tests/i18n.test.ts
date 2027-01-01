import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { parse } from 'acorn';
import { describe, expect, it } from 'vitest';
import { LANGUAGES, loadLanguage } from '../src/i18n/languages';

// Contexto aislado con los diccionarios y las funciones t(), uiDictFor() y uiTr() originales.
const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(resolve(here, '../../index.html'), 'utf8');
const main = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]!).reduce((a, b) => (b.length > a.length ? b : a));
const ast = parse(main, { ecmaVersion: 'latest' }) as unknown as { body: { type: string; start: number; end: number; id?: { name: string }; declarations?: { id: { name: string } }[] }[] };
const src = (n: { start: number; end: number }) => main.slice(n.start, n.end);
const chunks = ast.body.filter((n) =>
  (n.type === 'VariableDeclaration' && n.declarations!.some((d) => ['I18N', 'UI_TR', 'UI_EN', 'UI_EN_MORE', 'uiDictCache'].includes(d.id.name))) ||
  (n.type === 'ExpressionStatement' && /^Object\.(assign\((I18N|UI_EN_MORE),|keys\(UI_EN_MORE\))/.test(src(n))) ||
  (n.type === 'FunctionDeclaration' && ['t', 'uiDictFor', 'uiTr'].includes(n.id!.name))).map(src);
const ctx = vm.createContext({});
vm.runInContext(`var uiLanguage = 'es';\n${chunks.join('\n')}\nglobalThis.__l = { t, uiTr, uiDictFor, I18N, UI_EN, UI_TR, setLang(l) { uiLanguage = l; } };`, ctx);
const L = (ctx as unknown as { __l: {
  t(k: string): string; uiTr(s: string, d: object): string | null; uiDictFor(l: string): object; setLang(l: string): void;
  I18N: Record<string, Record<string, string>>; UI_EN: Record<string, string>; UI_TR: Record<string, Record<string, string>>;
} }).__l;

const allKeys = [...new Set(Object.values(L.I18N).flatMap((d) => Object.keys(d)))].concat(['claveQueNoExiste']);
const spanishTexts = [...new Set([...Object.keys(L.UI_EN), ...Object.values(L.UI_TR).flatMap((d) => Object.keys(d))])]
  .concat([
    'Ajustes', 'Récord 120', 'Versión de Ana', 'Formas de tocar Am', 'Setlist «Bolo» borrado', 'Empiezas en «Ajustes»', 'Ajustes · Cuenta',
    'Cuenta — Ajustes', 'Ajustes: Cuenta', '· Ajustes', 'Llevas 12 días', 'Texto que no existe', '  Ajustes  ', '', '3 de 5', 'Nivel 2 · 30 min',
  ]);

// Claves corregidas a propósito respecto a la app clásica (allí «Gratuito» estaba en español, y el
// diccionario incluía los arpegios, que ahora tienen su pestaña en Aprende).
const FIXED: Record<string, Record<string, string>> = {
  es: { dictSub: "Todos los acordes y sus formas, de un vistazo" },
  en: { dictSub: "All chords and their shapes at a glance" },
  pt: { dictSub: "Todos os acordes e suas formas num relance" },
  fr: { dictSub: "Tous les accords et leurs formes en un coup d'œil" },
  de: { dictSub: "Alle Akkorde und ihre Griffe auf einen Blick" },
  it: { proFreeLabel: 'GRATUITO', dictSub: "Tutti gli accordi e le loro forme a colpo d'occhio" },
  ja: { dictSub: "すべてのコードと押さえ方を一覧で" },
  ko: { dictSub: "모든 코드와 운지를 한눈에" },
  zh: { dictSub: "一览所有和弦及其按法" },
  ar: { dictSub: "كل الكوردات وأشكالها في لمحة" },
};

describe('idiomas · equivalencia con index.html (o mejor)', () => {
  for (const { code } of LANGUAGES) {
    it(`${code}: t(clave) y textos fijos`, async () => {
      const tr = await loadLanguage(code);
      L.setLang(code);
      for (const k of allKeys) expect(tr.t(k), k).toBe(FIXED[code]?.[k] ?? L.t(k));
      if (code === 'es') {
        for (const s of spanishTexts) expect(tr.tx(s)).toBe(s);
        return;
      }
      const dict = code === 'en' ? L.UI_EN : L.uiDictFor(code);
      const own = JSON.parse(readFileSync(resolve(here, `../src/i18n/dict/text.${code}.json`), 'utf8')) as Record<string, string>;
      for (const s of spanishTexts) {
        const legacy = L.uiTr(s.trim(), dict);
        const want = legacy ? s.replace(s.trim(), legacy) : s;
        const got = tr.tx(s);
        // La v3 tiene diccionarios más completos que la app clásica: si su traducción
        // difiere, solo se exige que esté traducida (que no se quede en español).
        // «Formas de tocar Am» se escribe igual en portugués (plantilla «Formas de tocar {n}»).
        if (got !== want && own[s.trim()] === undefined && !(code === 'pt' && s === 'Formas de tocar Am')) expect(got.trim(), s).not.toBe(s.trim());
      }
    });
  }
});
