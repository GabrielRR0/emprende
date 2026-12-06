import { Injectable, NotFoundException } from '@nestjs/common';
import type { CurrencyCode, Locale, SiteData, SiteStore, SiteTheme, TemplateCategory } from '@app/shared';
import { AppConfig } from '@/config';
import { PrismaService } from '@/common/prisma';
import { CatalogService } from '@/modules/catalog';
import { LocationsService } from '@/modules/locations';
import { limitsOf } from '@/modules/plans';
import { pageLayout } from '@/modules/site-content';
import { publicSiteCacheKey, slugFromHost } from '@/modules/sites';
import { pagesOf } from '@/modules/templates';
import { CacheSupport } from '@/support/cache';
import { DbSupport } from '@/support/db';

/**
 * El sitio publico de un host, listo para la plantilla (SiteData). Solo se ve si su dueno lo publico, el admin no lo
 * suspendio y la cuenta del dueno esta activa; si no, 404 igual que un host que no existe (no se confirma nada).
 * Se guarda en cache por slug; cada cambio del dueno o del admin borra esa clave.
 */
@Injectable()
export class PublicSitesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheSupport.Service,
    private readonly config: AppConfig,
    private readonly catalog: CatalogService,
    private readonly locations: LocationsService,
  ) {}

  async resolve(host: string): Promise<SiteData> {
    // Dominios propios llegan en la fase 5; hoy solo subdominios de SITES_BASE_URL.
    const slug = slugFromHost(this.config.app.sitesBaseUrl, host);
    const site = slug ? await this.cache.remember(publicSiteCacheKey(slug), () => this.load(slug), CacheSupport.POLICIES.publicSite) : null;
    if (!site) throw new NotFoundException('Sitio no encontrado');
    return site;
  }

  private async load(slug: string): Promise<SiteData | null> {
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
      theme: site.theme as unknown as SiteTheme,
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
}
