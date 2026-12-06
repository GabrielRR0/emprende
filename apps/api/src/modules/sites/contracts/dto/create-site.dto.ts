import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { SITE_CATEGORIES, type Locale, type TemplateCategory } from '@app/shared';
import { IsSiteLocales, IsSiteSlug, Trim } from './site-fields';

/** Un sitio nuevo. El dueno sale del token; el plan es el plan por defecto. */
export class CreateSiteDto {
  @ApiProperty({ example: 'Yane Creativa' })
  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name: string;

  @ApiProperty({ example: 'yane-creativa', description: 'Subdominio: yane-creativa.mitienda.com' })
  @IsSiteSlug()
  slug: string;

  @ApiProperty({ enum: SITE_CATEGORIES })
  @IsIn(SITE_CATEGORIES)
  category: TemplateCategory;

  @ApiProperty({ example: 'servicios-claro' })
  @IsString()
  @Matches(/^[a-z0-9-]{1,60}$/)
  templateId: string;

  @ApiPropertyOptional({ example: ['es', 'en'], description: 'Siempre incluye "es"' })
  @IsOptional()
  @IsSiteLocales()
  locales?: Locale[];
}
