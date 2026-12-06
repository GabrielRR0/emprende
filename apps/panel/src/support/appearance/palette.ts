/**
 * Paleta del panel: tema (claro/oscuro) + color de acento -> variables CSS. Funciones puras (sin DOM), con tests.
 * El acento lo elige cada persona; por eso TODO lo derivado (texto sobre el acento, acento como texto) se calcula aqui
 * con contraste, nunca se asume que un color "se ve bien".
 */
export type Theme = 'light' | 'dark';

export const DEFAULT_ACCENT = '#7C3AED';
/** Colores listos para elegir. `key` es la clave de texto (appearance.colors.<key>). */
export const ACCENTS = [
  { key: 'violet', value: '#7C3AED' },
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
export const BASE_BG: Record<Theme, string> = { light: '#F4F6F5', dark: '#0A0D0C' };

export function buildPalette(theme: Theme, accentInput: string): Record<string, string> {
  const accent = isHexColor(accentInput) ? accentInput.toUpperCase() : DEFAULT_ACCENT;
  const accent2 = mix(accent, '#FFFFFF', 0.12);
  const light: Record<string, string> = {
    '--bg': BASE_BG.light, '--bg2': '#E9EDEB', '--ink': '#101412', '--mut': '#586260', '--glass': 'rgba(255,255,255,.66)', '--glass3': 'rgba(255,255,255,.92)',
    '--glassb': 'rgba(255,255,255,.8)', '--line': 'rgba(16,20,18,.08)', '--fill': 'rgba(16,20,18,.04)', '--fill2': 'rgba(16,20,18,.07)', '--bd': 'rgba(16,20,18,.22)',
    '--soft': 'rgba(255,255,255,.6)', '--tab': '#FFFFFF', '--sh': '0 12px 36px -20px rgba(16,24,20,.28)', '--bo': '.10',
    '--acc-text': mix(accent, '#000000', 0.5), '--acc-soft': rgba(accent, 0.11),
    '--ok': '#0F6B3E', '--okb': 'rgba(34,197,94,.16)', '--warn': '#8A4B00', '--warnb': 'rgba(245,158,11,.18)', '--bad': '#A12B2B', '--badb': 'rgba(239,68,68,.14)',
  };
  const dark: Record<string, string> = {
    '--bg': BASE_BG.dark, '--bg2': '#101412', '--ink': '#ECF0EE', '--mut': '#9BA6A1', '--glass': 'rgba(26,31,29,.58)', '--glass3': 'rgba(18,22,20,.92)',
    '--glassb': 'rgba(255,255,255,.1)', '--line': 'rgba(255,255,255,.09)', '--fill': 'rgba(255,255,255,.06)', '--fill2': 'rgba(255,255,255,.11)', '--bd': 'rgba(255,255,255,.22)',
    '--soft': 'rgba(255,255,255,.05)', '--tab': 'rgba(255,255,255,.14)', '--sh': '0 16px 50px -22px rgba(0,0,0,.75)', '--bo': '.07',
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
