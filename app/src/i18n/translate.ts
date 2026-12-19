// Traducción de la interfaz. Traslado fiel de t() y uiTr() de index.html:
//  · t(clave): textos con clave (I18N); si falta en el idioma, español; si no, la propia clave.
//  · tx(texto en español): textos fijos de la interfaz; en inglés usa UI_EN y en el resto UI_EN + UI_TR[idioma]
//    (lo que falte sale en inglés, como en la app actual). Las reglas para números, «·», «—» y «:» son las mismas.
export type Dict = Record<string, string>;

export function uiTr(text: unknown, dict: Dict, withRules: boolean): string | null {
  const s = String(text ?? '').trim();
  if (!s) return null;
  if (dict[s]) return dict[s]!;
  const nums = s.match(/\d+(?:[.,]\d+)?/g);
  if (nums) {
    const k = s.replace(/\d+(?:[.,]\d+)?/g, '{n}');
    if (dict[k]) {
      let i = 0;
      return dict[k]!.replace(/\{n\}/g, () => nums[i++] ?? '');
    }
  }
  const rules: [RegExp, (m: RegExpMatchArray) => string][] = [
    [/^Récord (.+)$/, (m) => (dict['Récord'] ? dict['Récord'] : 'Record') + ' ' + m[1]],
    [/^Empiezas en «(.+)»$/, (m) => `${dict['Empiezas en'] || 'You start at'} "${uiTr(m[1], dict, withRules) || m[1]}"`],
    [/^Versión de (.+)$/, (m) => `${m[1]}'s version`],
    [/^Formas de tocar (.+)$/, (m) => `Ways to play ${m[1]}`],
    [/^Setlist «(.+)» borrado$/, (m) => `Setlist "${m[1]}" deleted`],
  ];
  if (withRules) for (const [re, fn] of rules) {
    const m = s.match(re);
    if (m) return fn(m);
  }
  for (const sep of [' · ', ' — ', ': ']) {
    if (!s.includes(sep)) continue;
    let hit = false;
    const out = s.split(sep).map((pt) => {
      const r = pt.trim() ? uiTr(pt, dict, withRules) : null;
      if (r) {
        hit = true;
        return r;
      }
      return pt;
    });
    if (hit) return out.join(sep);
  }
  const lead = s.match(/^([·•\-–—]\s*)(.+)$/);
  if (lead) {
    const r = uiTr(lead[2], dict, withRules);
    if (r) return lead[1] + r;
  }
  return null;
}

export interface LanguagePack {
  lang: string;
  keys: Dict;
  /** Diccionario de textos (null en español). */
  text: Dict | null;
}

export interface Translator {
  lang: string;
  t(key: string): string;
  tx(spanishText: string): string;
}

export function makeTranslator(pack: LanguagePack, esKeys: Dict): Translator {
  const withRules = pack.lang === 'en' || !!pack.text?.['Empiezas en'];
  return {
    lang: pack.lang,
    t: (key) => pack.keys[key] || esKeys[key] || key,
    tx: (text) => {
      if (!pack.text) return text;
      const key = text.trim();
      const tr = uiTr(key, pack.text, withRules);
      return tr ? text.replace(key, tr) : text;
    },
  };
}
