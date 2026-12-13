import type { SiteData } from '@app/shared';
import type { ContentSection, SiteContent } from '../services/content.service';
import type { Site } from '../services/sites.service';
import { cleanContent } from './section-content';

type Drafts = Record<string, Record<string, unknown>>;

/**
 * El sitio tal como quedaria publicado, con lo que se esta escribiendo (guardado o no): lo que recibe la plantilla REAL para
 * la vista previa del editor. Mismas reglas que el API al publicar: solo paginas activas y solo contenido limpio (sin textos
 * en blanco); lo que falta lo completa la plantilla con su texto de ejemplo. La tienda no va (la vista previa no lleva carrito).
 */
export function buildSiteData(site: Site, content: SiteContent, drafts: Drafts): SiteData {
  const draftOf = (pageKey: string, section: ContentSection) => drafts[`${pageKey}/${section.key}`] ?? section.content;
  return {
    slug: site.slug,
    origin: site.url.replace(/\/$/, ''),
    name: site.name,
    category: site.category,
    templateId: site.templateId,
    theme: site.theme,
    locales: site.locales,
    pages: content.pages
      .filter((page) => page.enabled)
      .map((page) => ({
        key: page.key,
        sections: page.sections.map((section) => ({ key: section.key, content: cleanContent(section.fields, draftOf(page.key, section), content.locales) })),
      })),
    currency: site.currency as SiteData['currency'],
    store: null,
    badge: true,
    version: site.version,
    publishedAt: site.publishedAt ?? new Date(0).toISOString(),
  };
}
