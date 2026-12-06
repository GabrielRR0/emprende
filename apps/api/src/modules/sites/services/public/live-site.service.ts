import { Injectable, NotFoundException } from '@nestjs/common';
import type { CurrencyCode, Locale } from '@app/shared';
import { AppConfig } from '@/config';
import { PrismaService } from '@/common/prisma';
import { DbSupport } from '@/support/db';
import { slugFromHost } from '../../utils/site-address';

/** Un sitio visible al publico, como lo necesitan las rutas publicas de otros modulos (catalogo, pedidos, mensajes). */
export interface LiveSite {
  id: string;
  slug: string;
  name: string;
  ownerId: string;
  currency: CurrencyCode;
  locales: Locale[];
  storeTemplateId: string | null;
}

/** Mismas condiciones que el sitio publico: publicado, sin suspension y con la cuenta del dueno activa. */
export const liveSiteWhere = {
  status: DbSupport.SiteStatus.PUBLISHED,
  suspendedAt: null,
  owner: { status: DbSupport.UserStatus.ACTIVE },
} satisfies DbSupport.Prisma.SiteWhereInput;

/**
 * Resuelve el Host que recibio apps/sites al sitio publico. Toda consulta publica se acota con el sitio que sale de
 * aqui, nunca con un siteId que mande el navegador. Un host desconocido o un sitio oculto dan el mismo 404.
 */
@Injectable()
export class LiveSiteService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
  ) {}

  async byHost(host: string): Promise<LiveSite> {
    const slug = slugFromHost(this.config.app.sitesBaseUrl, host);
    const site = slug
      ? await this.prisma.site.findFirst({
          where: { slug, ...liveSiteWhere },
          select: { id: true, slug: true, name: true, ownerId: true, currency: true, locales: true, storeTemplateId: true },
        })
      : null;
    if (!site) throw new NotFoundException('Sitio no encontrado');
    return { ...site, currency: site.currency as CurrencyCode, locales: site.locales as Locale[] };
  }

  /** Igual, pero exige que el sitio tenga la tienda encendida (pedidos y cobros). */
  async storeByHost(host: string): Promise<LiveSite & { storeTemplateId: string }> {
    const site = await this.byHost(host);
    if (!site.storeTemplateId) throw new NotFoundException('Este sitio no tiene tienda');
    return site as LiveSite & { storeTemplateId: string };
  }
}
