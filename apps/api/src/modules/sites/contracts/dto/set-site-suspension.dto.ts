import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';
import { Trim } from './site-fields';

/** Suspender o reactivar un sitio (decision del admin, aparte de si el emprendedor lo publico). */
export class SetSiteSuspensionDto {
  @ApiProperty()
  @IsBoolean()
  suspended: boolean;

  @ApiPropertyOptional({ description: 'Motivo (se guarda y queda en la auditoria)' })
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(300)
  reason?: string;
}
