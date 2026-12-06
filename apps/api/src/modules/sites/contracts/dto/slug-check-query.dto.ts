import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength } from 'class-validator';

/** Revisar un slug antes de crear el sitio. Se acepta cualquier texto: la respuesta dice que tiene de malo. */
export class SlugCheckQueryDto {
  @ApiProperty({ example: 'yane-creativa' })
  @IsString()
  @MaxLength(80)
  slug: string;
}
