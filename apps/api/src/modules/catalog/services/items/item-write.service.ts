import { randomBytes } from 'node:crypto';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { itemSlugFrom, type Locale } from '@app/shared';
import { PrismaService } from '@/common/prisma';
import type { AuthUserContext, RequestContext } from '@/common/security/types';
import { AuditService } from '@/modules/audit';
import { MediaService } from '@/modules/media';
import { PlanLimitsService } from '@/modules/plans';
import { publicSiteCacheKey, SitesService } from '@/modules/sites';
import { CacheSupport } from '@/support/cache';
import { DbSupport } from '@/support/db';
import type { CreateItemDto, UpdateItemDto, VariantInputDto } from '../../contracts/dto/item-input.dto';
import type { CatalogItemResource } from '../../contracts/resources';
import { itemInputProblems } from '../../utils/item-input';
import { itemInclude, toItemResource } from '../../utils/item-mapper';

type Tx = DbSupport.Prisma.TransactionClient;

const isUniqueViolation = (error: unknown) => error instanceof DbSupport.Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
const json = (value: unknown) => value as DbSupport.Prisma.InputJsonValue;
const variantData = (v: VariantInputDto, position: number) => ({ name: json(v.name), price: v.price ?? null, stock: v.stock ?? null, position });

/**
 * Crear (de a uno o en carga masiva), editar y borrar productos. Las dos puertas de creacion pasan por `createMany`:
 * mismo limite del plan (contado con el sitio bloqueado), mismas validaciones y la misma regla de slugs.
 */
@Injectable()
export class ItemWriteService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sites: SitesService,
    private readonly limits: PlanLimitsService,
    private readonly media: MediaService,
    private readonly cache: CacheSupport.Service,
    private readonly audit: AuditService,
  ) {}

  /** Crea todos o ninguno. `bulk` = carga masiva: su rastro en la auditoria va en la misma transaccion. */
  async createMany(user: AuthUserContext, siteId: string, dtos: CreateItemDto[], bulk: boolean, ctx: RequestContext): Promise<CatalogItemResource[]> {
    await this.sites.requireOwned(user, siteId, 'edit', ctx);
    const { items, slug } = await this.write(async (tx) => {
      // 1) sitio bloqueado + tope del plan con el MISMO conjunto que se escribe (todos los productos del sitio).
      await this.limits.assertCanAdd(tx, siteId, 'items', (t) => t.catalogItem.count({ where: { siteId } }), dtos.length);
      const site = await tx.site.findUniqueOrThrow({ where: { id: siteId }, select: { locales: true, slug: true } });
      const problems = dtos.flatMap((dto, i) => itemInputProblems(dto, site.locales as Locale[], false, bulk ? `items[${i}]` : ''));
      if (problems.length > 0) throw new BadRequestException({ message: 'Revisa los datos del producto', problems });
      await this.assertCategories(tx, siteId, dtos.map((d) => d.categoryId));
      await this.media.assertSiteImages(tx, siteId, dtos.flatMap((d) => d.images ?? []));
      const slugs = await this.freeSlugs(tx, siteId, dtos);

      const created = [];
      for (const [i, dto] of dtos.entries()) {
        created.push(
          await tx.catalogItem.create({
            data: {
              siteId,
              kind: dto.kind ?? DbSupport.CatalogItemKind.PRODUCT,
              status: dto.visible === false ? DbSupport.CatalogItemStatus.HIDDEN : DbSupport.CatalogItemStatus.ACTIVE,
              slug: slugs[i],
              name: json(dto.name),
              description: dto.description ? json(dto.description) : DbSupport.Prisma.DbNull,
              price: dto.price ?? null,
              compareAtPrice: dto.compareAtPrice ?? null,
              stock: dto.stock ?? null,
              featured: dto.featured ?? false,
              categoryId: dto.categoryId ?? null,
              position: dto.position ?? 0,
              images: { create: (dto.images ?? []).map((mediaId, position) => ({ mediaId: mediaId.toLowerCase(), position })) },
              variants: { create: (dto.variants ?? []).map((v, position) => variantData(v, position)) },
            },
            include: itemInclude,
          }),
        );
      }
      await tx.site.update({ where: { id: siteId }, data: { version: { increment: 1 } } });
      if (bulk) {
        await this.audit.logStrict(
          { action: 'catalog.items_bulk_created', userId: user.id, resource: 'Site', resourceId: siteId, ip: ctx.ip, userAgent: ctx.userAgent, metadata: { count: created.length } },
          tx,
        );
      }
      return { items: created, slug: site.slug };
    });
    await this.cache.forgetKey(publicSiteCacheKey(slug));
    if (!bulk) await this.log('catalog.item_created', user, items[0].id, ctx, { siteId });
    return items.map(toItemResource);
  }

  async update(user: AuthUserContext, siteId: string, itemId: string, dto: UpdateItemDto, ctx: RequestContext): Promise<CatalogItemResource> {
    await this.sites.requireOwned(user, siteId, 'edit', ctx);
    const { item, slug } = await this.write(async (tx) => {
      await this.limits.lockSite(tx, siteId);
      const current = await tx.catalogItem.findFirst({ where: { id: itemId, siteId }, include: itemInclude });
      if (!current) throw new NotFoundException('Producto no encontrado');
      const site = await tx.site.findUniqueOrThrow({ where: { id: siteId }, select: { locales: true, slug: true } });
      const merged = { ...dto, price: dto.price === undefined ? current.price : dto.price, compareAtPrice: dto.compareAtPrice === undefined ? current.compareAtPrice : dto.compareAtPrice };
      const problems = itemInputProblems(merged, site.locales as Locale[], true);
      if (problems.length > 0) throw new BadRequestException({ message: 'Revisa los datos del producto', problems });
      await this.assertCategories(tx, siteId, [dto.categoryId]);
      if (dto.images) await this.media.assertSiteImages(tx, siteId, dto.images);
      if (dto.variants) await this.replaceVariants(tx, current, dto.variants);
      if (dto.images) {
        await tx.catalogItemImage.deleteMany({ where: { itemId } });
        await tx.catalogItemImage.createMany({ data: dto.images.map((mediaId, position) => ({ itemId, mediaId: mediaId.toLowerCase(), position })) });
      }
      const updated = await tx.catalogItem.update({
        where: { id: itemId },
        data: {
          kind: dto.kind,
          status: dto.visible === undefined ? undefined : dto.visible ? DbSupport.CatalogItemStatus.ACTIVE : DbSupport.CatalogItemStatus.HIDDEN,
          slug: dto.slug,
          name: dto.name ? json(dto.name) : undefined,
          description: dto.description === undefined ? undefined : dto.description === null ? DbSupport.Prisma.DbNull : json(dto.description),
          price: dto.price,
          compareAtPrice: dto.compareAtPrice,
          stock: dto.stock,
          featured: dto.featured,
          categoryId: dto.categoryId,
          position: dto.position,
        },
        include: itemInclude,
      });
      await tx.site.update({ where: { id: siteId }, data: { version: { increment: 1 } } });
      return { item: updated, slug: site.slug };
    });
    await this.cache.forgetKey(publicSiteCacheKey(slug));
    await this.log('catalog.item_updated', user, itemId, ctx, { siteId, fields: Object.keys(dto) });
    return toItemResource(item);
  }

  /** Los pedidos ya hechos conservan nombre y precio (se copiaron al pedido); su enlace al producto queda vacio. */
  async remove(user: AuthUserContext, siteId: string, itemId: string, ctx: RequestContext): Promise<void> {
    await this.sites.requireOwned(user, siteId, 'edit', ctx);
    const slug = await this.prisma.$transaction(async (tx) => {
      await this.limits.lockSite(tx, siteId);
      const { count } = await tx.catalogItem.deleteMany({ where: { id: itemId, siteId } });
      if (count === 0) throw new NotFoundException('Producto no encontrado');
      const site = await tx.site.update({ where: { id: siteId }, data: { version: { increment: 1 } }, select: { slug: true } });
      return site.slug;
    });
    await this.cache.forgetKey(publicSiteCacheKey(slug));
    await this.log('catalog.item_deleted', user, itemId, ctx, { siteId });
  }

  /** Variantes con id se conservan (los pedidos las siguen nombrando); las que no vienen se borran; sin id se crean. */
  private async replaceVariants(tx: Tx, item: { id: string; variants: Array<{ id: string }> }, variants: VariantInputDto[]) {
    const existing = new Set(item.variants.map((v) => v.id));
    const unknown = variants.filter((v) => v.id && !existing.has(v.id));
    if (unknown.length > 0) throw new BadRequestException({ message: 'Alguna variante no es de este producto', code: 'VARIANT_NOT_FOUND' });
    const keep = new Set(variants.map((v) => v.id).filter(Boolean));
    await tx.catalogVariant.deleteMany({ where: { itemId: item.id, id: { notIn: [...keep] as string[] } } });
    for (const [position, variant] of variants.entries()) {
      if (variant.id) await tx.catalogVariant.update({ where: { id: variant.id }, data: variantData(variant, position) });
      else await tx.catalogVariant.create({ data: { itemId: item.id, ...variantData(variant, position) } });
    }
  }

  private async assertCategories(tx: Tx, siteId: string, ids: Array<string | null | undefined>) {
    const wanted = [...new Set(ids.filter((id): id is string => typeof id === 'string'))];
    if (wanted.length === 0) return;
    const found = await tx.catalogCategory.count({ where: { siteId, id: { in: wanted } } });
    if (found !== wanted.length) throw new BadRequestException({ message: 'La categoria no existe en este sitio', code: 'CATEGORY_NOT_FOUND' });
  }

  /**
   * Slug de cada producto nuevo: el pedido (409 si ya existe) o uno armado desde el nombre en espanol (si se repite, se
   * le agrega un sufijo al azar). Se revisa en un solo SELECT; la base tiene la ultima palabra (indice unico).
   */
  private async freeSlugs(tx: Tx, siteId: string, dtos: CreateItemDto[]): Promise<string[]> {
    const wanted = dtos.map((dto) => dto.slug ?? (itemSlugFrom(dto.name.es) || 'producto'));
    const taken = new Set((await tx.catalogItem.findMany({ where: { siteId, slug: { in: wanted } }, select: { slug: true } })).map((i) => i.slug));
    const used = new Set<string>();
    return dtos.map((dto, i) => {
      let slug = wanted[i];
      if (taken.has(slug) || used.has(slug)) {
        if (dto.slug) throw new ConflictException({ message: `Ya hay un producto con la direccion "${slug}"`, code: 'ITEM_SLUG_TAKEN' });
        slug = `${slug}-${randomBytes(3).toString('hex')}`;
      }
      used.add(slug);
      return slug;
    });
  }

  private async write<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    try {
      return await this.prisma.$transaction(fn);
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException({ message: 'Ya hay un producto con esa direccion', code: 'ITEM_SLUG_TAKEN' });
      throw error;
    }
  }

  private log(action: string, user: AuthUserContext, itemId: string, ctx: RequestContext, metadata: unknown) {
    return this.audit.log({ action, userId: user.id, resource: 'CatalogItem', resourceId: itemId, ip: ctx.ip, userAgent: ctx.userAgent, metadata });
  }
}
