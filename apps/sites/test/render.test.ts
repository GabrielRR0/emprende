import type { SiteData } from '@app/shared';
import { demoSite, getTemplate, listTemplates, type RegisteredTemplate } from '@app/templates/registry';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, describe, expect, it } from 'vitest';
import { renderContext } from '../src/lib/render-context';
import { DEMO_ITEM } from '../src/lib/store-demo';

/** Renderiza cada pagina de cada plantilla con su fixture, en cada idioma del fixture, como lo hace apps/sites. */
let container: AstroContainer;
beforeAll(async () => {
  container = await AstroContainer.create();
  // Las plantillas de tienda traen islas Vue: el contenedor necesita el mismo renderizador que usa astro.config.
  container.addServerRenderer({ name: '@astrojs/vue', renderer: (await import('@astrojs/vue/server.js')).default });
  container.addClientRenderer({ name: '@astrojs/vue', entrypoint: '@astrojs/vue/client.js' });
});

const render = (template: RegisteredTemplate, site: SiteData, pageKey: string, locale: 'es' | 'en' = 'es') => {
  const page = site.pages.find((p) => p.key === pageKey)!;
  const store = template.manifest.kind === 'store' ? { route: { locale, pageKey: pageKey as 'catalogo', itemSlug: null, orderToken: null }, item: pageKey === 'producto' ? DEMO_ITEM : null, turnstileSiteKey: null } : undefined;
  const ctx = renderContext({ site, template, page, locale, origin: 'https://demo.mitienda.site', mediaBaseUrl: null, platformUrl: 'https://mitienda.site', store });
  return container.renderToString(template.pages[pageKey] as never, { props: { site, page, ctx } });
};

const cases = listTemplates().flatMap((template) => {
  const site = demoSite(template)!;
  return site.locales.flatMap((locale) => site.pages.map((page) => [template.manifest.id, locale, page.key] as const));
});

describe('plantillas: cada pagina con su fixture', () => {
  it('hay 4 plantillas de sitio (una por categoria) y 2 de tienda', () => {
    expect(listTemplates().map((t) => t.manifest.category).sort()).toEqual(['local', 'portafolio', 'productos', 'servicios', 'tienda', 'tienda']);
  });

  it.each(cases)('%s (%s) %s', async (id, locale, pageKey) => {
    const template = getTemplate(id)!;
    const site = demoSite(template)!;
    const html = await render(template, site, pageKey, locale);
    expect(html).toContain(`<html lang="${locale}"`);
    expect(html).toContain('<main id="contenido">');
    expect(html).toContain(site.name.replace('&', '&amp;'));
    // Solo las plantillas de tienda llevan islas (su script de hidratacion); las de sitio, ningun <script>.
    if (template.manifest.kind === 'site') expect(html).not.toMatch(/<script\b/);
    expect(html).not.toMatch(/\sstyle="/);
    expect(html.replace(/<astro-island[^>]*>/g, '')).not.toMatch(/\son[a-z]+=/);
    // Ninguna clave de traduccion sin resolver (t() devuelve la clave si no la encuentra).
    expect(html).not.toMatch(/>(nav|ui|hero|footer|locale)\.[a-zA-Z]+</);
    // hreflang y selector de idioma solo si el sitio tiene ingles.
    if (site.locales.length > 1) expect(html).toContain('hreflang="x-default"');
    else expect(html).not.toContain('<link rel="alternate"');
    expect(html).toContain('<link rel="canonical"');
  });
});

describe('contenido malicioso del cliente', () => {
  const template = getTemplate('servicios-claro')!;
  const base = demoSite(template)!;
  const withHome = (content: Record<string, unknown>, extra: Partial<SiteData> = {}): SiteData => ({
    ...base,
    ...extra,
    pages: base.pages.map((p) => (p.key === 'home' ? { key: 'home', sections: [{ key: 'hero', content }] } : p)),
  });

  it('un <script> en un texto sale escapado y un enlace javascript: no se pinta como enlace', async () => {
    const html = await render(template, withHome({ title: { es: '<script>alert(1)</script>' }, ctaLabel: { es: 'Clic' }, ctaUrl: 'javascript:alert(1)' }), 'home');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).not.toContain('<script>alert(1)');
    expect(html).not.toContain('javascript:');
  });

  it('texto enriquecido: [x](javascript:...) queda como texto; **negrita** y enlaces https si', async () => {
    const about = template.pages.about;
    const site: SiteData = { ...base, pages: base.pages.map((p) => (p.key === 'about' ? { key: 'about', sections: [{ key: 'historia', content: { body: { es: '[malo](javascript:alert(1)) **bien** [web](https://ejemplo.com) <img src=x onerror=alert(1)>' } } }] } : p)) };
    const page = site.pages.find((p) => p.key === 'about')!;
    const ctx = renderContext({ site, template, page, locale: 'es', origin: 'https://demo.mitienda.site', mediaBaseUrl: null, platformUrl: 'https://mitienda.site' });
    const html = await container.renderToString(about as never, { props: { site, page, ctx } });
    expect(html).not.toContain('javascript:');
    expect(html).toContain('<strong>bien</strong>');
    expect(html).toMatch(/<a href="https:\/\/ejemplo\.com"[^>]*rel="noopener noreferrer nofollow ugc"/);
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
  });

  it('colores fuera de formato no entran a la hoja de estilos (se usan los de la plataforma)', async () => {
    const html = await render(template, withHome({ title: { es: 'Hola' } }, { theme: { primary: 'red;}body{display:none', accent: '#zzzzzz', font: 'comic' as never } }), 'home');
    expect(html).not.toContain('display:none');
    expect(html).toContain('--brand-primary:#1f6feb');
  });

  it('sin badge del plan no aparece el "hecho con"; con badge si', async () => {
    const con = await render(template, withHome({ title: { es: 'Hola' } }), 'home');
    const sin = await render(template, withHome({ title: { es: 'Hola' } }, { badge: false }), 'home');
    expect(con).toContain('ui-powered');
    expect(sin).not.toContain('ui-powered');
  });

  it('una seccion sin guardar no rompe la pagina: el hero usa el nombre del sitio', async () => {
    const html = await render(template, withHome({}), 'home');
    expect(html).toMatch(/<h1[^>]*>Valentina Soto · Marketing<\/h1>/);
  });
});

describe('plantillas de tienda', () => {
  const vitrina = getTemplate('tienda-vitrina')!;
  const site = demoSite(vitrina)!;

  it('la ficha del producto va en HTML (nombre, precio, descripcion) con la isla de agregar al carrito', async () => {
    const html = await render(vitrina, site, 'producto');
    expect(html).toContain('<h1 class="tpl-item__name"');
    expect(html).toContain('Producto de ejemplo');
    expect(html).toContain('12.990');
    expect(html).toContain('Así se ve la descripción');
    expect(html).toMatch(/<astro-island[^>]*component-url/);
    expect(html).toContain('<title>Producto de ejemplo | Mi tienda</title>');
  });

  it('el catalogo y el carrito llevan su isla hidratada al hacerse visibles', async () => {
    expect(await render(vitrina, site, 'catalogo')).toMatch(/client="visible"/);
    expect(await render(vitrina, site, 'carrito')).toMatch(/client="visible"/);
  });

  it('el seguimiento de un pedido no se indexa ni anuncia otros idiomas', async () => {
    const page = site.pages.find((p) => p.key === 'carrito')!;
    const token = 'a'.repeat(43);
    const ctx = renderContext({ site, template: vitrina, page, locale: 'es', origin: 'https://demo.mitienda.site', mediaBaseUrl: null, platformUrl: 'https://mitienda.site', store: { route: { locale: 'es', pageKey: 'carrito', itemSlug: null, orderToken: token }, item: null, turnstileSiteKey: null } });
    const html = await container.renderToString(vitrina.pages.carrito as never, { props: { site, page, ctx } });
    expect(html).toContain('name="robots" content="noindex, nofollow"');
    expect(html).not.toContain('<link rel="alternate"');
    expect(html).not.toContain('rel="canonical"');
    expect(html).toContain('Seguimiento de tu pedido');
  });

  it('un sitio con tienda suma "Tienda" al menu de sus paginas', () => {
    const page = site.pages[0]!;
    const withStore = renderContext({ site: { ...site, store: { templateId: 'tienda-vitrina', categories: [], featured: [], locations: [], deliveryZones: [] } }, template: vitrina, page, locale: 'es', origin: 'https://x.mitienda.site', mediaBaseUrl: null, platformUrl: 'https://mitienda.site' });
    expect(withStore.nav.at(-1)).toEqual({ key: 'tienda', href: '/tienda', current: false });
    const without = renderContext({ site: { ...site, store: null }, template: vitrina, page, locale: 'es', origin: 'https://x.mitienda.site', mediaBaseUrl: null, platformUrl: 'https://mitienda.site' });
    expect(without.nav.some((item) => item.key === 'tienda')).toBe(false);
  });
});
