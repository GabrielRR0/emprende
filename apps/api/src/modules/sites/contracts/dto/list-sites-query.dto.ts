import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { DbSupport } from '@/support/db';

/** Buscador de sitios del admin. Pagina por cursor (id), no por OFFSET: sirve igual con millones de sitios. */
export class ListSitesQueryDto {
  @ApiPropertyOptional({ description: 'Comienzo del slug' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  q?: string;

  @ApiPropertyOptional({ enum: DbSupport.SiteStatus })
  @IsOptional()
  @IsEnum(DbSupport.SiteStatus)
  status?: DbSupport.SiteStatus;

  @ApiPropertyOptional({ description: 'true = solo suspendidos; false = solo no suspendidos' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (value === 'true' ? true : value === 'false' ? false : value))
  @IsBoolean()
  suspended?: boolean;

  @ApiPropertyOptional({ description: 'nextCursor de la pagina anterior' })
  @IsOptional()
  @IsUUID()
  after?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
