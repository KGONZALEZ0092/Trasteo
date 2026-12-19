// Carga de idiomas bajo demanda: el español va incluido y cada otro idioma se descarga solo si se elige.
import esKeys from './dict/keys.es.json';
import { makeTranslator, type Dict, type LanguagePack, type Translator } from './translate';

export const LANGUAGES = [
  { code: 'es', label: 'Español (ES)' }, { code: 'en', label: 'English (EN)' }, { code: 'pt', label: 'Português (PT)' },
  { code: 'fr', label: 'Français (FR)' }, { code: 'de', label: 'Deutsch (DE)' }, { code: 'it', label: 'Italiano (IT)' },
  { code: 'zh', label: '中文 (ZH)' }, { code: 'ja', label: '日本語 (JA)' }, { code: 'ko', label: '한국어 (KO)' }, { code: 'ar', label: 'العربية (AR)' },
] as const;
export type LanguageCode = (typeof LANGUAGES)[number]['code'];

const keyFiles = import.meta.glob<Dict>(['./dict/keys.*.json', '!./dict/keys.es.json'], { import: 'default' });
const textFiles = import.meta.glob<Dict>('./dict/text.*.json', { import: 'default' });

export const spanish: Translator = makeTranslator({ lang: 'es', keys: esKeys, text: null }, esKeys);

export async function loadLanguage(lang: LanguageCode): Promise<Translator> {
  if (lang === 'es') return spanish;
  const keys = (await keyFiles[`./dict/keys.${lang}.json`]?.()) ?? {};
  const en = (await textFiles['./dict/text.en.json']!()) as Dict;
  const own = lang === 'en' ? null : ((await textFiles[`./dict/text.${lang}.json`]?.()) ?? {});
  const pack: LanguagePack = { lang, keys, text: own ? { ...en, ...own } : en };
  return makeTranslator(pack, esKeys);
}
