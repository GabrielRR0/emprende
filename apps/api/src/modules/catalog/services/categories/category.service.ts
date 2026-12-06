import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { CATALOG_LIMITS, localizedProblems, type Locale } from '@app/shared';
import { PrismaService } from '@/common/prisma';
import { PlanLimitsService } from '@/modules/plans';
import { publicSiteCacheKey } from '@/modules/sites';
import { CacheSupport } from '@/support/cache';
import { DbSupport } from '@/support/db';
import type { CategoryInputDto } from '../../contracts/dto/category.dto';
import type { CatalogCategoryListResource, CatalogCategoryResource } from '../../contracts/resources';
import { toCategoryResource } from '../../utils/item-mapper';

type Tx = DbSupport.Prisma.TransactionClient;

/**
 * Categorias del catalogo. No cuentan para el plan, pero tienen un tope fijo (CATALOG_LIMITS.categoriesPerSite),
 * contado con el sitio bloqueado. Borrar una deja sus productos sin categoria.
 */
@Injectable()
export class CategoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly limits: PlanLimitsService,
    private readonly cache: CacheSupport.Service,
  ) {}

  async list(siteId: string): Promise<CatalogCategoryListResource> {
    const rows = await this.prisma.catalogCategory.findMany({ where: { siteId }, orderBy: [{ position: 'asc' }, { createdAt: 'asc' }], take: CATALOG_LIMITS.categoriesPerSite });
    return { items: rows.map(toCategoryResource) };
  }

  async create(siteId: string, dto: CategoryInputDto): Promise<CatalogCategoryResource> {
    return this.changed(siteId, async (tx, locales) => {
      this.assertName(dto, locales);
      const count = await tx.catalogCategory.count({ where: { siteId } });
      if (count >= CATALOG_LIMITS.categoriesPerSite) {
        throw new ConflictException({ message: `Maximo ${CATALOG_LIMITS.categoriesPerSite} categorias`, code: 'CATEGORY_LIMIT' });
      }
      return tx.catalogCategory.create({ data: { siteId, name: { ...dto.name }, position: dto.position ?? count } });
    });
  }

  async update(siteId: string, categoryId: string, dto: CategoryInputDto): Promise<CatalogCategoryResource> {
    return this.changed(siteId, async (tx, locales) => {
      this.assertName(dto, locales);
      await this.find(tx, siteId, categoryId);
      return tx.catalogCategory.update({ where: { id: categoryId }, data: { name: { ...dto.name }, position: dto.position } });
    });
  }

  async remove(siteId: string, categoryId: string): Promise<void> {
    await this.changed(siteId, async (tx) => {
      const category = await this.find(tx, siteId, categoryId);
      await tx.catalogCategory.delete({ where: { id: categoryId } });
      return category;
    });
  }

  private assertName(dto: CategoryInputDto, locales: Locale[]) {
    const problems = localizedProblems('name', dto.name, CATALOG_LIMITS.categoryNameMax, true, locales);
    if (problems.length > 0) throw new BadRequestException({ message: 'Revisa el nombre de la categoria', problems });
  }

  private async find(tx: Tx, siteId: string, categoryId: string) {
    const category = await tx.catalogCategory.findFirst({ where: { id: categoryId, siteId } });
    if (!category) throw new NotFoundException('Categoria no encontrada');
    return category;
  }

  /** Con el sitio bloqueado; sube la version y borra la cache publica (las categorias viajan con el sitio). */
  private async changed(siteId: string, fn: (tx: Tx, locales: Locale[]) => Promise<DbSupport.CatalogCategory>): Promise<CatalogCategoryResource> {
    const { category, slug } = await this.prisma.$transaction(async (tx) => {
      await this.limits.lockSite(tx, siteId);
      const site = await tx.site.findUniqueOrThrow({ where: { id: siteId }, select: { locales: true, slug: true } });
      const result = await fn(tx, site.locales as Locale[]);
      await tx.site.update({ where: { id: siteId }, data: { version: { increment: 1 } } });
      return { category: result, slug: site.slug };
    });
    await this.cache.forgetKey(publicSiteCacheKey(slug));
    return toCategoryResource(category);
  }
}
