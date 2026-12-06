import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { StoreCatalogPage, StoreItemDetail } from '@app/shared';
import { SitesServer } from '@/common/security/decorators';
import { PublicGroup } from '@/common/security/groups';
import { PublicCatalogQueryDto, PublicItemQueryDto } from '@/modules/catalog/contracts/dto/public-catalog-query.dto';
import { ItemSlugParamsDto } from '@/modules/catalog/contracts/dto/item-slug-params.dto';
import { CatalogService } from '@/modules/catalog/services/catalog.service';

/** Catalogo publico (/api/public/catalog): lo pide apps/sites para /tienda y la ficha de cada producto. */
@PublicGroup()
@SitesServer()
@ApiTags('publico')
@Controller()
export class PublicCatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get()
  page(@Query() query: PublicCatalogQueryDto): Promise<StoreCatalogPage> {
    return this.catalogService.publicPage(query);
  }

  @Get('items/:slug')
  item(@Param() params: ItemSlugParamsDto, @Query() query: PublicItemQueryDto): Promise<StoreItemDetail> {
    return this.catalogService.publicItem(query.host, params.slug);
  }
}
