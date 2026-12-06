import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsInt, IsObject, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';
import { PAYMENT_LIMITS, type LocalizedText, type PaymentFieldSpec } from '@app/shared';

const TYPE_CODE = /^[a-z][a-z0-9_]{1,39}$/;

export class PaymentSiteParamsDto {
  @IsUUID()
  siteId: string;
}

export class PaymentMethodParamsDto extends PaymentSiteParamsDto {
  @IsUUID()
  methodId: string;
}

export class PaymentTypeParamsDto {
  @Matches(TYPE_CODE)
  code: string;
}

/** Metodo de cobro del emprendedor. `data` se valida contra los campos del tipo y se guarda cifrado. */
export class CreatePaymentMethodDto {
  @ApiProperty({ example: 'bank_transfer' })
  @Matches(TYPE_CODE)
  typeCode: string;

  @ApiProperty({ example: 'Cuenta corriente Banco Estado' })
  @IsString()
  @MinLength(1)
  @MaxLength(PAYMENT_LIMITS.labelMax)
  label: string;

  @ApiProperty({ example: { bank: 'Banco Estado', accountNumber: '123456' } })
  @IsObject()
  data: Record<string, unknown>;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  position?: number;
}

/** El tipo no se cambia (es otro metodo): solo etiqueta, datos, estado y orden. */
export class UpdatePaymentMethodDto extends PartialType(OmitType(CreatePaymentMethodDto, ['typeCode'] as const)) {}

/** Tipo de metodo (lo edita el admin). `fields` se valida con paymentFieldSpecsProblems de @app/shared. */
export class CreatePaymentTypeDto {
  @ApiProperty({ example: 'bank_transfer' })
  @Matches(TYPE_CODE)
  code: string;

  @ApiProperty({ example: { es: 'Transferencia bancaria', en: 'Bank transfer' } })
  @IsObject()
  name: LocalizedText;

  @ApiProperty({ example: [{ key: 'bank', label: { es: 'Banco', en: 'Bank' }, type: 'text', max: 80, required: true }] })
  @IsArray()
  fields: PaymentFieldSpec[];

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  position?: number;
}

export class UpdatePaymentTypeDto extends PartialType(OmitType(CreatePaymentTypeDto, ['code'] as const)) {}
