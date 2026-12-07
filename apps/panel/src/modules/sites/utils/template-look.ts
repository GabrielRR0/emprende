import { isHexColor, onAccent } from '@/support/appearance';

/** Como se ve la vista previa de una plantilla: fondo, tintas, forma de botones y letra. El color de marca es el del sitio. */
export interface TemplateLook {
  bg: string;
  ink: string;
  mut: string;
  brand: string;
  brandInk: string;
  chipBg: string;
  chipInk: string;
  card: string;
  radius: string;
  pill: string;
  font: string;
  caps: 'none' | 'uppercase';
  image: string;
}

const SANS = "'Space Grotesk Variable', 'Inter Variable', system-ui, sans-serif";
const SERIF = 'Georgia, serif';
type Base = Omit<TemplateLook, 'brand' | 'brandInk' | 'chipBg' | 'chipInk'>;

const LIGHT: Base = { bg: '#ffffff', ink: '#17151f', mut: '#55525f', card: '#f4f3f7', radius: '16px', pill: '999px', font: SANS, caps: 'none', image: 'linear-gradient(135deg,#e5e3ee,#cfcbe0)' };
const DARK: Base = { bg: '#0f1115', ink: '#f4f5f7', mut: '#aab0bd', card: '#1a1d24', radius: '10px', pill: '10px', font: SANS, caps: 'uppercase', image: 'linear-gradient(135deg,#2b303b,#4b5160)' };

/** El "aire" de cada plantilla conocida; las demas usan el de su categoria (claro) o el de oscuro si su id lo dice. */
const BY_TEMPLATE: Record<string, Partial<Base> & { dark?: boolean }> = {
  'productos-regalos': { bg: '#fff7fa', ink: '#2a1220', mut: '#5c3347', card: '#fde9f1', radius: '18px', image: 'linear-gradient(135deg,#f9a8c9,#fcd9a8)' },
  'tienda-regalos': { bg: '#fff7fa', ink: '#2a1220', mut: '#5c3347', card: '#fde9f1', radius: '18px', image: 'linear-gradient(135deg,#f9a8c9,#fcd9a8)' },
  'productos-belleza': { bg: '#f5ede0', ink: '#2b211a', mut: '#5e5145', card: '#fbf7f0', radius: '24px', image: 'linear-gradient(160deg,#ebd5bd,#d9bc9b)' },
  'tienda-belleza': { bg: '#f5ede0', ink: '#2b211a', mut: '#5e5145', card: '#fbf7f0', radius: '24px', image: 'linear-gradient(160deg,#ebd5bd,#d9bc9b)' },
  'servicios-estudio': { dark: true },
  'tatuajes-kawaii': { bg: '#fff5fb', ink: '#2b1233', mut: '#6a4577', card: '#fde4f4', radius: '22px', image: 'linear-gradient(135deg,#ffc2e6,#c9b6ff)' },
  'tatuajes-japones': { dark: true, bg: '#120d0d', ink: '#f6ede4', mut: '#cbb9a8', card: '#1d1414', radius: '2px', pill: '2px', font: SERIF, image: 'linear-gradient(135deg,#3a1218,#0c0707)' },
};

/** Mezcla `a` con `b` (t de 0 a 1): para los fondos suaves del color de marca. */
const blend = (a: string, b: string, t: number) => {
  const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  const part = (i: number) => Math.round(channel(a, i) * (1 - t) + channel(b, i) * t).toString(16).padStart(2, '0');
  return `#${part(0)}${part(1)}${part(2)}`;
};

export function templateLook(templateId: string, brandInput: string): TemplateLook {
  const brand = isHexColor(brandInput) ? brandInput : '#7c3aed';
  const known = BY_TEMPLATE[templateId] ?? {};
  const { dark, ...own } = known;
  const base: Base = { ...(dark ? DARK : LIGHT), ...own };
  const isDark = dark === true;
  return {
    ...base,
    brand,
    brandInk: onAccent(brand),
    chipBg: blend(base.bg, brand, isDark ? 0.22 : 0.14),
    // La tinta de la etiqueta es la del texto de la plantilla: se lee sobre cualquier color de marca.
    chipInk: base.ink,
  };
}
