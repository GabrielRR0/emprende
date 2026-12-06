import type { FieldSpec, Locale, ScalarField } from '@app/shared';

type Content = Record<string, unknown>;
const isObject = (value: unknown): value is Content => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Un valor "vacio" de un campo: no se guarda (la plantilla muestra su texto de ejemplo). */
function cleanScalar(spec: ScalarField, value: unknown, locales: readonly Locale[]): unknown {
  switch (spec.type) {
    case 'text':
    case 'richtext': {
      if (!isObject(value)) return undefined;
      const es = typeof value.es === 'string' ? value.es.trim() : '';
      // Un sitio solo en espanol no guarda ingles (el API lo rechaza): lo que quedo de antes se descarta al guardar.
      const en = locales.includes('en') && typeof value.en === 'string' ? value.en.trim() : '';
      if (!es && !en) return undefined;
      return { ...(es ? { es } : {}), ...(en ? { en } : {}) };
    }
    case 'url':
    case 'image':
    case 'color':
      return typeof value === 'string' && value.trim() ? value.trim() : undefined;
    case 'boolean':
      return typeof value === 'boolean' ? value : undefined;
    case 'number':
      return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
  }
}

/** Deja solo lo que hay que guardar: sin textos en blanco, sin filas de lista vacias, sin campos que la plantilla no declara. */
export function cleanContent(fields: Record<string, FieldSpec>, draft: Content, locales: readonly Locale[] = ['es', 'en']): Content {
  const out: Content = {};
  for (const [key, spec] of Object.entries(fields)) {
    if (spec.type !== 'list') {
      const value = cleanScalar(spec, draft[key], locales);
      if (value !== undefined) out[key] = value;
      continue;
    }
    const rows = Array.isArray(draft[key]) ? (draft[key] as unknown[]) : [];
    const items = rows
      .map((row) => cleanContent(spec.fields, isObject(row) ? row : {}, locales))
      .filter((row) => Object.keys(row).length > 0);
    if (items.length > 0) out[key] = items;
  }
  return out;
}

/** Campos obligatorios sin llenar (nombres de campo, con "lista.n.campo" para los de una lista). Se revisa sobre lo ya limpiado. */
export function missingRequired(fields: Record<string, FieldSpec>, clean: Content): string[] {
  const missing: string[] = [];
  for (const [key, spec] of Object.entries(fields)) {
    if (spec.type === 'list') {
      const rows = Array.isArray(clean[key]) ? (clean[key] as Content[]) : [];
      rows.forEach((row, index) => {
        for (const [subKey, sub] of Object.entries(spec.fields)) {
          if ('required' in sub && sub.required && row[subKey] === undefined) missing.push(`${key}.${index + 1}.${subKey}`);
        }
      });
    } else if ('required' in spec && spec.required && clean[key] === undefined && Object.keys(clean).length > 0) {
      missing.push(key);
    }
  }
  return missing;
}

/** "ctaLabel" -> "Cta label": respaldo cuando un campo no tiene nombre traducido. */
export const humanize = (key: string): string => {
  const words = key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};
