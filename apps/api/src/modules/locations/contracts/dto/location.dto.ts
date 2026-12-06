import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsNumber, IsObject, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min, MinLength, ValidateIf } from 'class-validator';
import { MAX_AMOUNT, PHONE, type LocalizedText } from '@app/shared';
import { SiteHostQueryDto } from '@/modules/sites';

/** Topes de sedes y zonas (ademas de los limites del plan). */
export const LOCATION_LIMITS = { nameMax: 80, addressMax: 200, hoursMax: 200, etaMax: 60, radiusMinKm: 0.1, radiusMaxKm: 100 } as const;

export class LocationSiteParamsDto {
  @IsUUID()
  siteId: string;
}

export class LocationParamsDto extends LocationSiteParamsDto {
  @IsUUID()
  locationId: string;
}

export class ZoneParamsDto extends LocationSiteParamsDto {
  @IsUUID()
  zoneId: string;
}

class PointDto {
  @ApiProperty({ example: -33.4489 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(-90)
  @Max(90)
  lat: number;

  @ApiProperty({ example: -70.6693 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(-180)
  @Max(180)
  lng: number;
}

export class CreateLocationDto extends PointDto {
  @ApiProperty({ example: { es: 'Local centro' } })
  @IsObject()
  name: LocalizedText;

  @ApiProperty()
  @IsString()
  @MinLength(3)
  @MaxLength(LOCATION_LIMITS.addressMax)
  address: string;

  @ApiPropertyOptional({ nullable: true, example: { es: 'Lun a vie 9 a 18' } })
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsObject()
  hours?: LocalizedText | null;

  @ApiPropertyOptional({ nullable: true })
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @Matches(PHONE, { message: 'telefono invalido' })
  phone?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000)
  position?: number;
}

export class UpdateLocationDto extends PartialType(CreateLocationDto) {}

export class CreateZoneDto extends PointDto {
  @ApiProperty({ example: { es: 'Santiago centro' } })
  @IsObject()
  name: LocalizedText;

  @ApiProperty({ example: 5 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(LOCATION_LIMITS.radiusMinKm)
  @Max(LOCATION_LIMITS.radiusMaxKm)
  radiusKm: number;

  @ApiProperty({ example: 2500, description: 'Costo de envio en unidades menores de la moneda del sitio' })
  @IsInt()
  @Min(0)
  @Max(MAX_AMOUNT)
  fee: number;

  @ApiPropertyOptional({ nullable: true, example: { es: '24 a 48 horas' } })
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsObject()
  eta?: LocalizedText | null;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class UpdateZoneDto extends PartialType(CreateZoneDto) {}

/** Cotizar el envio a un punto (lo pide la tienda en el checkout). */
export class DeliveryQuoteQueryDto extends SiteHostQueryDto {}

export class DeliveryQuoteDto extends PointDto {}

/** Exportado para que otros DTO (el pedido) validen un punto igual. */
export { PointDto };
