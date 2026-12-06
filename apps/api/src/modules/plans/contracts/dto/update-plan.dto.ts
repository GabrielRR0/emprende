import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength, ValidateBy, ValidateNested } from 'class-validator';
import { PLAN_LIMIT_KEYS, validatePlanLimits, validatePlanPrices, type PlanLimits, type PlanPrices } from '@app/shared';

/** Valida con la misma funcion que usa el panel (@app/shared): todas las claves, ninguna desconocida, tipos correctos. */
const IsComplete = (name: string, check: (value: unknown) => string[]) =>
  ValidateBy({
    name,
    validator: {
      validate: (value: unknown) => check(value).length === 0,
      defaultMessage: (args) => check(args?.value).join('; '),
    },
  });

class PlanNameDto {
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  es: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  en?: string;
}

/** Cambios a un plan desde el admin. Todo es opcional; lo que se envia se reemplaza completo (limites y precios enteros). */
export class UpdatePlanDto {
  @ApiPropertyOptional({ example: { es: 'Gratis', en: 'Free' } })
  @IsOptional()
  @ValidateNested()
  @Type(() => PlanNameDto)
  name?: PlanNameDto;

  @ApiPropertyOptional({ description: `Todas las claves: ${Object.keys(PLAN_LIMIT_KEYS).join(', ')}. Conteos: entero >= 0 o null (ilimitado)` })
  @IsOptional()
  @IsComplete('isPlanLimits', validatePlanLimits)
  limits?: PlanLimits;

  @ApiPropertyOptional({ description: 'Centavos por periodo { monthly, semiannual, yearly }; null = no se ofrece' })
  @IsOptional()
  @IsComplete('isPlanPrices', validatePlanPrices)
  prices?: PlanPrices;

  @ApiPropertyOptional({ description: 'false = no se ofrece a sitios nuevos' })
  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @ApiPropertyOptional({ description: 'true = los sitios nuevos nacen con este plan (el anterior deja de serlo)' })
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;

  @ApiPropertyOptional({ minimum: 0, maximum: 1000 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  rank?: number;
}
