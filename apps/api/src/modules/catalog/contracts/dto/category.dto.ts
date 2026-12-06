import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsObject, IsOptional, Max, Min } from 'class-validator';
import type { LocalizedText } from '@app/shared';

export class CategoryInputDto {
  @ApiProperty({ example: { es: 'Tortas', en: 'Cakes' } })
  @IsObject()
  name: LocalizedText;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000)
  position?: number;
}
