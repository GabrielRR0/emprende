import type { CurrencyCode, Locale, LocalizedText, SiteTheme, TemplateCategory } from '@app/shared';
import { DbSupport } from '@/support/db';
import type { AdminSiteResource, SiteResource } from '../contracts/resources';
import { siteUrl } from './site-address';

/** Los sitios se leen siempre con su plan (el panel muestra el plan y sus limites). */
export const siteInclude = { plan: { select: { code: true, name: true } } } satisfies DbSupport.Prisma.SiteInclude;
export type SiteWithPlan = DbSupport.Prisma.SiteGetPayload<{ include: typeof siteInclude }>;

export const toSiteResource = (site: SiteWithPlan, sitesBaseUrl: string): SiteResource => ({
  id: site.id,
  slug: site.slug,
  name: site.name,
  category: site.category as TemplateCategory,
  templateId: site.templateId,
  theme: site.theme as unknown as SiteTheme,
  locales: site.locales as Locale[],
  currency: site.currency as CurrencyCode,
  storeTemplateId: site.storeTemplateId,
  status: site.status,
  suspended: site.suspendedAt !== null,
  version: site.version,
  publishedAt: site.publishedAt,
  url: siteUrl(sitesBaseUrl, site.slug),
  plan: { code: site.plan.code, name: site.plan.name as unknown as LocalizedText },
  createdAt: site.createdAt,
  updatedAt: site.updatedAt,
});

export const toAdminSiteResource = (site: SiteWithPlan, sitesBaseUrl: string): AdminSiteResource => ({
  ...toSiteResource(site, sitesBaseUrl),
  ownerId: site.ownerId,
  suspendedReason: site.suspendedReason,
});
