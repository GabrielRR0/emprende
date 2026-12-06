import { Controller, Delete, Get, HttpCode, Param, Post, Query, UploadedFile } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser, RequestInfo } from '@/common/security/decorators';
import { MerchantGroup } from '@/common/security/groups';
import type { AuthUserContext, RequestContext } from '@/common/security/types';
import { ListMediaQueryDto, MediaParamsDto, MediaSiteParamsDto } from '@/modules/media/contracts/dto/media-params.dto';
import type { MediaListResource, MediaResource } from '@/modules/media/contracts/resources';
import { UploadImage } from '@/modules/media/decorators/upload-image.decorator';
import { MediaService, type UploadedImage } from '@/modules/media/services/media.service';

/** Imagenes del sitio (/api/sites/:siteId/media). Solo su dueno. */
@MerchantGroup()
@ApiTags('sitios / imagenes')
@Controller()
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  @Get()
  list(
    @Param() params: MediaSiteParamsDto,
    @Query() query: ListMediaQueryDto,
    @CurrentUser() user: AuthUserContext,
    @RequestInfo() ctx: RequestContext,
  ): Promise<MediaListResource> {
    return this.mediaService.list(user, params.siteId, query.after, ctx);
  }

  @UploadImage()
  @Post()
  upload(
    @Param() params: MediaSiteParamsDto,
    @UploadedFile() file: UploadedImage | undefined,
    @CurrentUser() user: AuthUserContext,
    @RequestInfo() ctx: RequestContext,
  ): Promise<MediaResource> {
    return this.mediaService.upload(user, params.siteId, file, ctx);
  }

  @HttpCode(204)
  @Delete(':mediaId')
  remove(@Param() params: MediaParamsDto, @CurrentUser() user: AuthUserContext, @RequestInfo() ctx: RequestContext): Promise<void> {
    return this.mediaService.remove(user, params.siteId, params.mediaId, ctx);
  }
}
