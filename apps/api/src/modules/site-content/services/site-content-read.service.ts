import { Injectable } from '@nestjs/common';
import type { Locale, TemplateCategory } from '@app/shared';
import { PrismaService } from '@/common/prisma';
import type { AuthUserContext, RequestContext } from '@/common/security/types';
import { PlanLimitsService } from '@/modules/plans';
import { SitesService } from '@/modules/sites';
import { pagesOf } from '@/modules/templates';
import type { SiteContentResource } from '../contracts/resources';
import { pageLayout } from '../utils/page-layout';

/** Leer el contenido editable de un sitio (solo su dueno). */
@Injectable()
export class SiteContentReadService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sites: SitesService,
    private readonly limits: PlanLimitsService,
  ) {}

  async read(user: AuthUserContext, siteId: string, context: RequestContext): Promise<SiteContentResource> {
    await this.sites.requireOwned(user, siteId, 'view', context);
    const site = await this.prisma.site.findUniqueOrThrow({
      where: { id: siteId },
      include: { template: true, pages: { where: { enabled: true } }, sections: true },
    });
    const layout = pageLayout(site.category as TemplateCategory, pagesOf(site.template), new Set(site.pages.map((p) => p.key)));
    const saved = new Map(site.sections.map((s) => [`${s.pageKey}/${s.key}`, s]));
    return {
      siteId,
      templateId: site.templateId,
      locales: site.locales as Locale[],
      pageLimit: (await this.limits.limitsOfSite(this.prisma, siteId)).pages,
      pages: layout.map((page) => ({
        key: page.key,
        required: page.required,
        enabled: page.enabled,
        sections: page.sections.map((section) => {
          const row = saved.get(`${page.key}/${section.key}`);
          return { ...section, content: (row?.content as Record<string, unknown>) ?? {}, updatedAt: row?.updatedAt ?? null };
        }),
      })),
    };
  }
}
