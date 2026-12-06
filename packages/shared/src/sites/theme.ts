/** Tipografias que puede elegir un sitio (las carga la plataforma, nunca una URL que mande el cliente). */
export const THEME_FONTS = ['system', 'serif', 'rounded', 'mono'] as const;
export type ThemeFont = (typeof THEME_FONTS)[number];

/** Apariencia del sitio: las plantillas la leen como variables --brand-* (nunca colores escritos a mano). */
export interface SiteTheme {
  /** Color principal #rrggbb. */
  primary: string;
  /** Color de acento #rrggbb. */
  accent: string;
  font: ThemeFont;
}

export const DEFAULT_THEME: SiteTheme = { primary: '#1f6feb', accent: '#f59e0b', font: 'system' };
