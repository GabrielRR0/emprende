import { createHash } from 'node:crypto';
import { DEFAULT_MODE, DEFAULT_THEME, DEFAULT_TRANSITION, THEME_FONTS, THEME_MODES, THEME_TRANSITIONS, type SiteTheme, type ThemeFont, type ThemeMode, type ThemeTransition } from '@app/shared';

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

const channels = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
const toLinear = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
const luminanceOf = (hex: string) => {
  const [r, g, b] = channels(hex).map(toLinear) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** Relacion de contraste WCAG entre dos colores #rrggbb. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminanceOf(a), luminanceOf(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}
const toHex = (c: number[]) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

/**
 * El color de la marca usado COMO TEXTO (enlaces, precios, numerales): se acerca al negro (fondos claros) o al blanco
 * (fondos oscuros) hasta llegar al contraste pedido. Las plantillas lo usan como --brand-ink / --brand-ink-dark; un color
 * muy claro (lima, amarillo, blanco) no deja el texto ilegible, y uno oscuro casi no cambia. Los minimos tienen margen
 * porque los fondos de las plantillas llevan un poco de la marca.
 */
export function brandInk(hex: string, against: '#ffffff' | '#000000', min: number): string {
  const target = against === '#ffffff' ? [0, 0, 0] : [255, 255, 255];
  const from = channels(hex);
  for (let step = 0; step <= 20; step += 1) {
    const mixed = toHex(from.map((v, i) => v + (target[i]! - v) * (step / 20)));
    if (contrastRatio(mixed, against) >= min) return mixed;
  }
  return toHex(target);
}

const TRANSITION_MOTION: Record<Exclude<ThemeTransition, 'none'>, { out: string; in: string }> = {
  fade: { out: 'opacity:0', in: 'opacity:0' },
  slide: { out: 'opacity:0;transform:translateX(-48px)', in: 'opacity:0;transform:translateX(48px)' },
  zoom: { out: 'opacity:0;transform:scale(.95)', in: 'opacity:0;transform:scale(1.05)' },
  blur: { out: 'opacity:0;filter:blur(14px)', in: 'opacity:0;filter:blur(14px)' },
};

/**
 * Animacion entre paginas con View Transitions (CSS puro, entre documentos del mismo sitio). La cabecera fija tiene su
 * propio nombre para que se quede quieta y solo anime el contenido. Con "reducir movimiento" no hay animacion.
 */
export function transitionCss(kind: ThemeTransition): string {
  if (kind === 'none') return '';
  const m = TRANSITION_MOTION[kind];
  return `@view-transition{navigation:auto}@keyframes tpl-vt-out{to{${m.out}}}@keyframes tpl-vt-in{from{${m.in}}}::view-transition-old(root){animation:tpl-vt-out .32s cubic-bezier(.4,0,.2,1) both}::view-transition-new(root){animation:tpl-vt-in .4s cubic-bezier(.2,.7,.2,1) both}.tpl-header{view-transition-name:tpl-header}::view-transition-group(tpl-header){animation-duration:0s}@media (prefers-reduced-motion:reduce){::view-transition-group(*),::view-transition-old(*),::view-transition-new(*){animation:none!important}}`;
}

/** Modo de color valido del tema (lo que no cumple usa el de por defecto: ambos). */
export const modeOf = (theme: Partial<SiteTheme> | null | undefined): ThemeMode => ((THEME_MODES as readonly string[]).includes(theme?.mode as string) ? (theme!.mode as ThemeMode) : DEFAULT_MODE);

/**
 * Modo claro/oscuro. Solo claro o solo oscuro: se fija el esquema de color de la plantilla y se oculta el boton. Ambos: la
 * eleccion de la visita (guardada en su navegador por MODE_SCRIPT) se pone en <html data-theme> y manda sobre el sistema.
 */
export function modeCss(mode: ThemeMode): string {
  // Sin comillas a proposito: el texto del <style> sale escapado (set:text) y el hash CSP se calcula sobre el texto crudo.
  const wrapper = '[class^=tpl-]';
  if (mode === 'both') return `:root[data-theme=light],:root[data-theme=light] ${wrapper}{color-scheme:light!important}:root[data-theme=dark],:root[data-theme=dark] ${wrapper}{color-scheme:dark!important}`;
  return `:root,${wrapper}{color-scheme:${mode}!important}.tpl-toggle,.tpl-mode{display:none!important}`;
}

/**
 * Script de la eleccion de la visita (solo con modo "ambos"): al cargar aplica la guardada ANTES de pintar (sin parpadeo) y
 * al usar el boton la guarda en localStorage de este sitio. No hay cookies ni peticiones: nada sale del navegador.
 */
export const MODE_SCRIPT = "(function(){var d=document.documentElement,k='theme',sys=function(){return matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'},sync=function(){var m=document.querySelector('.tpl-mode');if(m)m.checked=(d.dataset.theme||sys())!==sys()};try{var s=localStorage.getItem(k);if(s==='light'||s==='dark')d.dataset.theme=s}catch(e){}document.addEventListener('DOMContentLoaded',sync);document.addEventListener('change',function(e){if(!e.target.matches||!e.target.matches('.tpl-mode'))return;var n=(d.dataset.theme||sys())==='dark'?'light':'dark';d.dataset.theme=n;try{localStorage.setItem(k,n)}catch(x){}sync()})})();";

/**
 * Variables --brand-* del sitio. Cada valor se vuelve a validar (colores #rrggbb y fuentes del catalogo): lo que no
 * cumple usa el valor por defecto, asi nada del cliente entra crudo a la hoja de estilos.
 */
export function themeCss(theme: Partial<SiteTheme> | null | undefined): string {
  const primary = typeof theme?.primary === 'string' && HEX.test(theme.primary) ? theme.primary.toLowerCase() : DEFAULT_THEME.primary;
  const accent = typeof theme?.accent === 'string' && HEX.test(theme.accent) ? theme.accent.toLowerCase() : DEFAULT_THEME.accent;
  const font: ThemeFont = (THEME_FONTS as readonly string[]).includes(theme?.font as string) ? (theme!.font as ThemeFont) : DEFAULT_THEME.font;
  const transition: ThemeTransition = (THEME_TRANSITIONS as readonly string[]).includes(theme?.transition as string) ? (theme!.transition as ThemeTransition) : DEFAULT_TRANSITION;
  const mode = modeOf(theme);
  return `:root{--brand-primary:${primary};--brand-on-primary:${readableOn(primary)};--brand-accent:${accent};--brand-on-accent:${readableOn(accent)};--brand-ink:${brandInk(primary, '#ffffff', 6.5)};--brand-ink-dark:${brandInk(primary, '#000000', 12.5)};--brand-font:${FONT_STACKS[font]}}${modeCss(mode)}${transitionCss(transition)}`;
}

/** Hash CSP ('sha256-...') del contenido exacto de un <style>. */
export const styleHash = (css: string): `sha256-${string}` => `sha256-${createHash('sha256').update(css, 'utf8').digest('base64')}`;
