import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';
import { MAX_AMOUNT, PAYMENT_LIMITS } from '@app/shared';

/**
 * Reporte de pago del comprador (multipart: estos campos + el comprobante opcional en "file"). Llega como texto del
 * formulario: el monto se convierte a numero aqui.
 */
export class CreatePaymentReportDto {
  @ApiProperty()
  @IsUUID()
  methodId: string;

  @ApiProperty({ example: '0012345678' })
  @IsString()
  @MinLength(3)
  @MaxLength(PAYMENT_LIMITS.referenceMax)
  @Matches(/^[\p{L}\p{N} .\-_/#]+$/u, { message: 'referencia: letras, numeros, espacios y . - _ / #' })
  reference: string;

  @ApiProperty({ example: 15000, description: 'Unidades menores de la moneda del pedido' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_AMOUNT)
  amount: number;

  @ApiProperty({ example: '2026-12-05' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'fecha AAAA-MM-DD' })
  paidOn: string;
}

export class PaymentsSiteParamsDto {
  @IsUUID()
  siteId: string;
}

export class PaymentReportParamsDto extends PaymentsSiteParamsDto {
  @IsUUID()
  reportId: string;
}

export class ListPaymentReportsQueryDto {
  @ApiPropertyOptional({ enum: ['SUBMITTED', 'CONFIRMED', 'REJECTED'] })
  @IsOptional()
  @IsIn(['SUBMITTED', 'CONFIRMED', 'REJECTED'])
  status?: 'SUBMITTED' | 'CONFIRMED' | 'REJECTED';

  @ApiPropertyOptional({ description: 'nextCursor de la pagina anterior' })
  @IsOptional()
  @IsUUID()
  after?: string;
}

export class RejectPaymentDto {
  @ApiProperty({ example: 'No vemos la transferencia en la cuenta' })
  @IsString()
  @MinLength(3)
  @MaxLength(PAYMENT_LIMITS.rejectionMax)
  reason: string;
}
