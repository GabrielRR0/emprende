/**
 * Registro de plantillas: lo unico que apps/sites importa de este paquete. Lee cada carpeta <categoria>/<id>/ con
 * import.meta.glob (las carpetas que empiezan con "_" no son plantillas). Agregar una plantilla = crear su carpeta.
 */
import { DEFAULT_CURRENCY, type SiteData, type SiteDataPage, type TemplateManifest } from '@app/shared';
import { commonDictionaries } from './_compartido/textos';
import type { Dictionaries, Dictionary } from './_compartido/ui/i18n';
import type { TemplatePageProps } from './_compartido/ui/types';

/** Componente .astro de una pagina (lo que exporta pages/<key>.astro). */
export type PageComponent = (props: TemplatePageProps) => unknown;

export { createT } from './_compartido/ui/i18n';
export type { RenderContext, TemplatePageProps } from './_compartido/ui/types';
export { commonDictionaries };

// Vite exige literales en import.meta.glob: '!./_*/**' deja fuera _compartido/ui, _compartido/base, _compartido/textos...
const manifests = import.meta.glob<TemplateManifest>(['./*/*/manifest.ts', '!./_*/**'], { eager: true, import: 'default' });
const pages = import.meta.glob<PageComponent>(['./*/*/pages/*.astro', '!./_*/**'], { eager: true, import: 'default' });
const dictionaries = import.meta.glob<Dictionary>(['./*/*/i18n/*.json', '!./_*/**'], { eager: true, import: 'default' });
const fixtures = import.meta.glob<DemoFixture>(['./*/*/fixtures/*.json', '!./_*/**'], { eager: true, import: 'default' });

/** Contenido de ejemplo de una plantilla (fixtures/<nombre>.json): un SiteData sin los datos que pone la plataforma. */
export type DemoFixture = Pick<SiteData, 'name' | 'locales' | 'theme' | 'badge' | 'pages'>;

export interface RegisteredTemplate {
  manifest: TemplateManifest;
  /** Componente de cada pagina por su key. */
  pages: Record<string, PageComponent>;
  dictionaries: Dictionaries;
  fixtures: Record<string, DemoFixture>;
}

const byFolder = <T>(files: Record<string, T>, folder: string): Array<[string, T]> =>
  Object.entries(files)
    .filter(([path]) => path.startsWith(`${folder}/`))
    .map(([path, value]) => [path.slice(path.lastIndexOf('/') + 1).replace(/\.[^.]+$/, ''), value]);

const registry = new Map<string, RegisteredTemplate>();
for (const [path, manifest] of Object.entries(manifests)) {
  const folder = path.slice(0, -'/manifest.ts'.length);
  registry.set(manifest.id, {
    manifest,
    pages: Object.fromEntries(byFolder(pages, `${folder}/pages`)),
    dictionaries: Object.fromEntries(byFolder(dictionaries, `${folder}/i18n`)) as Dictionaries,
    fixtures: Object.fromEntries(byFolder(fixtures, `${folder}/fixtures`)),
  });
}

/** La plantilla por su id, o null (retirada del repositorio o id desconocido). */
export const getTemplate = (id: string): RegisteredTemplate | null => registry.get(id) ?? null;

/** Todas las plantillas, ordenadas por categoria e id (galeria de vista previa). */
export const listTemplates = (): RegisteredTemplate[] =>
  [...registry.values()].sort((a, b) => `${a.manifest.category}/${a.manifest.id}`.localeCompare(`${b.manifest.category}/${b.manifest.id}`));

/** SiteData de ejemplo armado con un fixture (vista previa y tests). */
export function demoSite(template: RegisteredTemplate, fixture = 'demo'): SiteData | null {
  const demo = template.fixtures[fixture];
  if (!demo) return null;
  const known = new Set(template.manifest.pages.map((page) => page.key));
  const pagesInOrder: SiteDataPage[] = template.manifest.pages
    .map((page) => demo.pages.find((p) => p.key === page.key) ?? { key: page.key, sections: [] })
    .filter((page) => known.has(page.key));
  return {
    slug: 'demo',
    name: demo.name,
    category: template.manifest.category,
    templateId: template.manifest.id,
    theme: demo.theme,
    locales: demo.locales,
    pages: pagesInOrder,
    badge: demo.badge,
    currency: DEFAULT_CURRENCY,
    // Una plantilla de tienda se prueba como la tienda de un sitio vacio (los productos llegan de /store-api, no del fixture).
    store: template.manifest.kind === 'store' ? { templateId: template.manifest.id, categories: [], featured: [], locations: [], deliveryZones: [] } : null,
    version: 1,
    publishedAt: '2026-01-01T00:00:00.000Z',
  };
}
