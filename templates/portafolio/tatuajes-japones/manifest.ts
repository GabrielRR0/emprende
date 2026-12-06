import type { TemplateManifest } from '@app/shared';

/**
 * Manifiesto de "tatuajes-japones" (categoria portafolio). Es lo que lee el API (pnpm templates:sync) y el panel: paginas, secciones y
 * los campos que el emprendedor puede editar. Debe cumplir el contrato de su categoria (template:check lo revisa).
 */
const manifest: TemplateManifest = {
  id: 'tatuajes-japones',
  category: 'portafolio',
  kind: 'site',
  name: { es: 'Tatuajes japonés', en: 'Japanese tattoo' },
  description: {
    es: 'Para tatuadores y estudios de estilo japonés (irezumi, tradicional, anime hardcore): estética de cine, sol rojo, kanji y portafolio en cuadrícula. Claro u oscuro, con el color de tu marca.',
    en: 'For Japanese-style tattoo artists and studios (irezumi, traditional, hardcore anime): cinematic look, red sun, kanji and a bento portfolio. Light or dark, in your brand color.',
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
            tags: { type: 'list', max: 3, fields: { text: { type: 'text', max: 30, required: true } } },
            seal: { type: 'text', max: 4 },
            vertical: { type: 'text', max: 12 },
            ctaLabel: { type: 'text', max: 40 },
            ctaUrl: { type: 'url' },
            cta2Label: { type: 'text', max: 40 },
            cta2Url: { type: 'url' },
            image: { type: 'image' },
          },
        },
        {
          key: 'cinta',
          label: { es: 'Cinta de avisos', en: 'Ticker strip' },
          fields: { items: { type: 'list', max: 6, fields: { text: { type: 'text', max: 40, required: true } } } },
        },
        {
          key: 'seleccion',
          label: { es: 'Selección de trabajos', en: 'Selected work' },
          fields: {
            title: { type: 'text', max: 80 },
            intro: { type: 'text', max: 300 },
            items: {
              type: 'list',
              max: 5,
              fields: {
                image: { type: 'image' },
                caption: { type: 'text', max: 100 },
                text: { type: 'text', max: 300 },
                url: { type: 'url' },
              },
            },
          },
        },
        {
          key: 'pasos',
          label: { es: 'Cómo reservar', en: 'How to book' },
          fields: {
            title: { type: 'text', max: 80 },
            items: { type: 'list', max: 4, fields: { title: { type: 'text', max: 40, required: true }, text: { type: 'text', max: 160 } } },
          },
        },
        {
          key: 'faq',
          label: { es: 'Preguntas frecuentes', en: 'FAQ' },
          fields: {
            title: { type: 'text', max: 80 },
            items: { type: 'list', max: 8, fields: { title: { type: 'text', max: 100, required: true }, text: { type: 'text', max: 300 } } },
          },
        },
        {
          key: 'cta',
          label: { es: 'Llamado a la accion', en: 'Call to action' },
          fields: {
            title: { type: 'text', max: 100 },
            text: { type: 'text', max: 220 },
            buttonLabel: { type: 'text', max: 40 },
            buttonUrl: { type: 'url' },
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
