import { TEMPLATE_CATEGORIES, type FieldSpec, type LocalizedText, type TemplateCategory, type TemplatePage } from '@app/shared';

/** Una pagina del sitio segun su plantilla: obligatoria (siempre activa) u opcional (activa si el dueno la encendio). */
export interface PageLayout {
  key: string;
  required: boolean;
  enabled: boolean;
  sections: Array<{ key: string; label: LocalizedText; fields: Record<string, FieldSpec> }>;
}

/**
 * Paginas del sitio, en el orden del manifiesto. Las obligatorias de la categoria siempre estan; las opcionales solo si
 * el dueno las activo (`enabledOptional`). Una pagina que la plantilla no tiene no aparece aunque este guardada.
 */
export function pageLayout(category: TemplateCategory, templatePages: TemplatePage[], enabledOptional: ReadonlySet<string>): PageLayout[] {
  const required: readonly string[] = TEMPLATE_CATEGORIES[category].requiredPages;
  return templatePages.map((page) => {
    const isRequired = required.includes(page.key);
    return { key: page.key, required: isRequired, enabled: isRequired || enabledOptional.has(page.key), sections: page.sections };
  });
}

/** Cuantas paginas cuentan para el limite del plan: las activas de la plantilla actual (obligatorias + opcionales encendidas). */
export const enabledPageCount = (layout: PageLayout[]): number => layout.filter((page) => page.enabled).length;
