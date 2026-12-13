/**
 * Clic en la vista previa -> campo que se edita. Los ids de los controles los pone SectionEditor:
 * `<seccion>-<campo>` y, dentro de una lista, `<seccion>-<lista>-<fila>-<campo>` (fila desde 0).
 */
export const blockKey = (pageKey: string, sectionKey: string) => `${pageKey}/${sectionKey}`;

/** Un campo es "titulo" o, en una lista, "items.2.title" (lista.fila.subcampo). */
const FIELD = /^[A-Za-z0-9_-]+(\.\d+\.[A-Za-z0-9_-]+)?$/;
const SECTION = /^[A-Za-z0-9_-]+$/;

/** El campo de primer nivel ("items.2.title" -> "items"): lo que resalta la vista rapida. */
export const topField = (field: string): string => field.split('.')[0] ?? '';

/**
 * Selector del control a enfocar: el campo suelto o, si es una lista sin fila ("items"), el primer campo de su primera fila;
 * con fila ("items.2.title") el control exacto.
 */
export const fieldSelector = (sectionKey: string, fieldKey: string) => {
  const id = `${sectionKey}-${fieldKey.replace(/\./g, '-')}`;
  return `[id="${id}"], [id^="${id}-"]`;
};

/** El campo marcado (data-field) mas cercano al punto donde se hizo clic; '' si fue en el fondo del bloque. */
export function fieldOf(target: EventTarget | null): string {
  const element = (target as Element | null)?.closest?.('[data-field]') ?? null;
  return element?.getAttribute('data-field') ?? '';
}

/** Lo que manda la plantilla real (preview-bridge.js) al hacer clic. Solo claves con forma valida: nada mas pasa al editor. */
export function parsePick(data: unknown): { section: string; field: string } | null {
  if (typeof data !== 'object' || data === null) return null;
  const message = data as Record<string, unknown>;
  if (message.type !== 'pick' || typeof message.section !== 'string' || !SECTION.test(message.section)) return null;
  const field = typeof message.field === 'string' ? message.field : '';
  if (field !== '' && !FIELD.test(field)) return null;
  return { section: message.section, field };
}
