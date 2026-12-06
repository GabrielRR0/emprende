import type { TemplateManifest } from '@app/shared';

/**
 * Manifiesto de "local-barrio" (categoria local). Es lo que lee el API (pnpm templates:sync) y el panel: paginas, secciones y
 * los campos que el emprendedor puede editar. Debe cumplir el contrato de su categoria (template:check lo revisa).
 */
const manifest: TemplateManifest = {
  id: 'local-barrio',
  category: 'local',
  kind: 'site',
  name: { es: 'Barrio', en: 'Neighborhood' },
  description: {
    es: 'Para negocios con local: carta o precios, dirección, horario y contacto.',
    en: 'For businesses with a venue: menu or prices, address, hours and contact.',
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
          label: { es: 'Lo más pedido', en: 'Most popular' },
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
      key: 'menu',
      sections: [
        {
          key: 'carta',
          label: { es: 'Carta', en: 'Menu' },
          fields: {
            title: { type: 'text', max: 80 },
            intro: { type: 'text', max: 300 },
            items: {
              type: 'list',
              max: 50,
              fields: {
                group: { type: 'text', max: 60 },
                name: { type: 'text', max: 80, required: true },
                description: { type: 'text', max: 200 },
                price: { type: 'text', max: 30 },
              },
            },
          },
        },
      ],
    },
    {
      key: 'ubicacion',
      sections: [
        {
          key: 'ubicacion',
          label: { es: 'Direccion y horario', en: 'Address and hours' },
          fields: {
            title: { type: 'text', max: 80 },
            address: { type: 'text', max: 200, required: true },
            reference: { type: 'text', max: 200 },
            hours: { type: 'text', max: 300 },
            mapUrl: { type: 'url' },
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
      key: 'galeria',
      sections: [
        {
          key: 'fotos',
          label: { es: 'Fotos', en: 'Photos' },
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
  ],
};

export default manifest;
