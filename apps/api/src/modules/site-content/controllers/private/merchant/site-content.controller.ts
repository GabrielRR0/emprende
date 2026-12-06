import { Body, Controller, Get, Param, Patch, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser, RequestInfo } from '@/common/security/decorators';
import { MerchantGroup } from '@/common/security/groups';
import type { AuthUserContext, RequestContext } from '@/common/security/types';
import { PageParamsDto, SectionParamsDto, SiteParamsDto } from '@/modules/site-content/contracts/dto/content-params.dto';
import { SaveSectionDto } from '@/modules/site-content/contracts/dto/save-section.dto';
import { SetPageEnabledDto } from '@/modules/site-content/contracts/dto/set-page-enabled.dto';
import type { SavedSectionResource, SiteContentResource } from '@/modules/site-content/contracts/resources';
import { SiteContentService } from '@/modules/site-content/services/site-content.service';

/** Contenido del sitio (/api/sites/:siteId/content): paginas y secciones segun la plantilla. Solo su dueno. */
@MerchantGroup()
@ApiTags('sitios / contenido')
@Controller()
export class SiteContentController {
  constructor(private readonly siteContentService: SiteContentService) {}

  @Get()
  read(@Param() params: SiteParamsDto, @CurrentUser() user: AuthUserContext, @RequestInfo() ctx: RequestContext): Promise<SiteContentResource> {
    return this.siteContentService.read(user, params.siteId, ctx);
  }

  @Put('pages/:pageKey/sections/:sectionKey')
  saveSection(
    @Param() params: SectionParamsDto,
    @Body() dto: SaveSectionDto,
    @CurrentUser() user: AuthUserContext,
    @RequestInfo() ctx: RequestContext,
  ): Promise<SavedSectionResource> {
    return this.siteContentService.saveSection(user, params.siteId, params.pageKey, params.sectionKey, dto.content, ctx);
  }

  @Patch('pages/:pageKey')
  setPageEnabled(
    @Param() params: PageParamsDto,
    @Body() dto: SetPageEnabledDto,
    @CurrentUser() user: AuthUserContext,
    @RequestInfo() ctx: RequestContext,
  ): Promise<SiteContentResource> {
    return this.siteContentService.setPageEnabled(user, params.siteId, params.pageKey, dto.enabled, ctx);
  }
}
