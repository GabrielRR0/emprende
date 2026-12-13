import type { SiteData, SiteDataPage } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { jsonLdText, pageSeo } from '../_compartido/ui/seo';
import type { RenderContext } from '../_compartido/ui/types';

const ID = '3f2504e0-4f89-11d3-9a0c-0305e82c3301';
const site = { slug: 'yane', name: 'Yane', currency: 'CLP', store: null } as unknown as SiteData;
const home: SiteDataPage = { key: 'home', sections: [{ key: 'hero', content: { title: { es: 'Hola' }, image: ID } }] };
const ctx = (extra: Partial<RenderContext> = {}): RenderContext =>
  ({ locale: 'es', nav: [{ key: 'home', href: '/s/yane', current: true }], alternates: [], canonical: 'https://x.vercel.app/s/yane', mediaBaseUrl: 'https://img.x.com', t: (key: string) => key, ...extra }) as RenderContext;

describe('seo: datos estructurados y metas sociales', () => {
  it('la portada trae Organization + WebSite y la primera imagen subida para compartir', () => {
    const seo = pageSeo(site, home, ctx(), 'https://x.vercel.app');
    expect(seo.image).toBe(`https://img.x.com/media/${ID}/medium.webp`);
    expect(seo.jsonLd.map((block) => block['@type'])).toEqual(['Organization', 'WebSite']);
    expect(seo.jsonLd[0]).toMatchObject({ name: 'Yane', url: 'https://x.vercel.app/s/yane', image: seo.image });
  });

  it('con sedes es LocalBusiness con direccion y coordenadas; sin sedes no inventa direccion', () => {
    const withPlace = { ...site, store: { locations: [{ address: 'Av. 1', lat: -33.4, lng: -70.6, phone: '+56 9 1' }] } } as unknown as SiteData;
    const [business] = pageSeo(withPlace, home, ctx(), 'https://x.vercel.app').jsonLd;
    expect(business).toMatchObject({ '@type': 'LocalBusiness', address: { streetAddress: 'Av. 1' }, geo: { latitude: -33.4 }, telephone: '+56 9 1' });
    expect(pageSeo(site, home, ctx(), 'https://x.vercel.app').jsonLd[0]).not.toHaveProperty('address');
  });

  it('la ficha de producto agrega Product con precio en unidades mayores, moneda y stock', () => {
    const item = { name: { es: 'Torta' }, description: { es: 'Rica' }, price: 12990, available: false, image: ID, images: [ID] };
    const seo = pageSeo({ ...site, currency: 'USD' } as SiteData, { key: 'producto', sections: [] }, ctx({ store: { item } as RenderContext['store'], canonical: 'https://x.vercel.app/s/yane/tienda/producto/torta' }), 'https://x.vercel.app');
    const product = seo.jsonLd.find((block) => block['@type'] === 'Product');
    expect(product).toMatchObject({ name: 'Torta', offers: { price: '129.90', priceCurrency: 'USD', availability: 'https://schema.org/OutOfStock' } });
    expect(seo.jsonLd.some((block) => block['@type'] === 'WebSite')).toBe(false);
  });

  it('un producto sin precio ("consultar") no publica oferta', () => {
    const item = { name: { es: 'Torta' }, description: null, price: null, available: true, image: null, images: [] };
    const product = pageSeo(site, { key: 'producto', sections: [] }, ctx({ store: { item } as RenderContext['store'] }), 'https://x.vercel.app').jsonLd.find((block) => block['@type'] === 'Product');
    expect(product).not.toHaveProperty('offers');
  });

  it('un texto del cliente con </script> no puede cerrar la etiqueta del JSON-LD', () => {
    const text = jsonLdText({ name: '</script><script>alert(1)</script>' });
    expect(text).not.toContain('<');
    expect(JSON.parse(text).name).toBe('</script><script>alert(1)</script>');
  });
});
