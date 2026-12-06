import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

/** :siteId de la ruta. */
export class MediaSiteParamsDto {
  @IsUUID()
  siteId: string;
}

/** :siteId y :mediaId. */
export class MediaParamsDto extends MediaSiteParamsDto {
  @IsUUID()
  mediaId: string;
}

/** Pagina siguiente del listado. */
export class ListMediaQueryDto {
  @ApiPropertyOptional({ description: 'nextCursor de la pagina anterior' })
  @IsOptional()
  @IsUUID()
  after?: string;
}
