import type { TemplateManifest } from '@app/shared';

/**
 * Manifiestos de prueba (las plantillas reales llegan en la fase 2 en packages/templates). Dos de la categoria
 * "servicios" (para probar el cambio de plantilla conservando el contenido) y una de pago (minPlan "pro").
 */
const hero = {
  key: 'hero',
  label: { es: 'Portada', en: 'Hero' },
  fields: {
    title: { type: 'text', max: 80, required: true },
    subtitle: { type: 'text', max: 160 },
    cta: { type: 'url' },
    image: { type: 'image' },
  },
} as const;

const servicesList = {
  key: 'lista',
  label: { es: 'Servicios', en: 'Services' },
  fields: {
    items: { type: 'list', max: 3, fields: { name: { type: 'text', max: 60, required: true }, price: { type: 'number', min: 0, max: 1_000_000 } } },
  },
} as const;

const contact = {
  key: 'datos',
  label: { es: 'Contacto', en: 'Contact' },
  fields: { phone: { type: 'url' }, about: { type: 'richtext', max: 500 } },
} as const;

const servicePages = (extra: TemplateManifest['pages'] = []): TemplateManifest['pages'] => [
  { key: 'home', sections: [hero] },
  { key: 'about', sections: [contact] },
  { key: 'servicios', sections: [servicesList] },
  { key: 'contacto', sections: [contact] },
  ...extra,
];

export const SERVICIOS_A: TemplateManifest = {
  id: 'servicios-a',
  category: 'servicios',
  kind: 'site',
  name: { es: 'Servicios A', en: 'Services A' },
  description: { es: 'Plantilla de prueba', en: 'Test template' },
  minPlan: null,
  // Dos paginas opcionales: sirven para probar el limite de paginas del plan.
  pages: servicePages([
    { key: 'portafolio', sections: [hero] },
    { key: 'testimonios', sections: [hero] },
  ]),
};

export const SERVICIOS_B: TemplateManifest = {
  ...SERVICIOS_A,
  id: 'servicios-b',
  name: { es: 'Servicios B', en: 'Services B' },
  pages: servicePages(),
};

export const SERVICIOS_PRO: TemplateManifest = { ...SERVICIOS_B, id: 'servicios-pro', name: { es: 'Servicios Pro' }, minPlan: 'pro' };

/** Plantilla de tienda (categoria "tienda"): un sitio la elige con storeTemplateId para tener /tienda. */
export const TIENDA_A: TemplateManifest = {
  id: 'tienda-a',
  category: 'tienda',
  kind: 'store',
  name: { es: 'Tienda A', en: 'Store A' },
  description: { es: 'Tienda de prueba', en: 'Test store' },
  minPlan: null,
  pages: [
    { key: 'catalogo', sections: [hero] },
    { key: 'producto', sections: [hero] },
    { key: 'carrito', sections: [hero] },
  ],
};

export const TEMPLATE_FIXTURES: TemplateManifest[] = [SERVICIOS_A, SERVICIOS_B, SERVICIOS_PRO, TIENDA_A];
