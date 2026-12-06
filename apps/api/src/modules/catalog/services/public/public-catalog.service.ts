import { Injectable, NotFoundException } from '@nestjs/common';
import { CATALOG_LIMITS, type SiteStore, type StoreCatalogPage, type StoreItemDetail } from '@app/shared';
import { PrismaService } from '@/common/prisma';
import { PlanLimitsService } from '@/modules/plans';
import { LiveSiteService } from '@/modules/sites';
import { DbSupport } from '@/support/db';
import type { PublicCatalogQueryDto } from '../../contracts/dto/public-catalog-query.dto';
import { visibilityCutoff, visibleSql, visibleWhere } from '../../utils/catalog-visibility';
import { itemInclude, toCategoryResource, toStoreDetail, toStoreSummary, type ItemWithParts } from '../../utils/item-mapper';

type Tx = DbSupport.Prisma.TransactionClient;

/** Escapa % y _ para usar un texto del comprador dentro de ILIKE. */
const likePattern = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

/**
 * Catalogo que ve el comprador: solo productos ACTIVOS de un sitio publicado y dentro del tope de su plan. El sitio
 * sale del Host (LiveSiteService), nunca de un id que mande el navegador.
 */
@Injectable()
export class PublicCatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly live: LiveSiteService,
    private readonly limits: PlanLimitsService,
  ) {}

  /**
   * Una pagina del catalogo. Con un tope de plan el conjunto es chico; sin tope, OFFSET llega hasta MAX_PUBLIC_PAGE
   * paginas. Una pagina fuera de rango llega vacia con `pageCount` para que la tienda vuelva a la ultima.
   */
  async page(query: PublicCatalogQueryDto): Promise<StoreCatalogPage> {
    const site = await this.live.byHost(query.host);
    const cutoff = await this.cutoffOf(this.prisma, site.id);
    const filters = DbSupport.Prisma.sql`
      "siteId" = ${site.id} AND "status" = 'ACTIVE' AND ${visibleSql(cutoff)}
      ${query.category ? DbSupport.Prisma.sql`AND "categoryId" = ${query.category}` : DbSupport.Prisma.empty}
      ${query.kind ? DbSupport.Prisma.sql`AND "kind" = ${query.kind}::"CatalogItemKind"` : DbSupport.Prisma.empty}
      ${query.q?.trim() ? DbSupport.Prisma.sql`AND ("name"->>'es' ILIKE ${likePattern(query.q.trim())} OR "name"->>'en' ILIKE ${likePattern(query.q.trim())})` : DbSupport.Prisma.empty}`;
    const page = query.page ?? 1;
    const size = CATALOG_LIMITS.pageSize;
    const [{ total }] = await this.prisma.$queryRaw<Array<{ total: number }>>`SELECT count(*)::int AS total FROM "CatalogItem" WHERE ${filters}`;
    const ids = await this.prisma.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "CatalogItem" WHERE ${filters}
      ORDER BY "featured" DESC, "position" ASC, "createdAt" DESC, "id" ASC
      LIMIT ${size} OFFSET ${(page - 1) * size}`;
    const items = await this.byIdsInOrder(ids.map((r) => r.id));
    return { items: items.map(toStoreSummary), page, pageCount: Math.ceil(total / size), total };
  }

  async item(host: string, slug: string): Promise<StoreItemDetail> {
    const site = await this.live.byHost(host);
    const cutoff = await this.cutoffOf(this.prisma, site.id);
    const item = await this.prisma.catalogItem.findFirst({ where: { AND: [visibleWhere(site.id, cutoff), { slug }] }, include: itemInclude });
    if (!item) throw new NotFoundException('Producto no encontrado');
    return toStoreDetail(item);
  }

  /** La tienda dentro de SiteData (categorias y destacados); el resto (sedes y zonas) lo agrega el modulo public. */
  async storeSummary(siteId: string): Promise<Pick<SiteStore, 'categories' | 'featured'>> {
    const cutoff = await this.cutoffOf(this.prisma, siteId);
    const [categories, featured] = await Promise.all([
      this.prisma.catalogCategory.findMany({ where: { siteId }, orderBy: [{ position: 'asc' }, { createdAt: 'asc' }], take: CATALOG_LIMITS.categoriesPerSite }),
      this.prisma.catalogItem.findMany({
        where: { AND: [visibleWhere(siteId, cutoff), { featured: true }] },
        orderBy: [{ position: 'asc' }, { createdAt: 'desc' }],
        take: CATALOG_LIMITS.featuredMax,
        include: itemInclude,
      }),
    ]);
    return { categories: categories.map(toCategoryResource), featured: featured.map(toStoreSummary) };
  }

  /**
   * Productos que se pueden pedir (los pide el modulo de pedidos dentro de su transaccion): activos, visibles al
   * publico y de este sitio. Lo que no cumpla simplemente no aparece en el resultado.
   */
  async orderable(tx: Tx, siteId: string, itemIds: string[]): Promise<ItemWithParts[]> {
    const cutoff = await this.cutoffOf(tx, siteId);
    return tx.catalogItem.findMany({ where: { AND: [visibleWhere(siteId, cutoff), { id: { in: itemIds } }] }, include: itemInclude });
  }

  private async cutoffOf(tx: Tx, siteId: string) {
    const limits = await this.limits.limitsOfSite(tx, siteId);
    return visibilityCutoff(tx, siteId, limits.items);
  }

  private async byIdsInOrder(ids: string[]): Promise<ItemWithParts[]> {
    if (ids.length === 0) return [];
    const rows = await this.prisma.catalogItem.findMany({ where: { id: { in: ids } }, include: itemInclude });
    const byId = new Map(rows.map((r) => [r.id, r]));
    return ids.map((id) => byId.get(id)).filter((r): r is ItemWithParts => Boolean(r));
  }
}
