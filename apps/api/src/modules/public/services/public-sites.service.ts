import { Injectable, NotFoundException } from '@nestjs/common';
import type { CurrencyCode, Locale, SiteData, SiteStore, TemplateCategory } from '@app/shared';

/** Lo que se guarda en cache: todo menos la direccion, que depende del ajuste del admin y se calcula en cada lectura. */
type CachedSite = Omit<SiteData, 'origin'>;
import { AppConfig } from '@/config';
import { PrismaService } from '@/common/prisma';
import { CatalogService } from '@/modules/catalog';
import { LocationsService } from '@/modules/locations';
import { limitsOf } from '@/modules/plans';
import { pageLayout } from '@/modules/site-content';
import { completeTheme, publicSiteCacheKey, SiteAddressService, slugFromHost } from '@/modules/sites';
import { pagesOf } from '@/modules/templates';
import { CacheSupport } from '@/support/cache';
import { DbSupport } from '@/support/db';

/**
 * El sitio publico de un host, listo para la plantilla (SiteData). Solo se ve si su dueno lo publico, el admin no lo
 * suspendio y la cuenta del dueno esta activa; si no, 404 igual que un host que no existe (no se confirma nada).
 * Se guarda en cache por slug; cada cambio del dueno o del admin borra esa clave.
 */
/** Tope de sitios en el sitemap de la plataforma (el protocolo admite 50.000 por archivo; aqui se acota para que responda rapido). */
export const SITEMAP_LIMIT = 1000;

@Injectable()
export class PublicSitesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheSupport.Service,
    private readonly config: AppConfig,
    private readonly address: SiteAddressService,
    private readonly catalog: CatalogService,
    private readonly locations: LocationsService,
  ) {}

  async resolve(host: string): Promise<SiteData> {
    // Hoy solo subdominios de SITES_BASE_URL (en modo ruta, apps/sites manda el host virtual <slug>.<host raiz>).
    const slug = slugFromHost(this.config.app.sitesBaseUrl, host);
    const site = slug ? await this.cache.remember<CachedSite | null>(publicSiteCacheKey(slug), () => this.load(slug), CacheSupport.POLICIES.publicSite) : null;
    if (!site) throw new NotFoundException('Sitio no encontrado');
    // La direccion NO va en la cache: cambiar el modo (ruta/subdominio) rige al instante sin borrar ningun sitio.
    return { ...site, origin: (await this.address.urlOf())(site.slug) };
  }

  private async load(slug: string): Promise<CachedSite | null> {
    const site = await this.prisma.site.findFirst({
      where: { slug, status: DbSupport.SiteStatus.PUBLISHED, suspendedAt: null, owner: { status: DbSupport.UserStatus.ACTIVE } },
      include: { template: true, plan: true, pages: { where: { enabled: true } }, sections: true },
    });
    if (!site) return null;
    const saved = new Map(site.sections.map((s) => [`${s.pageKey}/${s.key}`, s.content as Record<string, unknown>]));
    const layout = pageLayout(site.category as TemplateCategory, pagesOf(site.template), new Set(site.pages.map((p) => p.key)));
    const store: SiteStore | null = site.storeTemplateId
      ? { templateId: site.storeTemplateId, ...(await this.catalog.storeSummary(site.id)), ...(await this.locations.storeParts(site.id)) }
      : null;
    return {
      slug: site.slug,
      name: site.name,
      category: site.category as TemplateCategory,
      templateId: site.templateId,
      theme: completeTheme(site.theme),
      locales: site.locales as Locale[],
      pages: layout
        .filter((page) => page.enabled)
        .map((page) => ({ key: page.key, sections: page.sections.map((s) => ({ key: s.key, content: saved.get(`${page.key}/${s.key}`) ?? {} })) })),
      currency: site.currency as CurrencyCode,
      store,
      badge: !limitsOf(site.plan).hideBadge,
      version: site.version,
      publishedAt: (site.publishedAt ?? site.updatedAt).toISOString(),
    };
  }

  /**
   * Sitios publicados para el sitemap de la plataforma: los mas recientes, con tope (un sitemap no lista sin limite). Mismo
   * criterio de visibilidad que resolve(); solo slug y fecha, nada del dueno.
   */
  async sitemapEntries(): Promise<Array<{ slug: string; origin: string; updatedAt: string }>> {
    const rows = await this.prisma.site.findMany({
      where: { status: DbSupport.SiteStatus.PUBLISHED, suspendedAt: null, owner: { status: DbSupport.UserStatus.ACTIVE } },
      orderBy: { createdAt: 'desc' },
      take: SITEMAP_LIMIT,
      select: { slug: true, publishedAt: true, updatedAt: true },
    });
    const urlOf = await this.address.urlOf();
    return rows.map((row) => ({ slug: row.slug, origin: urlOf(row.slug), updatedAt: (row.publishedAt ?? row.updatedAt).toISOString() }));
  }
}
