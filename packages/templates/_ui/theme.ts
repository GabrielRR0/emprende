import { createHash } from 'node:crypto';
import { DEFAULT_THEME, THEME_FONTS, type SiteTheme, type ThemeFont } from '@app/shared';

/** Tipografias que ofrece la plataforma: solo fuentes del sistema (sin cargar nada de afuera). Sin comillas a proposito. */
const FONT_STACKS: Record<ThemeFont, string> = {
  system: 'system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif',
  serif: 'Georgia, Cambria, Times New Roman, Times, serif',
  rounded: 'ui-rounded, SF Pro Rounded, Nunito, system-ui, sans-serif',
  mono: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
};

const HEX = /^#[0-9a-f]{6}$/i;

/** Negro o blanco, lo que se lea mejor sobre el color (luminancia relativa WCAG). */
export function readableOn(hex: string): '#000000' | '#ffffff' {
  const channel = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
  return luminance > 0.179 ? '#000000' : '#ffffff';
}

/**
 * Variables --brand-* del sitio. Cada valor se vuelve a validar (colores #rrggbb y fuentes del catalogo): lo que no
 * cumple usa el valor por defecto, asi nada del cliente entra crudo a la hoja de estilos.
 */
export function themeCss(theme: Partial<SiteTheme> | null | undefined): string {
  const primary = typeof theme?.primary === 'string' && HEX.test(theme.primary) ? theme.primary.toLowerCase() : DEFAULT_THEME.primary;
  const accent = typeof theme?.accent === 'string' && HEX.test(theme.accent) ? theme.accent.toLowerCase() : DEFAULT_THEME.accent;
  const font: ThemeFont = (THEME_FONTS as readonly string[]).includes(theme?.font as string) ? (theme!.font as ThemeFont) : DEFAULT_THEME.font;
  return `:root{--brand-primary:${primary};--brand-on-primary:${readableOn(primary)};--brand-accent:${accent};--brand-on-accent:${readableOn(accent)};--brand-font:${FONT_STACKS[font]}}`;
}

/** Hash CSP ('sha256-...') del contenido exacto de un <style>. */
export const styleHash = (css: string): `sha256-${string}` => `sha256-${createHash('sha256').update(css, 'utf8').digest('base64')}`;
