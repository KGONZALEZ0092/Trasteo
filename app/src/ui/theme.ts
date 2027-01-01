// Aplicación del aspecto (modo oscuro, tema de color, escala y fuente). Traslado de applyDarkMode,
// applyAccentTheme, applyUiScale y applyFontFamily de index.html: mismas clases, atributos y límites.
import type { AccentTheme, FontFamilyKey, Prefs } from '../data/localStore';

export const FONT_FAMILY_MAP: Record<FontFamilyKey, string> = {
  sans: "'Outfit', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
  sora: "'Sora', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
  urbanist: "'Urbanist', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
  manrope: "'Manrope', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
  jakarta: "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
  figtree: "'Figtree', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
  grotesk: "'Space Grotesk', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
  lexend: "'Lexend', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
  nunito: "'Nunito', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
  dmsans: "'DM Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
  inter: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
  mono: "'JetBrains Mono', monospace",
  serif: "'Merriweather', Georgia, serif",
  system: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
};

export const ACCENT_THEMES: readonly AccentTheme[] = ['amber', 'coral', 'ocean', 'violet', 'lime'];

/** Igual que applyUiScale(): redondeo a décimas y límites 90 %–140 %. */
export function clampUiScale(v: unknown): number {
  return Math.max(0.9, Math.min(1.4, Math.round((Number(v) || 1) * 10) / 10));
}

/** Igual que changeFontSize(): tamaño de letra de canciones entre 12 y 28 px. */
export function clampSongFontSize(v: number): number {
  return Math.max(12, Math.min(28, v));
}

/** Con «Seguir el sistema» activo manda la preferencia del dispositivo. */
export function resolveDark(prefs: Pick<Prefs, 'darkMode' | 'followSystemDark'>, systemDark: boolean): boolean {
  return prefs.followSystemDark ? systemDark : prefs.darkMode;
}

export function systemPrefersDark(): boolean {
  try {
    return !!window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  } catch {
    return false;
  }
}

export function applyAppearance(prefs: Prefs, dark: boolean, doc: Document = document): void {
  const root = doc.documentElement;
  // Modo oscuro (applyDarkMode)
  doc.body.classList.toggle('dark-mode', dark);
  doc.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#24272C' : '#FFFDF9');
  // Tema de color (applyAccentTheme)
  root.setAttribute('data-accent', ACCENT_THEMES.includes(prefs.accentTheme) ? prefs.accentTheme : 'amber');
  // Escala de la interfaz (applyUiScale)
  const scale = clampUiScale(prefs.uiScale);
  root.style.setProperty('--ui-scale', String(scale));
  root.style.fontSize = scale === 1 ? '' : `${16 * scale}px`;
  // Fuente (applyFontFamily)
  const stack = FONT_FAMILY_MAP[prefs.fontFamilyKey] ?? FONT_FAMILY_MAP.sans;
  root.style.setProperty('--trasteo-font-family', stack);
  doc.body.style.fontFamily = stack;
  doc.body.classList.add('custom-font-active');
  // Idioma y dirección del texto (applyTranslations): árabe de derecha a izquierda
  root.lang = prefs.uiLanguage || 'es';
  root.dir = prefs.uiLanguage === 'ar' ? 'rtl' : 'ltr';
}
