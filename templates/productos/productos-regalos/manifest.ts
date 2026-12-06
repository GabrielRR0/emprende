import type { TemplateManifest } from '@app/shared';

/**
 * Manifiesto de "productos-regalos" (categoria productos). Es lo que lee el API (pnpm templates:sync) y el panel: paginas, secciones y
 * los campos que el emprendedor puede editar. Debe cumplir el contrato de su categoria (template:check lo revisa).
 */
const manifest: TemplateManifest = {
  id: 'productos-regalos',
  category: 'productos',
  kind: 'site',
  name: { es: 'Regalos y fotos', en: 'Gifts & photos' },
  description: {
    es: 'Para arreglos, regalos personalizados y fotos: portada con ramo, categorías, destacados y pedido por WhatsApp. Claro u oscuro, con el color de tu marca.',
    en: 'For bouquets, custom gifts and photos: hero, categories, featured items and WhatsApp orders. Light or dark, in your brand color.',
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
            ctaLabel: { type: 'text', max: 40 },
            ctaUrl: { type: 'url' },
            cta2Label: { type: 'text', max: 40 },
            cta2Url: { type: 'url' },
            badge: { type: 'text', max: 40 },
            image: { type: 'image' },
          },
        },
        {
          key: 'categorias',
          label: { es: 'Categorías', en: 'Categories' },
          fields: {
            eyebrow: { type: 'text', max: 40 },
            title: { type: 'text', max: 80 },
            items: {
              type: 'list',
              max: 4,
              fields: { title: { type: 'text', max: 50, required: true }, text: { type: 'text', max: 160 }, url: { type: 'url' } },
            },
          },
        },
        {
          key: 'destacados',
          label: { es: 'Productos destacados', en: 'Featured products' },
          fields: {
            title: { type: 'text', max: 80 },
            intro: { type: 'text', max: 300 },
            items: {
              type: 'list',
              max: 8,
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
          key: 'fotos',
          label: { es: 'Fotos personalizadas', en: 'Custom photos' },
          fields: {
            eyebrow: { type: 'text', max: 40 },
            title: { type: 'text', max: 90 },
            items: { type: 'list', max: 5, fields: { text: { type: 'text', max: 80, required: true } } },
            ctaLabel: { type: 'text', max: 40 },
            ctaUrl: { type: 'url' },
            image: { type: 'image' },
          },
        },
        {
          key: 'pasos',
          label: { es: 'Cómo pedir', en: 'How to order' },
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
          label: { es: 'Nuestra historia', en: 'Our story' },
          fields: {
            title: { type: 'text', max: 80 },
            body: { type: 'richtext', max: 3000 },
            image: { type: 'image' },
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
      key: 'destacados',
      sections: [
        {
          key: 'productos',
          label: { es: 'Productos', en: 'Products' },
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
