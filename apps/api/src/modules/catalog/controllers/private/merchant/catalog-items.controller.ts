import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser, RequestInfo } from '@/common/security/decorators';
import { MerchantGroup } from '@/common/security/groups';
import { limitPerMinute, RATE_LIMITS } from '@/common/security/rate-limits';
import type { AuthUserContext, RequestContext } from '@/common/security/types';
import { CatalogSiteParamsDto, ItemParamsDto } from '@/modules/catalog/contracts/dto/catalog-params.dto';
import { BulkCreateItemsDto, CreateItemDto, ListItemsQueryDto, UpdateItemDto } from '@/modules/catalog/contracts/dto/item-input.dto';
import type { CatalogBulkResource, CatalogItemListResource, CatalogItemResource } from '@/modules/catalog/contracts/resources';
import { CatalogService } from '@/modules/catalog/services/catalog.service';

/** Productos y servicios del sitio (/api/sites/:siteId/catalog/items). Solo su dueno. */
@MerchantGroup()
@ApiTags('sitios / catalogo')
@Controller('items')
export class CatalogItemsController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get()
  list(
    @Param() params: CatalogSiteParamsDto,
    @Query() query: ListItemsQueryDto,
    @CurrentUser() user: AuthUserContext,
    @RequestInfo() ctx: RequestContext,
  ): Promise<CatalogItemListResource> {
    return this.catalogService.listItems(user, params.siteId, query.after, ctx);
  }

  @Get(':itemId')
  one(@Param() params: ItemParamsDto, @CurrentUser() user: AuthUserContext, @RequestInfo() ctx: RequestContext): Promise<CatalogItemResource> {
    return this.catalogService.oneItem(user, params.siteId, params.itemId, ctx);
  }

  @Post()
  create(
    @Param() params: CatalogSiteParamsDto,
    @Body() dto: CreateItemDto,
    @CurrentUser() user: AuthUserContext,
    @RequestInfo() ctx: RequestContext,
  ): Promise<CatalogItemResource> {
    return this.catalogService.createItem(user, params.siteId, dto, ctx);
  }

  /** Carga masiva (hasta 50): todos o ninguno, con el mismo limite del plan que crear de a uno. */
  @Throttle(limitPerMinute(RATE_LIMITS.import))
  @Post('bulk')
  bulk(
    @Param() params: CatalogSiteParamsDto,
    @Body() dto: BulkCreateItemsDto,
    @CurrentUser() user: AuthUserContext,
    @RequestInfo() ctx: RequestContext,
  ): Promise<CatalogBulkResource> {
    return this.catalogService.bulkCreate(user, params.siteId, dto.items, ctx);
  }

  @Patch(':itemId')
  update(
    @Param() params: ItemParamsDto,
    @Body() dto: UpdateItemDto,
    @CurrentUser() user: AuthUserContext,
    @RequestInfo() ctx: RequestContext,
  ): Promise<CatalogItemResource> {
    return this.catalogService.updateItem(user, params.siteId, params.itemId, dto, ctx);
  }

  @HttpCode(204)
  @Delete(':itemId')
  remove(@Param() params: ItemParamsDto, @CurrentUser() user: AuthUserContext, @RequestInfo() ctx: RequestContext): Promise<void> {
    return this.catalogService.removeItem(user, params.siteId, params.itemId, ctx);
  }
}
