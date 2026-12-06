/**
 * Contrato de cada categoria de plantilla: que paginas DEBE tener toda plantilla de la categoria y cuales puede ofrecer.
 * Cambiar de plantilla dentro de la misma categoria conserva el contenido, porque las paginas coinciden.
 *   kind 'site'  = pagina del negocio (lo que elige el emprendedor al crear su sitio)
 *   kind 'store' = presentacion de la tienda (/tienda), con las islas de store-kit (fase 3)
 */
export const TEMPLATE_CATEGORIES = {
  servicios: { kind: 'site', requiredPages: ['home', 'about', 'servicios', 'contacto'], optionalPages: ['portafolio', 'testimonios'] },
  productos: { kind: 'site', requiredPages: ['home', 'about', 'contacto'], optionalPages: ['destacados', 'testimonios'] },
  portafolio: { kind: 'site', requiredPages: ['home', 'trabajos', 'contacto'], optionalPages: ['about', 'testimonios'] },
  local: { kind: 'site', requiredPages: ['home', 'menu', 'ubicacion', 'contacto'], optionalPages: ['about', 'galeria'] },
  tienda: { kind: 'store', requiredPages: ['catalogo', 'producto', 'carrito'], optionalPages: ['about', 'contacto'] },
} as const satisfies Record<string, { kind: 'site' | 'store'; requiredPages: readonly string[]; optionalPages: readonly string[] }>;

export type TemplateCategory = keyof typeof TEMPLATE_CATEGORIES;
export type TemplateKind = 'site' | 'store';

/** Categorias que puede elegir un emprendedor para su sitio (las de tienda se eligen aparte). */
export const SITE_CATEGORIES = (Object.keys(TEMPLATE_CATEGORIES) as TemplateCategory[]).filter((c) => TEMPLATE_CATEGORIES[c].kind === 'site');

export const isTemplateCategory = (value: unknown): value is TemplateCategory =>
  typeof value === 'string' && Object.hasOwn(TEMPLATE_CATEGORIES, value);
