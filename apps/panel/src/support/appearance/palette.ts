/**
 * Paleta del panel: tema (claro/oscuro) + color de acento -> variables CSS. Funciones puras (sin DOM), con tests.
 * El acento lo elige cada persona; por eso TODO lo derivado (texto sobre el acento, acento como texto) se calcula aqui
 * con contraste, nunca se asume que un color "se ve bien".
 */
export type Theme = 'light' | 'dark';

export const DEFAULT_ACCENT = '#5B3CC4';
/** Colores listos para elegir. `key` es la clave de texto (appearance.colors.<key>). */
export const ACCENTS = [
  { key: 'violet', value: '#5B3CC4' },
  { key: 'indigo', value: '#6366F1' },
  { key: 'lilac', value: '#A78BFA' },
  { key: 'emerald', value: '#22C55E' },
  { key: 'ocean', value: '#38BDF8' },
  { key: 'coral', value: '#FB7185' },
] as const;

/** Solo #RRGGBB: el acento termina dentro de un estilo, asi que nada mas pasa (ni lo guardado en el navegador). */
export const isHexColor = (value: unknown): value is string => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);

type Rgb = [number, number, number];
const toRgb = (hex: string): Rgb => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const toHex = (c: Rgb) => `#${c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
export const mix = (a: string, b: string, t: number) => {
  const x = toRgb(a);
  const y = toRgb(b);
  return toHex(x.map((v, i) => v + (y[i]! - v) * t) as Rgb);
};
const rgba = (hex: string, alpha: number) => `rgba(${toRgb(hex).join(',')},${alpha})`;

export function luminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const DARK_INK = '#050505';
/** Texto sobre el acento: el de mayor contraste (con #050505 el peor caso es 4.51, sea cual sea el color). */
export const onAccent = (accent: string) => (contrast('#FFFFFF', accent) >= contrast(DARK_INK, accent) ? '#FFFFFF' : DARK_INK);

/** Colores de fondo de referencia por tema (para calcular y probar contrastes). */
export const BASE_BG: Record<Theme, string> = { light: '#F4F3F8', dark: '#0E0C17' };

export function buildPalette(theme: Theme, accentInput: string): Record<string, string> {
  const accent = isHexColor(accentInput) ? accentInput.toUpperCase() : DEFAULT_ACCENT;
  const accent2 = mix(accent, '#FFFFFF', 0.12);
  const light: Record<string, string> = {
    '--bg': BASE_BG.light, '--bg2': '#ECEAF4', '--ink': '#1A1730', '--mut': '#575470', '--glass': 'rgba(255,255,255,.74)', '--glass3': 'rgba(255,255,255,.94)',
    '--glassb': 'rgba(40,30,90,.10)', '--line': 'rgba(40,30,90,.10)', '--fill': 'rgba(40,30,90,.045)', '--fill2': 'rgba(40,30,90,.08)', '--bd': 'rgba(40,30,90,.24)',
    '--soft': 'rgba(255,255,255,.55)', '--tab': '#FFFFFF', '--sh': '0 1px 2px rgba(26,23,48,.04)', '--bo': '.08',
    '--acc-text': mix(accent, '#000000', 0.5), '--acc-soft': rgba(accent, 0.11),
    '--ok': '#0F6B3E', '--okb': 'rgba(34,197,94,.16)', '--warn': '#8A4B00', '--warnb': 'rgba(245,158,11,.18)', '--bad': '#A12B2B', '--badb': 'rgba(239,68,68,.14)',
  };
  const dark: Record<string, string> = {
    '--bg': BASE_BG.dark, '--bg2': '#14111F', '--ink': '#F1EEF9', '--mut': '#ADA8C6', '--glass': 'rgba(30,26,52,.62)', '--glass3': 'rgba(24,20,44,.94)',
    '--glassb': 'rgba(200,190,255,.12)', '--line': 'rgba(200,190,255,.12)', '--fill': 'rgba(200,190,255,.06)', '--fill2': 'rgba(200,190,255,.11)', '--bd': 'rgba(200,190,255,.28)',
    '--soft': 'rgba(200,190,255,.05)', '--tab': 'rgba(200,190,255,.14)', '--sh': '0 1px 2px rgba(0,0,0,.35)', '--bo': '.07',
    '--acc-text': mix(accent, '#FFFFFF', 0.3), '--acc-soft': rgba(accent, 0.14),
    '--ok': '#6EE7A8', '--okb': 'rgba(34,197,94,.18)', '--warn': '#FCD38A', '--warnb': 'rgba(245,158,11,.18)', '--bad': '#FFA3A3', '--badb': 'rgba(239,68,68,.18)',
  };
  return {
    ...(theme === 'dark' ? dark : light),
    '--acc': accent,
    '--acc2': accent2,
    '--on-acc': onAccent(accent),
    '--glow': rgba(accent, 0.28),
    '--blob3': mix(accent, '#06B6D4', 0.55),
  };
}
