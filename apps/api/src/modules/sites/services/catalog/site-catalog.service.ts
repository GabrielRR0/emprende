import { Injectable } from '@nestjs/common';
import { normalizeSlug, slugProblem } from '@app/shared';
import { PrismaService } from '@/common/prisma';
import type { AuthUserContext, RequestContext } from '@/common/security/types';
import { OwnershipService } from '@/modules/security';
import type { SiteListResource, SiteResource, SlugCheckResource } from '../../contracts/resources';
import { siteInclude, toSiteResource } from '../../utils/site-mapper';
import { SiteAddressService } from '../public/site-address.service';
import { SitePolicy } from '../access/site.policy';

/** Tope de sitios por respuesta (el plan mas alto permite pocos). */
const MAX_LISTED = 50;

/** Leer los sitios del emprendedor y revisar slugs. */
@Injectable()
export class SiteCatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly policy: SitePolicy,
    private readonly ownership: OwnershipService,
    private readonly address: SiteAddressService,
  ) {}

  async mine(user: AuthUserContext): Promise<SiteListResource> {
    const rows = await this.prisma.site.findMany({ where: { ownerId: user.id }, include: siteInclude, orderBy: { createdAt: 'asc' }, take: MAX_LISTED });
    const urlOf = await this.address.urlOf();
    return { items: rows.map((row) => toSiteResource(row, urlOf)) };
  }

  async one(user: AuthUserContext, id: string, context: RequestContext): Promise<SiteResource> {
    await this.ownership.require(this.policy, user, id, 'view', context);
    return this.byId(id);
  }

  async byId(id: string): Promise<SiteResource> {
    const row = await this.prisma.site.findUniqueOrThrow({ where: { id }, include: siteInclude });
    return toSiteResource(row, await this.address.urlOf());
  }

  async checkSlug(raw: string): Promise<SlugCheckResource> {
    const slug = normalizeSlug(raw);
    const problem = slugProblem(slug) ?? ((await this.prisma.site.count({ where: { slug } })) > 0 ? 'Ese nombre ya esta en uso' : null);
    return { slug, available: problem === null, problem, url: (await this.address.urlOf())(slug) };
  }
}
