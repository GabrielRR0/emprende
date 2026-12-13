import { parseSitePath, sitePagePath, type SiteData } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { resolveView } from '../src/lib/render-context';

const site = (locales: SiteData['locales']): SiteData => ({
  slug: 'ana',
  origin: 'https://mitienda.com/s/ana',
  name: 'Ana',
  category: 'servicios',
  templateId: 'servicios-claro',
  theme: { primary: '#000000', accent: '#ffffff', font: 'system' },
  locales,
  pages: [{ key: 'home', sections: [] }, { key: 'contacto', sections: [] }],
  badge: true,
  version: 1,
  publishedAt: '2026-01-01T00:00:00Z',
});

describe('rutas de un sitio', () => {
  it('espanol sin prefijo e ingles con /en; la portada es "/" o "/en"', () => {
    expect([sitePagePath('es', 'home'), sitePagePath('es', 'contacto'), sitePagePath('en', 'home'), sitePagePath('en', 'contacto')]).toEqual(['/', '/contacto', '/en', '/en/contacto']);
  });

  it.each([
    ['/', { locale: 'es', pageKey: 'home' }],
    ['/contacto', { locale: 'es', pageKey: 'contacto' }],
    ['/en', { locale: 'en', pageKey: 'home' }],
    ['/en/contacto/', { locale: 'en', pageKey: 'contacto' }],
  ])('parseSitePath(%s)', (path, expected) => expect(parseSitePath(path)).toEqual(expected));

  it.each(['/es/contacto', '/es', '/home', '/en/home', '/a/b', '/Contacto', '/robots.txt', '/%3Cscript%3E'])('una sola direccion por pagina: %s no vale', (path) =>
    expect(parseSitePath(path)).toBeNull(),
  );

  it('resolveView solo acepta paginas e idiomas activos del sitio', () => {
    expect(resolveView(site(['es', 'en']), '/en/contacto')).toMatchObject({ locale: 'en', page: { key: 'contacto' } });
    expect(resolveView(site(['es']), '/en/contacto')).toBeNull();
    expect(resolveView(site(['es']), '/en')).toBeNull();
    expect(resolveView(site(['es']), '/servicios')).toBeNull();
  });
});
