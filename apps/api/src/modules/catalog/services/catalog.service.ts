import { Injectable } from '@nestjs/common';
import type { AuthUserContext, RequestContext } from '@/common/security/types';
import { SitesService } from '@/modules/sites';
import { DbSupport } from '@/support/db';
import type { CategoryInputDto } from '../contracts/dto/category.dto';
import type { CreateItemDto, UpdateItemDto } from '../contracts/dto/item-input.dto';
import type { PublicCatalogQueryDto } from '../contracts/dto/public-catalog-query.dto';
import type { CatalogBulkResource, CatalogItemResource } from '../contracts/resources';
import { CategoryService } from './categories/category.service';
import { ItemReadService } from './items/item-read.service';
import { ItemWriteService } from './items/item-write.service';
import { PublicCatalogService } from './public/public-catalog.service';

type Tx = DbSupport.Prisma.TransactionClient;

/** Fachada del modulo: controllers y otros modulos (pedidos, public) solo hablan con este service. */
@Injectable()
export class CatalogService {
  constructor(
    private readonly reader: ItemReadService,
    private readonly writer: ItemWriteService,
    private readonly categories: CategoryService,
    private readonly publicCatalog: PublicCatalogService,
    private readonly sites: SitesService,
  ) {}

  async listItems(user: AuthUserContext, siteId: string, after: string | undefined, ctx: RequestContext) {
    await this.sites.requireOwned(user, siteId, 'view', ctx);
    return this.reader.list(siteId, after);
  }
  async oneItem(user: AuthUserContext, siteId: string, itemId: string, ctx: RequestContext) {
    await this.sites.requireOwned(user, siteId, 'view', ctx);
    return this.reader.one(siteId, itemId);
  }
  async createItem(user: AuthUserContext, siteId: string, dto: CreateItemDto, ctx: RequestContext): Promise<CatalogItemResource> {
    const [item] = await this.writer.createMany(user, siteId, [dto], false, ctx);
    return item;
  }
  async bulkCreate(user: AuthUserContext, siteId: string, dtos: CreateItemDto[], ctx: RequestContext): Promise<CatalogBulkResource> {
    const items = await this.writer.createMany(user, siteId, dtos, true, ctx);
    return { created: items.length, items };
  }
  updateItem(user: AuthUserContext, siteId: string, itemId: string, dto: UpdateItemDto, ctx: RequestContext) {
    return this.writer.update(user, siteId, itemId, dto, ctx);
  }
  removeItem(user: AuthUserContext, siteId: string, itemId: string, ctx: RequestContext) {
    return this.writer.remove(user, siteId, itemId, ctx);
  }

  async listCategories(user: AuthUserContext, siteId: string, ctx: RequestContext) {
    await this.sites.requireOwned(user, siteId, 'view', ctx);
    return this.categories.list(siteId);
  }
  async createCategory(user: AuthUserContext, siteId: string, dto: CategoryInputDto, ctx: RequestContext) {
    await this.sites.requireOwned(user, siteId, 'edit', ctx);
    return this.categories.create(siteId, dto);
  }
  async updateCategory(user: AuthUserContext, siteId: string, categoryId: string, dto: CategoryInputDto, ctx: RequestContext) {
    await this.sites.requireOwned(user, siteId, 'edit', ctx);
    return this.categories.update(siteId, categoryId, dto);
  }
  async removeCategory(user: AuthUserContext, siteId: string, categoryId: string, ctx: RequestContext) {
    await this.sites.requireOwned(user, siteId, 'edit', ctx);
    return this.categories.remove(siteId, categoryId);
  }

  publicPage(query: PublicCatalogQueryDto) {
    return this.publicCatalog.page(query);
  }
  publicItem(host: string, slug: string) {
    return this.publicCatalog.item(host, slug);
  }
  storeSummary(siteId: string) {
    return this.publicCatalog.storeSummary(siteId);
  }
  orderable(tx: Tx, siteId: string, itemIds: string[]) {
    return this.publicCatalog.orderable(tx, siteId, itemIds);
  }
}
