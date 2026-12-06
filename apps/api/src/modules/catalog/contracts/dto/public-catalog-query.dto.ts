import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { ITEM_KINDS, type ItemKind } from '@app/shared';
import { SiteHostQueryDto } from '@/modules/sites';

/** Hasta esta pagina se responde; mas alla llega vacia (el numero sigue sirviendo para "volver al final"). */
export const MAX_PUBLIC_PAGE = 1000;

export class PublicCatalogQueryDto extends SiteHostQueryDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_PUBLIC_PAGE)
  page?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  category?: string;

  @ApiPropertyOptional({ enum: ITEM_KINDS })
  @IsOptional()
  @IsIn(ITEM_KINDS)
  kind?: ItemKind;

  @ApiPropertyOptional({ description: 'Busca en el nombre' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  q?: string;
}

export class PublicItemQueryDto extends SiteHostQueryDto {}
