import type { Locale } from '../i18n/locales';

/**
 * Campos editables de una seccion, tal como los declara el manifiesto de la plantilla. El panel arma el formulario con
 * ellos y el API valida el contenido contra ellos (sectionContentProblems): nada que no este declarado se guarda.
 *   text      texto corto en es/en (max = caracteres)
 *   richtext  texto largo en es/en con markdown basico; solo _compartido/ui/RichText lo convierte (lista blanca)
 *   url       https:, mailto: o tel: (javascript:, data: y similares se rechazan)
 *   image     id de una imagen subida por `media` (fase 3); nunca una URL externa
 *   color     #rrggbb
 *   boolean, number
 *   list      lista de elementos con sus propios campos (sin listas dentro de listas)
 */
export type ScalarField =
  | { type: 'text'; max: number; required?: boolean }
  | { type: 'richtext'; max: number; required?: boolean }
  | { type: 'url'; required?: boolean }
  | { type: 'image'; required?: boolean }
  | { type: 'color'; required?: boolean }
  | { type: 'boolean' }
  | { type: 'number'; min: number; max: number; required?: boolean };

export type FieldSpec = ScalarField | { type: 'list'; max: number; fields: Record<string, ScalarField> };

/** Topes duros, sin importar lo que declare un manifiesto. */
export const FIELD_LIMITS = { textMax: 300, richtextMax: 5000, listMax: 50, fieldsPerSection: 30 } as const;

const ALLOWED_URL = /^(https:\/\/[^\s<>"']+|mailto:[^\s<>"']+@[^\s<>"']+|tel:\+?[0-9 ()-]{5,20})$/i;
const IMAGE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COLOR = /^#[0-9a-f]{6}$/i;
// Caracteres de control (salvo salto de linea y tab) y separadores invisibles que se usan para ocultar texto.
// eslint-disable-next-line no-control-regex
const HIDDEN_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/;

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const isAllowedUrl = (value: string): boolean => value.length <= 2000 && ALLOWED_URL.test(value);

/** Un texto en es/en: `es` obligatorio si el campo lo es; `en` solo si el sitio tiene ingles. */
export function localizedProblems(path: string, value: unknown, max: number, required: boolean, locales: readonly Locale[]): string[] {
  if (!isPlainObject(value)) return [`${path}: debe ser { es, en? }`];
  const problems: string[] = [];
  for (const key of Object.keys(value)) {
    if (key !== 'es' && key !== 'en') problems.push(`${path}: idioma "${key}" no existe`);
    else if (!locales.includes(key)) problems.push(`${path}: el sitio no tiene activado "${key}"`);
  }
  for (const locale of ['es', 'en'] as const) {
    const text = value[locale];
    if (text === undefined) continue;
    if (typeof text !== 'string') problems.push(`${path}.${locale}: debe ser texto`);
    else if (text.length > max) problems.push(`${path}.${locale}: maximo ${max} caracteres`);
    else if (HIDDEN_CHARS.test(text)) problems.push(`${path}.${locale}: tiene caracteres invisibles o de control`);
  }
  if (required && (typeof value.es !== 'string' || value.es.trim() === '')) problems.push(`${path}.es: es obligatorio`);
  return problems;
}

function scalarProblems(path: string, spec: ScalarField, value: unknown, locales: readonly Locale[]): string[] {
  const required = 'required' in spec && spec.required === true;
  if (value === undefined || value === null) return required ? [`${path}: es obligatorio`] : [];
  switch (spec.type) {
    case 'text':
    case 'richtext':
      return localizedProblems(path, value, spec.max, required, locales);
    case 'url':
      return typeof value === 'string' && isAllowedUrl(value) ? [] : [`${path}: solo enlaces https:, mailto: o tel:`];
    case 'image':
      return typeof value === 'string' && IMAGE_ID.test(value) ? [] : [`${path}: debe ser una imagen subida a la plataforma`];
    case 'color':
      return typeof value === 'string' && COLOR.test(value) ? [] : [`${path}: color #rrggbb`];
    case 'boolean':
      return typeof value === 'boolean' ? [] : [`${path}: debe ser true o false`];
    case 'number':
      return typeof value === 'number' && Number.isFinite(value) && value >= spec.min && value <= spec.max ? [] : [`${path}: numero entre ${spec.min} y ${spec.max}`];
  }
}

function objectProblems(path: string, fields: Record<string, FieldSpec>, value: unknown, locales: readonly Locale[]): string[] {
  if (!isPlainObject(value)) return [`${path || 'contenido'}: debe ser un objeto`];
  const problems: string[] = [];
  const at = (key: string) => (path ? `${path}.${key}` : key);
  for (const key of Object.keys(value)) {
    if (!Object.hasOwn(fields, key)) problems.push(`${at(key)}: campo no declarado por la plantilla`);
  }
  for (const [key, spec] of Object.entries(fields)) {
    const item = value[key];
    if (spec.type !== 'list') {
      problems.push(...scalarProblems(at(key), spec, item, locales));
      continue;
    }
    if (item === undefined || item === null) continue;
    if (!Array.isArray(item)) problems.push(`${at(key)}: debe ser una lista`);
    else if (item.length > spec.max) problems.push(`${at(key)}: maximo ${spec.max} elementos`);
    else item.forEach((entry, i) => problems.push(...objectProblems(`${at(key)}[${i}]`, spec.fields, entry, locales)));
  }
  return problems;
}

/** Problemas del contenido de una seccion frente a sus campos declarados (vacio = valido). */
export const sectionContentProblems = (fields: Record<string, FieldSpec>, content: unknown, locales: readonly Locale[]): string[] =>
  objectProblems('', fields, content, locales);

/** Ids de imagen que usa un contenido (campos `image`, tambien dentro de listas). Sirve para comprobar que son del sitio. */
export function imageIdsOf(fields: Record<string, FieldSpec>, content: unknown): string[] {
  if (!isPlainObject(content)) return [];
  const ids: string[] = [];
  for (const [key, spec] of Object.entries(fields)) {
    const value = content[key];
    if (spec.type === 'image' && typeof value === 'string') ids.push(value.toLowerCase());
    else if (spec.type === 'list' && Array.isArray(value)) value.forEach((entry) => ids.push(...imageIdsOf(spec.fields, entry)));
  }
  return [...new Set(ids)];
}
