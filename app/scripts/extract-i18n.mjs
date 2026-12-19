// Extrae los diccionarios de idiomas de la app actual (../index.html) a src/i18n/dict/*.json.
// Uso: node scripts/extract-i18n.mjs   (volver a ejecutar si cambian los textos de index.html)
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { parse } from 'acorn';

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(resolve(here, '../../index.html'), 'utf8');
const main = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).reduce((a, b) => (b.length > a.length ? b : a));
const ast = parse(main, { ecmaVersion: 'latest' });
const src = (n) => main.slice(n.start, n.end);
const wanted = ast.body.filter((n) => {
  if (n.type === 'VariableDeclaration') return n.declarations.some((d) => ['I18N', 'UI_TR', 'UI_EN', 'UI_EN_MORE'].includes(d.id.name));
  if (n.type === 'ExpressionStatement') return /^Object\.(assign\((I18N|UI_EN_MORE),|keys\(UI_EN_MORE\))/.test(src(n));
  return false;
});
const code = wanted.map(src).join('\n') + '\nglobalThis.__out = { I18N, UI_TR, UI_EN };';
const ctx = vm.createContext({});
vm.runInContext(code, ctx);
const { I18N, UI_TR, UI_EN } = ctx.__out;
const out = resolve(here, '../src/i18n/dict');
const write = (name, obj) => writeFileSync(resolve(out, name), JSON.stringify(obj, null, 1) + '\n');
const langs = Object.keys(I18N);
for (const l of langs) write(`keys.${l}.json`, I18N[l]);
write('text.en.json', UI_EN);
for (const l of Object.keys(UI_TR)) write(`text.${l}.json`, UI_TR[l]);
console.log('idiomas (claves):', langs.map((l) => `${l}=${Object.keys(I18N[l]).length}`).join(' '));
console.log('textos en inglés:', Object.keys(UI_EN).length, '· otros:', Object.keys(UI_TR).map((l) => `${l}=${Object.keys(UI_TR[l]).length}`).join(' '));
