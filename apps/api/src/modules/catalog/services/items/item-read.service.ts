import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@/common/prisma';
import { PlanLimitsService } from '@/modules/plans';
import type { CatalogItemListResource, CatalogItemResource } from '../../contracts/resources';
import { itemInclude, toItemResource } from '../../utils/item-mapper';

const PAGE = 50;

/** Productos del sitio para el panel (visibles y ocultos). La pertenencia del sitio la revisa la fachada. */
@Injectable()
export class ItemReadService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly limits: PlanLimitsService,
  ) {}

  /** Del mas nuevo al mas viejo, por cursor: cada pagina cuesta lo mismo. */
  async list(siteId: string, after?: string): Promise<CatalogItemListResource> {
    const rows = await this.prisma.catalogItem.findMany({
      where: { siteId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: PAGE + 1,
      include: itemInclude,
      ...(after ? { cursor: { id: after }, skip: 1 } : {}),
    });
    const page = rows.slice(0, PAGE);
    const [total, limits] = await Promise.all([this.prisma.catalogItem.count({ where: { siteId } }), this.limits.limitsOfSite(this.prisma, siteId)]);
    return { items: page.map(toItemResource), nextCursor: rows.length > PAGE ? page[page.length - 1].id : null, total, limit: limits.items };
  }

  async one(siteId: string, itemId: string): Promise<CatalogItemResource> {
    const item = await this.prisma.catalogItem.findFirst({ where: { id: itemId, siteId }, include: itemInclude });
    if (!item) throw new NotFoundException('Producto no encontrado');
    return toItemResource(item);
  }
}
