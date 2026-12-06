import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser, RequestInfo } from '@/common/security/decorators';
import { MerchantGroup } from '@/common/security/groups';
import type { AuthUserContext, RequestContext } from '@/common/security/types';
import { CatalogSiteParamsDto, CategoryParamsDto } from '@/modules/catalog/contracts/dto/catalog-params.dto';
import { CategoryInputDto } from '@/modules/catalog/contracts/dto/category.dto';
import type { CatalogCategoryListResource, CatalogCategoryResource } from '@/modules/catalog/contracts/resources';
import { CatalogService } from '@/modules/catalog/services/catalog.service';

/** Categorias del catalogo (/api/sites/:siteId/catalog/categories). Solo su dueno. */
@MerchantGroup()
@ApiTags('sitios / catalogo')
@Controller('categories')
export class CatalogCategoriesController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get()
  list(@Param() params: CatalogSiteParamsDto, @CurrentUser() user: AuthUserContext, @RequestInfo() ctx: RequestContext): Promise<CatalogCategoryListResource> {
    return this.catalogService.listCategories(user, params.siteId, ctx);
  }

  @Post()
  create(
    @Param() params: CatalogSiteParamsDto,
    @Body() dto: CategoryInputDto,
    @CurrentUser() user: AuthUserContext,
    @RequestInfo() ctx: RequestContext,
  ): Promise<CatalogCategoryResource> {
    return this.catalogService.createCategory(user, params.siteId, dto, ctx);
  }

  @Patch(':categoryId')
  update(
    @Param() params: CategoryParamsDto,
    @Body() dto: CategoryInputDto,
    @CurrentUser() user: AuthUserContext,
    @RequestInfo() ctx: RequestContext,
  ): Promise<CatalogCategoryResource> {
    return this.catalogService.updateCategory(user, params.siteId, params.categoryId, dto, ctx);
  }

  @HttpCode(204)
  @Delete(':categoryId')
  remove(@Param() params: CategoryParamsDto, @CurrentUser() user: AuthUserContext, @RequestInfo() ctx: RequestContext): Promise<void> {
    return this.catalogService.removeCategory(user, params.siteId, params.categoryId, ctx);
  }
}
