import { DEFAULT_THEME, type CurrencyCode, Locale, LocalizedText, SiteTheme, TemplateCategory } from '@app/shared';
import { DbSupport } from '@/support/db';
import type { AdminSiteResource, SiteResource } from '../contracts/resources';
import { siteUrl } from './site-address';

/** Los sitios se leen siempre con su plan (el panel muestra el plan y sus limites). */
export const siteInclude = { plan: { select: { code: true, name: true } } } satisfies DbSupport.Prisma.SiteInclude;
export type SiteWithPlan = DbSupport.Prisma.SiteGetPayload<{ include: typeof siteInclude }>;

/** Un tema guardado con campos que faltan (por ejemplo solo la animacion) se completa con los valores por defecto. */
export const completeTheme = (stored: unknown): SiteTheme => ({ ...DEFAULT_THEME, ...(stored as Partial<SiteTheme>) });

/**
 * Mezcla un cambio parcial con el tema guardado. Los campos que el DTO trae como `undefined` (las clases validadas los
 * declaran todos) NO cuentan: si pisaran lo guardado, un cambio solo de modo borraria el color.
 */
export const mergeTheme = (stored: unknown, patch: Partial<SiteTheme>): SiteTheme => {
  const changes = Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined));
  return { ...DEFAULT_THEME, ...(stored as Partial<SiteTheme>), ...changes };
};

export const toSiteResource = (site: SiteWithPlan, sitesBaseUrl: string): SiteResource => ({
  id: site.id,
  slug: site.slug,
  name: site.name,
  category: site.category as TemplateCategory,
  templateId: site.templateId,
  theme: completeTheme(site.theme),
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
