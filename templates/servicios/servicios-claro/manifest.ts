import type { TemplateManifest } from '@app/shared';

/**
 * Manifiesto de "servicios-claro" (categoria servicios). Es lo que lee el API (pnpm templates:sync) y el panel: paginas, secciones y
 * los campos que el emprendedor puede editar. Debe cumplir el contrato de su categoria (template:check lo revisa).
 */
const manifest: TemplateManifest = {
  id: 'servicios-claro',
  category: 'servicios',
  kind: 'site',
  name: { es: 'Claro', en: 'Clear' },
  description: {
    es: 'Para profesionales y freelancers: quién eres, qué ofreces y cómo contactarte.',
    en: 'For professionals and freelancers: who you are, what you offer and how to reach you.',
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
          key: 'destacados',
          label: { es: 'Lo que hago', en: 'What I do' },
          fields: {
            title: { type: 'text', max: 80 },
            intro: { type: 'text', max: 300 },
            items: {
              type: 'list',
              max: 6,
              fields: {
                title: { type: 'text', max: 80, required: true },
                text: { type: 'text', max: 300 },
                meta: { type: 'text', max: 40 },
                image: { type: 'image' },
                url: { type: 'url' },
              },
            },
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
      key: 'about',
      sections: [
        {
          key: 'historia',
          label: { es: 'Sobre mí', en: 'About me' },
          fields: {
            title: { type: 'text', max: 80 },
            body: { type: 'richtext', max: 3000 },
            image: { type: 'image' },
          },
        },
      ],
    },
    {
      key: 'servicios',
      sections: [
        {
          key: 'lista',
          label: { es: 'Servicios', en: 'Services' },
          fields: {
            title: { type: 'text', max: 80 },
            intro: { type: 'text', max: 300 },
            items: {
              type: 'list',
              max: 30,
              fields: {
                title: { type: 'text', max: 80, required: true },
                text: { type: 'text', max: 300 },
                meta: { type: 'text', max: 40 },
                image: { type: 'image' },
                url: { type: 'url' },
              },
            },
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
      key: 'portafolio',
      sections: [
        {
          key: 'trabajos',
          label: { es: 'Trabajos', en: 'Work' },
          fields: {
            title: { type: 'text', max: 80 },
            intro: { type: 'text', max: 300 },
            items: {
              type: 'list',
              max: 30,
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
