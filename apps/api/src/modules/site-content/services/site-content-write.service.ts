import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { imageIdsOf, sectionContentProblems, type Locale, type TemplateCategory } from '@app/shared';
import { PrismaService } from '@/common/prisma';
import type { AuthUserContext, RequestContext } from '@/common/security/types';
import { AuditService } from '@/modules/audit';
import { MediaService } from '@/modules/media';
import { PlanLimitsService } from '@/modules/plans';
import { publicSiteCacheKey, SitesService } from '@/modules/sites';
import { pagesOf } from '@/modules/templates';
import { CacheSupport } from '@/support/cache';
import { DbSupport } from '@/support/db';
import type { SavedSectionResource, SiteContentResource } from '../contracts/resources';
import { enabledPageCount, pageLayout } from '../utils/page-layout';
import { SiteContentReadService } from './site-content-read.service';

/**
 * Guardar secciones y encender o apagar paginas opcionales. Cada cambio sube la version del sitio y borra su cache publica.
 * La auditoria registra que seccion cambio, nunca el texto.
 */
@Injectable()
export class SiteContentWriteService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sites: SitesService,
    private readonly limits: PlanLimitsService,
    private readonly reader: SiteContentReadService,
    private readonly cache: CacheSupport.Service,
    private readonly audit: AuditService,
    private readonly media: MediaService,
  ) {}

  async saveSection(
    user: AuthUserContext,
    siteId: string,
    pageKey: string,
    sectionKey: string,
    content: Record<string, unknown>,
    context: RequestContext,
  ): Promise<SavedSectionResource> {
    await this.sites.requireOwned(user, siteId, 'edit', context);
    const result = await this.prisma.$transaction(async (tx) => {
      // Se bloquea el sitio: si a la vez cambian la plantilla o los idiomas, se valida contra lo que queda guardado.
      await this.limits.lockSite(tx, siteId);
      const site = await tx.site.findUniqueOrThrow({ where: { id: siteId }, include: { template: true } });
      const section = pagesOf(site.template)
        .find((page) => page.key === pageKey)
        ?.sections.find((s) => s.key === sectionKey);
      if (!section) throw new NotFoundException('La plantilla no tiene esa seccion');
      const problems = sectionContentProblems(section.fields, content, site.locales as Locale[]);
      if (problems.length > 0) throw new BadRequestException({ message: 'El contenido no cumple con la plantilla', problems });
      // Las imagenes deben ser de este sitio: con el sitio bloqueado, nadie las borra mientras se guardan.
      await this.media.assertSiteImages(tx, siteId, imageIdsOf(section.fields, content));

      const json = content as DbSupport.Prisma.InputJsonValue;
      const saved = await tx.siteSection.upsert({
        where: { siteId_pageKey_key: { siteId, pageKey, key: sectionKey } },
        create: { siteId, pageKey, key: sectionKey, content: json },
        update: { content: json },
      });
      const { version, slug } = await tx.site.update({ where: { id: siteId }, data: { version: { increment: 1 } }, select: { version: true, slug: true } });
      return { saved, version, slug };
    });
    await this.cache.forgetKey(publicSiteCacheKey(result.slug));
    await this.log('site_content.section_saved', user, siteId, context, { pageKey, sectionKey });
    return { pageKey, key: sectionKey, content, updatedAt: result.saved.updatedAt, version: result.version };
  }

  /** Encender una pagina opcional cuenta para el limite del plan; apagarla siempre se puede. Las obligatorias no se tocan. */
  async setPageEnabled(user: AuthUserContext, siteId: string, pageKey: string, enabled: boolean, context: RequestContext): Promise<SiteContentResource> {
    await this.sites.requireOwned(user, siteId, 'edit', context);
    const slug = await this.prisma.$transaction(async (tx) => {
      // Primero se bloquea el sitio; despues se arma el conjunto que se cuenta, que es el mismo que se escribe
      // (paginas activas de la plantilla actual). Dos activaciones a la vez esperan su turno y no pasan el tope.
      await this.limits.lockSite(tx, siteId);
      const site = await tx.site.findUniqueOrThrow({ where: { id: siteId }, include: { template: true, pages: { where: { enabled: true } } } });
      const layout = pageLayout(site.category as TemplateCategory, pagesOf(site.template), new Set(site.pages.map((p) => p.key)));
      const page = layout.find((p) => p.key === pageKey);
      if (!page) throw new NotFoundException('La plantilla no tiene esa pagina');
      if (page.required) throw new BadRequestException('Esa pagina es obligatoria en esta categoria');
      if (page.enabled === enabled) return site.slug;
      if (enabled) await this.limits.assertCanAdd(tx, siteId, 'pages', async () => enabledPageCount(layout));

      await tx.sitePage.upsert({
        where: { siteId_key: { siteId, key: pageKey } },
        create: { siteId, key: pageKey, enabled },
        update: { enabled },
      });
      await tx.site.update({ where: { id: siteId }, data: { version: { increment: 1 } } });
      return site.slug;
    });
    await this.cache.forgetKey(publicSiteCacheKey(slug));
    await this.log(enabled ? 'site_content.page_enabled' : 'site_content.page_disabled', user, siteId, context, { pageKey });
    return this.reader.read(user, siteId, context);
  }

  private log(action: string, user: AuthUserContext, siteId: string, context: RequestContext, metadata: unknown) {
    return this.audit.log({ action, userId: user.id, resource: 'Site', resourceId: siteId, ip: context.ip, userAgent: context.userAgent, metadata });
  }
}
