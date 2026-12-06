import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

/** Decisiones del admin sobre una plantilla. La sincronizacion nunca las cambia. */
export class SetTemplateFlagsDto {
  @ApiPropertyOptional({ description: 'false = no se ofrece a sitios nuevos (los que la usan la conservan)' })
  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @ApiPropertyOptional({ description: 'true = se muestra primero en la galeria' })
  @IsOptional()
  @IsBoolean()
  featured?: boolean;
}
