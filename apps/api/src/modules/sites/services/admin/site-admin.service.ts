import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@/common/prisma';
import { CacheSupport } from '@/support/cache';
import { DbSupport } from '@/support/db';
import type { ListSitesQueryDto } from '../../contracts/dto/list-sites-query.dto';
import type { SetSiteSuspensionDto } from '../../contracts/dto/set-site-suspension.dto';
import type { AdminSiteListResource, AdminSiteResource } from '../../contracts/resources';
import { publicSiteCacheKey } from '../../utils/site-address';
import { siteInclude, toAdminSiteResource } from '../../utils/site-mapper';
import { SiteAddressService } from '../public/site-address.service';

const DEFAULT_LIMIT = 50;

/** Sitios en el panel del admin: buscar y suspender. Se audita con @Audit en el controller. */
@Injectable()
export class SiteAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheSupport.Service,
    private readonly address: SiteAddressService,
  ) {}

  /** Pagina por cursor (id ascendente): cada pagina cuesta lo mismo aunque haya millones de sitios. */
  async list(query: ListSitesQueryDto): Promise<AdminSiteListResource> {
    const limit = query.limit ?? DEFAULT_LIMIT;
    const where: DbSupport.Prisma.SiteWhereInput = {
      slug: query.q ? { startsWith: query.q.trim().toLowerCase() } : undefined,
      status: query.status,
      ...(query.suspended === undefined ? {} : { suspendedAt: query.suspended ? { not: null } : null }),
      ...(query.after ? { id: { gt: query.after } } : {}),
    };
    const rows = await this.prisma.site.findMany({ where, include: siteInclude, orderBy: { id: 'asc' }, take: limit + 1 });
    const page = rows.slice(0, limit);
    const urlOf = await this.address.urlOf();
    return {
      items: page.map((row) => toAdminSiteResource(row, urlOf)),
      nextCursor: rows.length > limit ? page[page.length - 1].id : null,
    };
  }

  /** Suspender oculta el sitio aunque este publicado; reactivar lo deja como lo tenia su dueno (publicado o borrador). */
  async setSuspension(id: string, dto: SetSiteSuspensionDto): Promise<AdminSiteResource> {
    const exists = await this.prisma.site.findUnique({ where: { id }, select: { id: true } });
    if (!exists) throw new NotFoundException('Sitio no encontrado');
    const site = await this.prisma.site.update({
      where: { id },
      data: dto.suspended
        ? { suspendedAt: new Date(), suspendedReason: dto.reason ?? null, version: { increment: 1 } }
        : { suspendedAt: null, suspendedReason: null, version: { increment: 1 } },
      include: siteInclude,
    });
    await this.cache.forgetKey(publicSiteCacheKey(site.slug));
    return toAdminSiteResource(site, await this.address.urlOf());
  }

  /**
   * Borra de la cache publica los sitios de una cuenta (al suspenderla o reactivarla): sin esto seguirian visibles hasta
   * que venza la copia. Una cuenta tiene pocos sitios (los limita su plan); el tope es solo una red de seguridad.
   */
  async forgetOwnerSites(ownerId: string): Promise<void> {
    const sites = await this.prisma.site.findMany({ where: { ownerId }, select: { slug: true }, take: 1000 });
    for (const { slug } of sites) await this.cache.forgetKey(publicSiteCacheKey(slug));
  }
}
