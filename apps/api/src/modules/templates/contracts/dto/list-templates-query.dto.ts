import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { TEMPLATE_CATEGORIES, type TemplateCategory } from '@app/shared';

/** Filtro de la galeria. Sin categoria = todas las de sitio. */
export class ListTemplatesQueryDto {
  @ApiPropertyOptional({ enum: Object.keys(TEMPLATE_CATEGORIES) })
  @IsOptional()
  @IsIn(Object.keys(TEMPLATE_CATEGORIES))
  category?: TemplateCategory;
}
