/** Tipografias que puede elegir un sitio (las carga la plataforma, nunca una URL que mande el cliente). */
export const THEME_FONTS = ['system', 'serif', 'rounded', 'mono'] as const;
export type ThemeFont = (typeof THEME_FONTS)[number];

/** Animaciones al pasar de una pagina a otra del sitio (las dibuja el navegador con CSS; ninguna lleva JavaScript). */
export const THEME_TRANSITIONS = ['none', 'fade', 'slide', 'zoom', 'blur'] as const;
export type ThemeTransition = (typeof THEME_TRANSITIONS)[number];
export const DEFAULT_TRANSITION: ThemeTransition = 'fade';

/** Modos de color que ofrece el sitio: ambos (lo escoge quien visita), solo claro o solo oscuro (lo fija el dueno). */
export const THEME_MODES = ['both', 'light', 'dark'] as const;
export type ThemeMode = (typeof THEME_MODES)[number];
export const DEFAULT_MODE: ThemeMode = 'both';

/** Apariencia del sitio: las plantillas la leen como variables --brand-* (nunca colores escritos a mano). */
export interface SiteTheme {
  /** Color principal #rrggbb. */
  primary: string;
  /** Color de acento #rrggbb. */
  accent: string;
  font: ThemeFont;
  /** Animacion entre paginas; un sitio guardado antes de existir este campo usa DEFAULT_TRANSITION. */
  transition?: ThemeTransition;
  /** Modo de color; un sitio guardado antes de existir este campo usa DEFAULT_MODE (ambos). */
  mode?: ThemeMode;
}

export const DEFAULT_THEME: SiteTheme = { primary: '#1f6feb', accent: '#f59e0b', font: 'system' };
