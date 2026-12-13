import type { TemplateManifest } from '@app/shared';

/**
 * Manifiesto de "productos-belleza" (categoria productos): belleza, joyas y accesorios en crema, con una portada larga
 * pensada para generar confianza. Es lo que lee el API (pnpm templates:sync) y el panel; template:check lo revisa.
 */
const item = { title: { type: 'text', max: 80, required: true }, text: { type: 'text', max: 300 }, meta: { type: 'text', max: 40 }, image: { type: 'image' }, url: { type: 'url' } } as const;

const manifest: TemplateManifest = {
  id: 'productos-belleza',
  category: 'productos',
  kind: 'site',
  name: { es: 'Belleza y accesorios', en: 'Beauty & accessories' },
  description: {
    es: 'Para tiendas de maquillaje, joyas, relojes, gorras y cuidado de piel: crema elegante, marcas, destacados y una portada larga que genera confianza. Claro u oscuro.',
    en: 'For makeup, jewelry, watches, caps and skincare shops: elegant cream, brands, featured items and a long home page that builds trust. Light or dark.',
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
            eyebrow: { type: 'text', max: 40 },
            title: { type: 'text', max: 90, required: true },
            titleAccent: { type: 'text', max: 40 },
            subtitle: { type: 'text', max: 260 },
            tags: { type: 'list', max: 3, fields: { text: { type: 'text', max: 30, required: true } } },
            ctaLabel: { type: 'text', max: 40 },
            ctaUrl: { type: 'url' },
            cta2Label: { type: 'text', max: 40 },
            cta2Url: { type: 'url' },
            image: { type: 'image' },
            image2: { type: 'image' },
            image3: { type: 'image' },
          },
        },
        {
          key: 'marcas',
          label: { es: 'Marcas', en: 'Brands' },
          fields: { eyebrow: { type: 'text', max: 60 }, items: { type: 'list', max: 12, fields: { name: { type: 'text', max: 30, required: true } } } },
        },
        {
          key: 'categorias',
          label: { es: 'Categorías', en: 'Categories' },
          fields: {
            eyebrow: { type: 'text', max: 40 },
            title: { type: 'text', max: 80 },
            items: { type: 'list', max: 6, fields: { title: { type: 'text', max: 50, required: true }, text: { type: 'text', max: 160 }, url: { type: 'url' }, image: { type: 'image' } } },
          },
        },
        {
          key: 'destacados',
          label: { es: 'Productos destacados', en: 'Featured products' },
          fields: { eyebrow: { type: 'text', max: 40 }, title: { type: 'text', max: 80 }, intro: { type: 'text', max: 300 }, items: { type: 'list', max: 8, fields: item } },
        },
        {
          key: 'confianza',
          label: { es: 'Por qué comprar con nosotros', en: 'Why buy from us' },
          fields: {
            eyebrow: { type: 'text', max: 60 },
            title: { type: 'text', max: 120 },
            intro: { type: 'text', max: 300 },
            items: { type: 'list', max: 4, fields: { title: { type: 'text', max: 40, required: true }, text: { type: 'text', max: 200 } } },
            stats: { type: 'list', max: 4, fields: { value: { type: 'text', max: 12, required: true }, label: { type: 'text', max: 40 } } },
          },
        },
        {
          key: 'nosotros',
          label: { es: 'Nuestra historia', en: 'Our story' },
          fields: {
            eyebrow: { type: 'text', max: 40 },
            title: { type: 'text', max: 140 },
            body: { type: 'richtext', max: 3000 },
            author: { type: 'text', max: 60 },
            role: { type: 'text', max: 60 },
            image: { type: 'image' },
          },
        },
        {
          key: 'pasos',
          label: { es: 'Cómo comprar', en: 'How to buy' },
          fields: {
            eyebrow: { type: 'text', max: 40 },
            title: { type: 'text', max: 80 },
            items: { type: 'list', max: 4, fields: { title: { type: 'text', max: 40, required: true }, text: { type: 'text', max: 160 } } },
          },
        },
        {
          key: 'asesoria',
          label: { es: 'Asesoría personalizada', en: 'Personal advice' },
          fields: {
            eyebrow: { type: 'text', max: 40 },
            title: { type: 'text', max: 100 },
            text: { type: 'text', max: 300 },
            items: { type: 'list', max: 5, fields: { text: { type: 'text', max: 120, required: true } } },
            buttonLabel: { type: 'text', max: 40 },
            buttonUrl: { type: 'url' },
          },
        },
        {
          key: 'opiniones',
          label: { es: 'Opiniones de clientes', en: 'Customer reviews' },
          fields: {
            eyebrow: { type: 'text', max: 60 },
            title: { type: 'text', max: 80 },
            items: { type: 'list', max: 6, fields: { quote: { type: 'text', max: 300, required: true }, author: { type: 'text', max: 80, required: true }, role: { type: 'text', max: 80 } } },
          },
        },
        {
          key: 'pagos',
          label: { es: 'Pagos y cambios', en: 'Payments and returns' },
          fields: {
            title: { type: 'text', max: 60 },
            text: { type: 'text', max: 300 },
            items: { type: 'list', max: 8, fields: { text: { type: 'text', max: 40, required: true } } },
            policyTitle: { type: 'text', max: 60 },
            policyText: { type: 'text', max: 300 },
          },
        },
        {
          key: 'faq',
          label: { es: 'Preguntas frecuentes', en: 'FAQ' },
          fields: { title: { type: 'text', max: 80 }, items: { type: 'list', max: 8, fields: { q: { type: 'text', max: 120, required: true }, a: { type: 'text', max: 300 } } } },
        },
        {
          key: 'ubicacion',
          label: { es: 'Visítanos', en: 'Visit us' },
          fields: {
            eyebrow: { type: 'text', max: 40 },
            title: { type: 'text', max: 100 },
            address: { type: 'text', max: 200 },
            reference: { type: 'text', max: 200 },
            hours: { type: 'text', max: 300 },
            mapUrl: { type: 'url' },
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
          fields: { title: { type: 'text', max: 80 }, body: { type: 'richtext', max: 3000 }, image: { type: 'image' } },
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
            instagram: { type: 'text', max: 40 },
            tagline: { type: 'text', max: 160 },
            announcement: { type: 'text', max: 120 },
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
          fields: { title: { type: 'text', max: 80 }, intro: { type: 'text', max: 300 }, items: { type: 'list', max: 30, fields: item } },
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
            items: { type: 'list', max: 20, fields: { quote: { type: 'text', max: 300, required: true }, author: { type: 'text', max: 80, required: true }, role: { type: 'text', max: 80 } } },
          },
        },
      ],
    },
  ],
};

export default manifest;
