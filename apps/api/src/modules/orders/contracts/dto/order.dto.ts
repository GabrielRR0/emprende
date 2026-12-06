import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { LOCALES, MAX_AMOUNT, ORDER_LIMITS, ORDER_STATUSES, PHONE, type Locale, type OrderStatus } from '@app/shared';
import { PointDto } from '@/modules/locations';
import { SiteHostQueryDto } from '@/modules/sites';

/** Token del enlace /pedido/<token> (base64url de 32 bytes = 43 caracteres). */
const TOKEN = /^[A-Za-z0-9_-]{32,96}$/;

export class OrderHostQueryDto extends SiteHostQueryDto {}

export class OrderTokenParamsDto {
  @Matches(TOKEN, { message: 'enlace invalido' })
  token: string;
}

class OrderCustomerDto {
  @ApiProperty({ example: 'Ana Perez' })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name: string;

  @ApiProperty({ example: '+56 9 1234 5678' })
  @Matches(PHONE, { message: 'telefono invalido' })
  phone: string;

  @ApiPropertyOptional({ nullable: true })
  @ValidateIf((_, v) => v !== null && v !== undefined && v !== '')
  @IsEmail()
  @MaxLength(160)
  email?: string | null;
}

class OrderLineDto {
  @IsUUID()
  itemId: string;

  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsUUID()
  variantId?: string | null;

  @IsInt()
  @Min(1)
  @Max(ORDER_LIMITS.quantity)
  quantity: number;
}

class DeliveryDto extends PointDto {
  @ApiProperty({ example: 'Av. Siempre Viva 742, depto 3' })
  @IsString()
  @MinLength(5)
  @MaxLength(200)
  address: string;
}

/**
 * Pedido de un comprador invitado. Solo dice QUE quiere: precios, costo de envio y total los calcula el API con los
 * datos de la base. No hay campos de precio ni de zona: si llegan, el ValidationPipe los rechaza.
 */
export class CreateOrderDto {
  @ApiProperty({ enum: LOCALES })
  @IsIn(LOCALES)
  locale: Locale;

  @ApiProperty({ type: OrderCustomerDto })
  @ValidateNested()
  @Type(() => OrderCustomerDto)
  customer: OrderCustomerDto;

  @ApiProperty({ type: [OrderLineDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(ORDER_LIMITS.lines)
  @ValidateNested({ each: true })
  @Type(() => OrderLineDto)
  lines: OrderLineDto[];

  @ApiProperty({ enum: ['PICKUP', 'DELIVERY'] })
  @IsIn(['PICKUP', 'DELIVERY'])
  fulfillment: 'PICKUP' | 'DELIVERY';

  @ApiPropertyOptional({ description: 'Sede de retiro (PICKUP)' })
  @ValidateIf((o: CreateOrderDto) => o.fulfillment === 'PICKUP')
  @IsUUID()
  locationId?: string | null;

  @ApiPropertyOptional({ type: DeliveryDto, description: 'Punto y direccion de entrega (DELIVERY)' })
  @ValidateIf((o: CreateOrderDto) => o.fulfillment === 'DELIVERY')
  @ValidateNested()
  @Type(() => DeliveryDto)
  delivery?: DeliveryDto | null;

  @ApiPropertyOptional({ nullable: true })
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsString()
  @MaxLength(ORDER_LIMITS.noteMax)
  note?: string | null;
}

export class OrderSiteParamsDto {
  @IsUUID()
  siteId: string;
}

export class OrderParamsDto extends OrderSiteParamsDto {
  @IsUUID()
  orderId: string;
}

export class ListOrdersQueryDto {
  @ApiPropertyOptional({ enum: ORDER_STATUSES })
  @IsOptional()
  @IsIn(ORDER_STATUSES)
  status?: OrderStatus;

  @ApiPropertyOptional({ description: 'nextCursor de la pagina anterior' })
  @IsOptional()
  @IsUUID()
  after?: string;
}

/** Aceptar: el emprendedor puede ajustar el costo de envio (solo en entregas a domicilio). */
export class AcceptOrderDto {
  @ApiPropertyOptional({ description: 'Nuevo costo de envio (unidades menores)' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_AMOUNT)
  deliveryFee?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(ORDER_LIMITS.noteMax)
  merchantNote?: string;
}

/** Rechazar o cancelar: el motivo lo ve el comprador. */
export class CloseOrderDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(ORDER_LIMITS.noteMax)
  merchantNote?: string;
}
