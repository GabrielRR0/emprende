import type { TemplateManifest } from '@app/shared';

/**
 * Manifiesto de "portafolio-galeria" (categoria portafolio). Es lo que lee el API (pnpm templates:sync) y el panel: paginas, secciones y
 * los campos que el emprendedor puede editar. Debe cumplir el contrato de su categoria (template:check lo revisa).
 */
const manifest: TemplateManifest = {
  id: 'portafolio-galeria',
  category: 'portafolio',
  kind: 'site',
  name: { es: 'Galería', en: 'Gallery' },
  description: {
    es: 'Para mostrar tu trabajo: fotos grandes, pocas palabras y contacto.',
    en: 'To show your work: big photos, few words and contact.',
  },
  minPlan: null,
  pages: [
    {
      key: 'home',
      sections: [
        {
          key: 'hero',
          label: { es: 'Portada', en: 'Hero' },
          fields: {
            title: { type: 'text', max: 90, required: true },
            subtitle: { type: 'text', max: 220 },
            ctaLabel: { type: 'text', max: 40 },
            ctaUrl: { type: 'url' },
            image: { type: 'image' },
          },
        },
        {
          key: 'seleccion',
          label: { es: 'Selección de trabajos', en: 'Selected work' },
          fields: {
            title: { type: 'text', max: 80 },
            intro: { type: 'text', max: 300 },
            items: {
              type: 'list',
              max: 9,
              fields: {
                image: { type: 'image' },
                caption: { type: 'text', max: 100 },
                text: { type: 'text', max: 300 },
                url: { type: 'url' },
              },
            },
          },
        },
      ],
    },
    {
      key: 'trabajos',
      sections: [
        {
          key: 'galeria',
          label: { es: 'Galería', en: 'Gallery' },
          fields: {
            title: { type: 'text', max: 80 },
            intro: { type: 'text', max: 300 },
            items: {
              type: 'list',
              max: 50,
              fields: {
                image: { type: 'image' },
                caption: { type: 'text', max: 100 },
                text: { type: 'text', max: 300 },
                url: { type: 'url' },
              },
            },
          },
        },
      ],
    },
    {
      key: 'contacto',
      sections: [
        {
          key: 'contacto',
          label: { es: 'Datos de contacto', en: 'Contact details' },
          fields: {
            title: { type: 'text', max: 80 },
            intro: { type: 'text', max: 300 },
            email: { type: 'url' },
            phone: { type: 'url' },
            whatsapp: { type: 'url' },
            address: { type: 'text', max: 200 },
            hours: { type: 'text', max: 300 },
          },
        },
      ],
    },
    {
      key: 'about',
      sections: [
        {
          key: 'perfil',
          label: { es: 'Perfil', en: 'Profile' },
          fields: {
            title: { type: 'text', max: 80 },
            body: { type: 'richtext', max: 3000 },
            image: { type: 'image' },
          },
        },
      ],
    },
    {
      key: 'testimonios',
      sections: [
        {
          key: 'testimonios',
          label: { es: 'Testimonios', en: 'Testimonials' },
          fields: {
            title: { type: 'text', max: 80 },
            items: {
              type: 'list',
              max: 20,
              fields: {
                quote: { type: 'text', max: 300, required: true },
                author: { type: 'text', max: 80, required: true },
                role: { type: 'text', max: 80 },
              },
            },
          },
        },
      ],
    },
  ],
};

export default manifest;
