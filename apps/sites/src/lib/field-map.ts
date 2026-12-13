import type { Locale, SiteDataPage } from '@app/shared';

/** Que campo del editor es un texto o una foto que se ve en la pagina. `field` es "titulo" o, en una lista, "items.2.title". */
export interface FieldHit {
  section: string;
  field: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const normalizeText = (value: string): string => value.replace(/\s+/g, ' ').trim();
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

function entryOf(value: unknown, locale: Locale): string | null {
  if (typeof value === 'string') return UUID.test(value) ? `img:${value.toLowerCase()}` : null;
  if (!isRecord(value)) return null;
  const text = value[locale] ?? value.es;
  return typeof text === 'string' && normalizeText(text) ? normalizeText(text) : null;
}

/**
 * Tabla "lo que se ve -> de donde sale" de una pagina (ya con los textos de ejemplo): el texto tal como se pinta, o
 * `img:<id>` para una foto. La vista previa del editor la usa para que un clic en la plantilla real abra su campo. Si dos
 * campos dicen lo mismo, gana el primero. No lleva nada que la pagina no muestre ya.
 */
export function fieldMap(page: SiteDataPage, locale: Locale): Record<string, FieldHit> {
  const map: Record<string, FieldHit> = {};
  const add = (value: unknown, section: string, field: string) => {
    const key = entryOf(value, locale);
    if (key && !(key in map)) map[key] = { section, field };
  };
  for (const section of page.sections) {
    for (const [key, value] of Object.entries(section.content)) {
      if (Array.isArray(value)) {
        value.forEach((row, index) => {
          if (isRecord(row)) for (const [sub, inner] of Object.entries(row)) add(inner, section.key, `${key}.${index}.${sub}`);
        });
      } else add(value, section.key, key);
    }
  }
  return map;
}
