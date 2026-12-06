import { isAllowedUrl, type Locale, type SiteDataPage } from '@app/shared';
import type { SectionContent } from './types';

/**
 * Lectura segura del contenido del cliente. Aunque el API ya lo valido, aqui nada se da por hecho: un valor con otra
 * forma se trata como vacio (nunca rompe la pagina ni se pinta tal cual).
 */
const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Texto { es, en? } en el idioma pedido; sin ingles cae al espanol. Cualquier otra forma da ''. */
export function text(value: unknown, locale: Locale): string {
  if (!isPlainObject(value)) return '';
  const wanted = value[locale];
  if (typeof wanted === 'string' && wanted.trim() !== '') return wanted;
  return typeof value.es === 'string' ? value.es : '';
}

/** Elementos de una lista (solo objetos; lo demas se descarta). */
export const items = (value: unknown): SectionContent[] => (Array.isArray(value) ? value.filter(isPlainObject) : []);

const INTERNAL_PATH = /^\/(?!\/)[^\s\\]*$/;
/** Ruta interna del sitio ("/contacto", "/en/about"); "//otro.com" y "/\otro" no cuentan. */
export const isInternalPath = (value: string): boolean => value.length <= 300 && INTERNAL_PATH.test(value);

/** Enlace permitido (https:, mailto:, tel:) o null. */
export const safeUrl = (value: unknown): string | null => (typeof value === 'string' && isAllowedUrl(value) ? value : null);

const IMAGE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Id de una imagen subida a la plataforma, o null. */
/** Anchos de las variantes publicas de una imagen (media): thumb, medium y hd. */
export const MEDIA_WIDTHS = { thumb: 300, medium: 800, hd: 1920 } as const;

/** URLs y srcset de una imagen de la plataforma: `<base>/media/<id>/<variante>.webp`. null si no hay id o servidor. */
export function mediaSources(base: string | null, id: unknown): { src: string; srcset: string } | null {
  const image = imageId(id);
  if (!image || !base) return null;
  const root = `${base.replace(/\/$/, '')}/media/${image}`;
  return { src: `${root}/medium.webp`, srcset: `${root}/thumb.webp ${MEDIA_WIDTHS.thumb}w, ${root}/medium.webp ${MEDIA_WIDTHS.medium}w, ${root}/hd.webp ${MEDIA_WIDTHS.hd}w` };
}

export const imageId = (value: unknown): string | null => (typeof value === 'string' && IMAGE_ID.test(value) ? value.toLowerCase() : null);

/** Numero dentro de lo que trae, o null. */
export const num = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);

/** Lector del contenido de cada seccion de la pagina por su key; una seccion sin guardar da {}. */
export function sectionReader(page: SiteDataPage): (key: string) => SectionContent {
  const map = new Map(page.sections.map((section) => [section.key, isPlainObject(section.content) ? section.content : {}]));
  return (key) => map.get(key) ?? {};
}

/** Numero de WhatsApp de un enlace https://wa.me/<numero> (lo que guarda el panel), o null. */
export function whatsappNumber(value: unknown): string | null {
  const url = safeUrl(value);
  const match = url ? /^https:\/\/wa\.me\/(\d{6,15})$/.exec(url) : null;
  return match ? match[1] : null;
}
