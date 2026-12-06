import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsUUID,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { CATALOG_LIMITS, ITEM_KINDS, MAX_AMOUNT, type ItemKind, type LocalizedText } from '@app/shared';
import { IsItemSlugValue } from '../../utils/item-fields';

/**
 * Los textos ({ es, en? }) se revisan en el service contra los idiomas del sitio (localizedProblems de @app/shared):
 * aqui solo se exige que sean objetos.
 */
export class VariantInputDto {
  @ApiPropertyOptional({ description: 'Id de una variante existente para conservarla; sin id se crea' })
  @IsOptional()
  @IsUUID()
  id?: string;

  @ApiProperty({ example: { es: 'Talla M', en: 'Size M' } })
  @IsObject()
  name: LocalizedText;

  @ApiPropertyOptional({ nullable: true, description: 'null = el precio del producto' })
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsInt()
  @Min(0)
  @Max(MAX_AMOUNT)
  price?: number | null;

  @ApiPropertyOptional({ nullable: true, description: 'null = sin control de stock' })
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsInt()
  @Min(0)
  @Max(CATALOG_LIMITS.stockMax)
  stock?: number | null;
}

export class CreateItemDto {
  @ApiPropertyOptional({ enum: ITEM_KINDS, default: 'PRODUCT' })
  @IsOptional()
  @IsIn(ITEM_KINDS)
  kind?: ItemKind;

  @ApiProperty({ example: { es: 'Torta de chocolate' } })
  @IsObject()
  name: LocalizedText;

  @ApiPropertyOptional({ nullable: true })
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsObject()
  description?: LocalizedText | null;

  @ApiPropertyOptional({ description: 'Se arma desde el nombre si no viene' })
  @IsOptional()
  @IsItemSlugValue()
  slug?: string;

  @ApiPropertyOptional({ nullable: true, description: 'Unidades menores de la moneda del sitio; null = "consultar"' })
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsInt()
  @Min(0)
  @Max(MAX_AMOUNT)
  price?: number | null;

  @ApiPropertyOptional({ nullable: true })
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsInt()
  @Min(0)
  @Max(MAX_AMOUNT)
  compareAtPrice?: number | null;

  @ApiPropertyOptional({ nullable: true, description: 'null = sin control de stock' })
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsInt()
  @Min(0)
  @Max(CATALOG_LIMITS.stockMax)
  stock?: number | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  featured?: boolean;

  @ApiPropertyOptional({ description: 'false = oculto en la tienda' })
  @IsOptional()
  @IsBoolean()
  visible?: boolean;

  @ApiPropertyOptional({ nullable: true })
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsUUID()
  categoryId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000)
  position?: number;

  @ApiPropertyOptional({ description: 'Ids de imagenes del sitio (media), la primera es la principal' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(CATALOG_LIMITS.imagesPerItem)
  @IsUUID('all', { each: true })
  images?: string[];

  @ApiPropertyOptional({ type: [VariantInputDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(CATALOG_LIMITS.variantsPerItem)
  @ValidateNested({ each: true })
  @Type(() => VariantInputDto)
  variants?: VariantInputDto[];
}

/** Cambios a un producto: solo lo que viene. `variants` e `images`, si vienen, reemplazan la lista completa. */
export class UpdateItemDto extends PartialType(CreateItemDto) {}

/** Carga masiva: el mismo limite del plan que crear de a uno (todos o ninguno). */
export class BulkCreateItemsDto {
  @ApiProperty({ type: [CreateItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(CATALOG_LIMITS.bulkMax)
  @ValidateNested({ each: true })
  @Type(() => CreateItemDto)
  items: CreateItemDto[];
}

/** Listado del panel. */
export class ListItemsQueryDto {
  @ApiPropertyOptional({ description: 'nextCursor de la pagina anterior' })
  @IsOptional()
  @IsUUID()
  after?: string;
}
