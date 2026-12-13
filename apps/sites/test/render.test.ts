import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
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

/** Los <script> que se EJECUTAN: el JSON-LD (type=application/ld+json) son datos para buscadores, no codigo. */
const codeScripts = (html: string) => html.match(/<script\b(?![^>]*application\/ld\+json)/g) ?? [];

describe('plantillas: cada pagina con su fixture', () => {
  it('hay 9 plantillas de sitio y 4 de tienda', () => {
    expect(listTemplates().map((t) => t.manifest.category).sort()).toEqual(['local', 'portafolio', 'portafolio', 'portafolio', 'productos', 'productos', 'productos', 'servicios', 'servicios', 'tienda', 'tienda', 'tienda', 'tienda']);
  });

  it.each(cases)('%s (%s) %s', async (id, locale, pageKey) => {
    const template = getTemplate(id)!;
    const site = demoSite(template)!;
    const html = await render(template, site, pageKey, locale);
    expect(html).toContain(`<html lang="${locale}"`);
    expect(html).toContain('<main id="contenido">');
    expect(html).toContain(site.name.replace('&', '&amp;'));
    // Solo las plantillas de tienda llevan islas (su script de hidratacion); las de sitio, como mucho el script en linea que
    // recuerda la eleccion claro/oscuro de la visita.
    if (template.manifest.kind === 'site') {
      expect(html).not.toMatch(/<script\b[^>]*\bsrc=/);
      expect(codeScripts(html)).toHaveLength(1);
      expect(html).toContain("localStorage.getItem(k)");
    }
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

describe('plantillas "regalos": claro/oscuro y color de la marca', () => {
  const rendered = async (id: string, pageKey: string, tweak?: (site: SiteData) => SiteData) => {
    const template = getTemplate(id)!;
    return render(template, tweak ? tweak(demoSite(template)!) : demoSite(template)!, pageKey);
  };

  it('llevan el boton claro/oscuro (casilla con su etiqueta) y, como unico script, el que recuerda la eleccion de la visita', async () => {
    for (const [id, page] of [['productos-regalos', 'home'], ['tienda-regalos', 'catalogo'], ['servicios-estudio', 'home'], ['tatuajes-kawaii', 'home'], ['tatuajes-japones', 'home']] as const) {
      const html = await rendered(id, page);
      expect(html).toContain('id="tpl-mode"');
      expect(html).toContain('aria-label="Cambiar entre modo claro y oscuro"');
      if (id === 'productos-regalos') expect(codeScripts(html)).toHaveLength(1);
    }
  });

  it('si el dueno fija el modo claro u oscuro no hay boton visible, ni script, y el esquema queda fijo', async () => {
    for (const mode of ['light', 'dark'] as const) {
      const html = await rendered('productos-regalos', 'home', (site) => ({ ...site, theme: { ...site.theme, mode } }));
      expect(codeScripts(html)).toHaveLength(0);
      expect(html).toContain(`color-scheme:${mode}!important`);
      expect(html).toContain('.tpl-toggle,.tpl-mode{display:none!important}');
    }
  });

  it('con ambos modos la eleccion guardada de la visita se aplica sobre el sistema', async () => {
    const html = await rendered('productos-regalos', 'home');
    expect(html).toContain(":root[data-theme=dark]");
    expect(html).not.toContain('.tpl-toggle,.tpl-mode{display:none!important}');
  });

  it('el color que elige el administrador es el de la hoja (--brand-primary), y uno invalido no entra', async () => {
    const mine = await rendered('productos-regalos', 'home', (site) => ({ ...site, theme: { ...site.theme, primary: '#0e7490' } }));
    expect(mine).toContain('--brand-primary:#0e7490');
    const bad = await rendered('productos-regalos', 'home', (site) => ({ ...site, theme: { ...site.theme, primary: 'red;} body{display:none' } }));
    expect(bad).not.toContain('display:none');
  });

  it('el color de los enlaces no pisa el de los botones ni la bajada del bloque de color (se leian mal)', () => {
    for (const file of ['productos/productos-regalos/theme.css', 'tienda/tienda-regalos/theme.css', 'servicios/servicios-estudio/theme.css', 'portafolio/tatuajes-kawaii/theme.css', 'portafolio/tatuajes-japones/theme.css']) {
      const css = readFileSync(resolve(__dirname, '../../../templates', file), 'utf8');
      expect(css, file).toMatch(/ a:not\(\.ui-button\) ?\{ ?color:/);
      expect(css, file).not.toMatch(/\.tpl-[a-z-]+ a \{ color:/);
      if (!file.startsWith('tienda/') && !file.startsWith('portafolio/')) expect(css, file).toContain('.ui-section:not(.ui-section--brand) .ui-section__intro');
    }
  });

  it('la portada sin foto pinta el ramo ilustrado; con foto subida, la foto', async () => {
    expect(await rendered('productos-regalos', 'home')).toContain('class="tpl-bouquet"');
    const withPhoto = await rendered('productos-regalos', 'home', (site) => ({
      ...site,
      pages: site.pages.map((page) => (page.key !== 'home' ? page : { ...page, sections: page.sections.map((sec) => (sec.key === 'hero' ? { ...sec, content: { ...sec.content, image: '11111111-2222-3333-4444-555555555555' } } : sec)) })),
    }));
    expect(withPhoto).not.toContain('class="tpl-bouquet"');
  });
});

describe('plantilla "servicios-estudio"', () => {
  const home = (tweak?: (site: SiteData) => SiteData) => {
    const template = getTemplate('servicios-estudio')!;
    const site = demoSite(template)!;
    return render(template, tweak ? tweak(site) : site, 'home');
  };

  it('pinta las cifras, los servicios numerados y el proceso', async () => {
    const html = await home();
    expect(html).toContain('tpl-stats');
    expect(html).toContain('+120');
    expect(html).toContain('tpl-service__title');
    expect(html).toContain('id="proceso"');
  });

  it('una cifra sin valor no se pinta (nunca una caja vacia)', async () => {
    const html = await home((site) => ({
      ...site,
      pages: site.pages.map((page) => (page.key !== 'home' ? page : { ...page, sections: page.sections.map((sec) => (sec.key === 'hero' ? { ...sec, content: { ...sec.content, stats: [{ value: { es: '' }, label: { es: 'x' } }] } } : sec)) })),
    }));
    expect(html).not.toContain('tpl-stats');
  });
});

describe('plantilla "tatuajes-kawaii"', () => {
  const home = (tweak?: (site: SiteData) => SiteData) => {
    const template = getTemplate('tatuajes-kawaii')!;
    const site = demoSite(template)!;
    return render(template, tweak ? tweak(site) : site, 'home');
  };
  const heroContent = (extra: Record<string, unknown>) => (site: SiteData): SiteData => ({
    ...site,
    pages: site.pages.map((page) => (page.key !== 'home' ? page : { ...page, sections: page.sections.map((sec) => (sec.key === 'hero' ? { ...sec, content: { ...sec.content, ...extra } } : sec)) })),
  });

  it('la portada trae el aviso, la tarjeta flotante y la escena ilustrada si no hay foto', async () => {
    const html = await home();
    expect(html).toContain('tpl-pill');
    expect(html).toContain('Reservas abiertas · [MES]');
    expect(html).toContain('tpl-float');
    expect(html).toContain('class="tpl-scene"');
    expect(html).toContain('Ilustración de un conejito dormilón y un fantasma');
  });

  it('con foto subida no se pinta la escena', async () => {
    expect(await home(heroContent({ image: '11111111-2222-3333-4444-555555555555' }))).not.toContain('class="tpl-scene"');
  });

  it('la cinta repite sus avisos para que el desplazamiento no tenga hueco, y sin avisos no se pinta', async () => {
    const html = await home();
    expect(html.match(/✦ Reservas abiertas/g)).toHaveLength(2);
    const empty = await home((site) => ({ ...site, pages: site.pages.map((page) => (page.key !== 'home' ? page : { ...page, sections: page.sections.map((sec) => (sec.key === 'cinta' ? { ...sec, content: {} } : sec)) })) }));
    expect(empty).not.toContain('tpl-strip');
  });

  it('un titular vacio usa el nombre del sitio (nunca un h1 vacio)', async () => {
    const html = await home(heroContent({ title: { es: '' } }));
    expect(html).toMatch(/<h1[^>]*>Pastel Punk</);
  });
});

describe('plantilla "tatuajes-japones"', () => {
  const home = (tweak?: (site: SiteData) => SiteData) => {
    const template = getTemplate('tatuajes-japones')!;
    const site = demoSite(template)!;
    return render(template, tweak ? tweak(site) : site, 'home');
  };
  const heroContent = (extra: Record<string, unknown>) => (site: SiteData): SiteData => ({
    ...site,
    pages: site.pages.map((page) => (page.key !== 'home' ? page : { ...page, sections: page.sections.map((sec) => (sec.key === 'hero' ? { ...sec, content: { ...sec.content, ...extra } } : sec)) })),
  });

  it('pinta el sello y el texto vertical que escribe el cliente (decorativos, ocultos a lectores de pantalla)', async () => {
    const html = await home();
    expect(html).toMatch(/class="tpl-seal"[^>]*aria-hidden="true"[^>]*>刺青</);
    expect(html).toMatch(/class="tpl-vertical"[^>]*aria-hidden="true"[^>]*>和彫り</);
  });

  it('sin sello ni texto vertical no se pintan, y el sello se corta a 4 caracteres', async () => {
    const empty = await home(heroContent({ seal: {}, vertical: {} }));
    expect(empty).not.toContain('tpl-seal');
    expect(empty).not.toContain('tpl-vertical');
    expect(await home(heroContent({ seal: { es: '一二三四五六' } }))).toMatch(/tpl-seal[^>]*>一二三四</);
  });

  it('la portada sin foto trae el sol y las olas; con foto subida, la foto', async () => {
    expect(await home()).toContain('class="tpl-scene"');
    expect(await home(heroContent({ image: '11111111-2222-3333-4444-555555555555' }))).not.toContain('class="tpl-scene"');
  });

  it('el color de marca como texto sale calculado por la plataforma (--brand-ink)', async () => {
    const html = await home((site) => ({ ...site, theme: { ...site.theme, primary: '#facc15' } }));
    expect(html).toMatch(/--brand-ink:#[0-9a-f]{6};--brand-ink-dark:#[0-9a-f]{6}/);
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

  it('SEO: cada pagina trae og:*, canonical y JSON-LD del negocio; un </script> en el nombre no rompe la pagina', async () => {
    const html = await render(template, withHome({ title: { es: 'Hola' } }, { name: 'Yane </script><b>x</b>' }), 'home');
    expect(html).toContain('property="og:site_name"');
    expect(html).toContain('property="og:url"');
    expect(html).toMatch(/<link rel="canonical"/);
    const blocks = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((match) => JSON.parse(match[1]!));
    expect(blocks.map((block) => block['@type'])).toEqual(['Organization', 'WebSite']);
    expect(blocks[0].name).toBe('Yane </script><b>x</b>');
    expect(html.match(/<title>([^<]*)<\/title>/)?.[1]).toContain('&lt;');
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

describe('selector de idioma: el dueno puede ofrecer solo espanol', () => {
  const siteTemplates = listTemplates().filter((template) => template.manifest.kind === 'site');
  const withLocales = (site: SiteData, locales: SiteData['locales']): SiteData => ({ ...site, locales });

  it.each(siteTemplates.map((template) => [template.manifest.id] as const))('%s: con un solo idioma no hay selector ni enlaces a /en', async (id) => {
    const template = getTemplate(id)!;
    const html = await render(template, withLocales(demoSite(template)!, ['es']), 'home');
    expect(html).not.toContain('ui-lang');
    expect(html).not.toContain('hreflang=');
    expect(html).not.toContain('/en"');
  });

  it.each(siteTemplates.map((template) => [template.manifest.id] as const))('%s: con ingles hay una pastilla ES | EN con el idioma actual marcado', async (id) => {
    const template = getTemplate(id)!;
    const html = await render(template, withLocales(demoSite(template)!, ['es', 'en']), 'home');
    expect(html).toContain('ui-lang');
    expect(html).toMatch(/aria-current="true"[^>]*>ES</);
    expect(html).toMatch(/hreflang="en"[^>]*>EN</);
  });
});
