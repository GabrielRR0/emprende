import type { LocalizedText } from '../i18n/locales';
import { isTemplateCategory, TEMPLATE_CATEGORIES, type TemplateCategory, type TemplateKind } from './categories';
import { FIELD_LIMITS, type FieldSpec, type ScalarField } from './fields';

/** Una seccion editable de una pagina. */
export interface TemplateSection {
  key: string;
  label: LocalizedText;
  fields: Record<string, FieldSpec>;
}

export interface TemplatePage {
  key: string;
  sections: TemplateSection[];
}

/**
 * Manifiesto de una plantilla (`packages/templates/<categoria>/<id>/manifest.ts`). Es lo unico que el API sabe de una
 * plantilla: lo carga `pnpm templates:sync` y con el valida el contenido que guarda cada sitio.
 */
export interface TemplateManifest {
  id: string;
  category: TemplateCategory;
  kind: TemplateKind;
  name: LocalizedText;
  description: LocalizedText;
  /** Plan minimo para usarla (codigo del plan). null o ausente = gratis (lo normal). */
  minPlan?: string | null;
  pages: TemplatePage[];
}

const KEY = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const FIELD_KEY = /^[a-z][a-zA-Z0-9]{0,39}$/;
const MAX_PAGES = 20;
/** Igual al tamano de las columnas SitePage.key y SiteSection.key/pageKey (VarChar(40)). */
const MAX_KEY = 40;
const MAX_SECTIONS = 30;

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const textOk = (value: unknown): boolean =>
  isPlainObject(value) && typeof value.es === 'string' && value.es.trim() !== '' && (value.en === undefined || typeof value.en === 'string');

function scalarSpecProblems(path: string, spec: unknown): string[] {
  if (!isPlainObject(spec)) return [`${path}: definicion invalida`];
  switch (spec.type) {
    case 'text':
      return Number.isInteger(spec.max) && (spec.max as number) > 0 && (spec.max as number) <= FIELD_LIMITS.textMax ? [] : [`${path}: max entre 1 y ${FIELD_LIMITS.textMax}`];
    case 'richtext':
      return Number.isInteger(spec.max) && (spec.max as number) > 0 && (spec.max as number) <= FIELD_LIMITS.richtextMax ? [] : [`${path}: max entre 1 y ${FIELD_LIMITS.richtextMax}`];
    case 'number':
      return typeof spec.min === 'number' && typeof spec.max === 'number' && spec.min <= spec.max ? [] : [`${path}: number necesita min <= max`];
    case 'url':
    case 'image':
    case 'color':
    case 'boolean':
      return [];
    default:
      return [`${path}: tipo "${String(spec.type)}" no existe`];
  }
}

function fieldsProblems(path: string, fields: unknown, allowList: boolean): string[] {
  if (!isPlainObject(fields)) return [`${path}: fields debe ser un objeto`];
  const entries = Object.entries(fields);
  const problems: string[] = [];
  if (entries.length === 0) problems.push(`${path}: sin campos`);
  if (entries.length > FIELD_LIMITS.fieldsPerSection) problems.push(`${path}: maximo ${FIELD_LIMITS.fieldsPerSection} campos`);
  for (const [key, spec] of entries) {
    const at = `${path}.${key}`;
    if (!FIELD_KEY.test(key)) problems.push(`${at}: nombre de campo invalido (camelCase, empieza con letra)`);
    if (isPlainObject(spec) && spec.type === 'list') {
      if (!allowList) problems.push(`${at}: no se permiten listas dentro de listas`);
      else if (!(Number.isInteger(spec.max) && (spec.max as number) > 0 && (spec.max as number) <= FIELD_LIMITS.listMax)) problems.push(`${at}: max entre 1 y ${FIELD_LIMITS.listMax}`);
      problems.push(...fieldsProblems(at, spec.fields, false));
    } else {
      problems.push(...scalarSpecProblems(at, spec as ScalarField));
    }
  }
  return problems;
}

/** Problemas de un manifiesto (vacio = valido): forma, claves, campos y el contrato de su categoria. */
export function manifestProblems(input: unknown): string[] {
  if (!isPlainObject(input)) return ['El manifiesto debe ser un objeto'];
  const m = input;
  const id = typeof m.id === 'string' ? m.id : '?';
  const problems: string[] = [];
  const add = (text: string) => problems.push(`${id}: ${text}`);

  if (typeof m.id !== 'string' || !KEY.test(m.id) || m.id.length > 60) add('id invalido (minusculas, numeros y guiones; hasta 60)');
  if (!isTemplateCategory(m.category)) {
    add(`categoria "${String(m.category)}" no existe`);
    return problems;
  }
  const contract = TEMPLATE_CATEGORIES[m.category];
  if (m.kind !== contract.kind) add(`kind debe ser "${contract.kind}" en la categoria ${m.category}`);
  if (!textOk(m.name)) add('name necesita { es, en? }');
  if (!textOk(m.description)) add('description necesita { es, en? }');
  if (m.minPlan !== undefined && m.minPlan !== null && (typeof m.minPlan !== 'string' || !KEY.test(m.minPlan))) add('minPlan debe ser el codigo de un plan o null');
  if (!Array.isArray(m.pages) || m.pages.length === 0 || m.pages.length > MAX_PAGES) {
    add(`pages debe tener entre 1 y ${MAX_PAGES} paginas`);
    return problems;
  }

  const allowed: readonly string[] = [...contract.requiredPages, ...contract.optionalPages];
  const seenPages = new Set<string>();
  for (const page of m.pages as unknown[]) {
    if (!isPlainObject(page) || typeof page.key !== 'string') {
      add('pagina sin key');
      continue;
    }
    if (seenPages.has(page.key)) add(`pagina "${page.key}" repetida`);
    seenPages.add(page.key);
    if (!allowed.includes(page.key)) add(`la categoria ${m.category} no tiene la pagina "${page.key}"`);
    if (!Array.isArray(page.sections) || page.sections.length === 0 || page.sections.length > MAX_SECTIONS) {
      add(`pagina ${page.key}: entre 1 y ${MAX_SECTIONS} secciones`);
      continue;
    }
    const seenSections = new Set<string>();
    for (const section of page.sections as unknown[]) {
      if (!isPlainObject(section) || typeof section.key !== 'string' || !KEY.test(section.key) || section.key.length > MAX_KEY) {
        add(`pagina ${page.key}: seccion con key invalida (minusculas, numeros y guiones; hasta ${MAX_KEY})`);
        continue;
      }
      if (seenSections.has(section.key)) add(`pagina ${page.key}: seccion "${section.key}" repetida`);
      seenSections.add(section.key);
      if (!textOk(section.label)) add(`${page.key}/${section.key}: label necesita { es, en? }`);
      problems.push(...fieldsProblems(`${page.key}/${section.key}`, section.fields, true).map((p) => `${id}: ${p}`));
    }
  }
  for (const required of contract.requiredPages) {
    if (!seenPages.has(required)) add(`falta la pagina obligatoria "${required}" de la categoria ${m.category}`);
  }
  return problems;
}
