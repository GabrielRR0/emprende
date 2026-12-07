import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsOptional, IsString, Matches, MaxLength, MinLength, ValidateIf, ValidateNested } from 'class-validator';
import { CURRENCIES, THEME_FONTS, THEME_MODES, THEME_TRANSITIONS, type CurrencyCode, type Locale, type ThemeFont, type ThemeMode, type ThemeTransition } from '@app/shared';
import { IsSiteLocales, Trim } from './site-fields';

const HEX = /^#[0-9a-fA-F]{6}$/;

class SiteThemeDto {
  @IsOptional()
  @Matches(HEX, { message: 'primary debe ser un color #rrggbb' })
  primary?: string;

  @IsOptional()
  @Matches(HEX, { message: 'accent debe ser un color #rrggbb' })
  accent?: string;

  @IsOptional()
  @IsIn(THEME_FONTS)
  font?: ThemeFont;

  @IsOptional()
  @IsIn(THEME_TRANSITIONS)
  transition?: ThemeTransition;

  @IsOptional()
  @IsIn(THEME_MODES)
  mode?: ThemeMode;
}

/** Cambios al sitio. El slug y la categoria no se cambian aqui (cambiar de categoria es otro sitio). */
export class UpdateSiteDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name?: string;

  @ApiPropertyOptional({ description: 'Otra plantilla de la MISMA categoria: el contenido se conserva' })
  @IsOptional()
  @IsString()
  @Matches(/^[a-z0-9-]{1,60}$/)
  templateId?: string;

  @ApiPropertyOptional({ example: { primary: '#1f6feb', accent: '#f59e0b', font: 'system' } })
  @IsOptional()
  @ValidateNested()
  @Type(() => SiteThemeDto)
  theme?: SiteThemeDto;

  @ApiPropertyOptional({ example: ['es', 'en'] })
  @IsOptional()
  @IsSiteLocales()
  locales?: Locale[];

  @ApiPropertyOptional({ example: 'CLP', description: 'Moneda de los precios. No se cambia con pedidos abiertos.' })
  @IsOptional()
  @IsIn(Object.keys(CURRENCIES))
  currency?: CurrencyCode;

  @ApiPropertyOptional({ nullable: true, description: 'Plantilla de tienda (categoria tienda) para /tienda; null la apaga' })
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsString()
  @Matches(/^[a-z0-9-]{1,60}$/)
  storeTemplateId?: string | null;
}
