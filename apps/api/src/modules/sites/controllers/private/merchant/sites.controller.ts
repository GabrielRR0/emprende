import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser, RequestInfo } from '@/common/security/decorators';
import { MerchantGroup } from '@/common/security/groups';
import type { AuthUserContext, RequestContext } from '@/common/security/types';
import { CreateSiteDto } from '@/modules/sites/contracts/dto/create-site.dto';
import { SlugCheckQueryDto } from '@/modules/sites/contracts/dto/slug-check-query.dto';
import { UpdateSiteDto } from '@/modules/sites/contracts/dto/update-site.dto';
import type { SiteListResource, SiteResource, SlugCheckResource } from '@/modules/sites/contracts/resources';
import { SitesService } from '@/modules/sites/services/sites.service';

/** Los sitios del emprendedor. Rutas fijas (mine, slug-check) antes que :id. */
@MerchantGroup()
@ApiTags('sitios')
@Controller()
export class SitesController {
  constructor(private readonly sitesService: SitesService) {}

  @Get('mine')
  mine(@CurrentUser() user: AuthUserContext): Promise<SiteListResource> {
    return this.sitesService.mine(user);
  }

  @Get('slug-check')
  checkSlug(@Query() query: SlugCheckQueryDto): Promise<SlugCheckResource> {
    return this.sitesService.checkSlug(query.slug);
  }

  @Post()
  create(@Body() dto: CreateSiteDto, @CurrentUser() user: AuthUserContext, @RequestInfo() ctx: RequestContext): Promise<SiteResource> {
    return this.sitesService.create(user, dto, ctx);
  }

  @Get(':id')
  one(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUserContext, @RequestInfo() ctx: RequestContext): Promise<SiteResource> {
    return this.sitesService.one(user, id, ctx);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSiteDto,
    @CurrentUser() user: AuthUserContext,
    @RequestInfo() ctx: RequestContext,
  ): Promise<SiteResource> {
    return this.sitesService.update(user, id, dto, ctx);
  }

  @HttpCode(200)
  @Post(':id/publish')
  publish(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUserContext, @RequestInfo() ctx: RequestContext): Promise<SiteResource> {
    return this.sitesService.setPublished(user, id, true, ctx);
  }

  @HttpCode(200)
  @Post(':id/unpublish')
  unpublish(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUserContext, @RequestInfo() ctx: RequestContext): Promise<SiteResource> {
    return this.sitesService.setPublished(user, id, false, ctx);
  }
}
