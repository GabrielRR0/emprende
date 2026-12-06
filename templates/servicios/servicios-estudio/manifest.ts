import type { TemplateManifest } from '@app/shared';

/**
 * Manifiesto de "servicios-estudio" (categoria servicios). Es lo que lee el API (pnpm templates:sync) y el panel: paginas, secciones y
 * los campos que el emprendedor puede editar. Debe cumplir el contrato de su categoria (template:check lo revisa).
 */
const manifest: TemplateManifest = {
  id: 'servicios-estudio',
  category: 'servicios',
  kind: 'site',
  name: { es: 'Estudio', en: 'Studio' },
  description: {
    es: 'Para profesionales y estudios (marketing, diseño, consultoría): titular grande, cifras, servicios numerados, proceso y trabajos. Claro u oscuro, con el color de tu marca.',
    en: 'For professionals and studios (marketing, design, consulting): big headline, figures, numbered services, process and work. Light or dark, in your brand color.',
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
            eyebrow: { type: 'text', max: 50 },
            title: { type: 'text', max: 90, required: true },
            subtitle: { type: 'text', max: 220 },
            ctaLabel: { type: 'text', max: 40 },
            ctaUrl: { type: 'url' },
            cta2Label: { type: 'text', max: 40 },
            cta2Url: { type: 'url' },
            stats: { type: 'list', max: 3, fields: { value: { type: 'text', max: 12, required: true }, label: { type: 'text', max: 40 } } },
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
          key: 'proceso',
          label: { es: 'Cómo trabajo', en: 'How I work' },
          fields: {
            eyebrow: { type: 'text', max: 40 },
            title: { type: 'text', max: 80 },
            items: { type: 'list', max: 4, fields: { title: { type: 'text', max: 40, required: true }, text: { type: 'text', max: 160 } } },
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
