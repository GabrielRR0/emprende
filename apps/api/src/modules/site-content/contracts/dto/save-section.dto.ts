import { ApiProperty } from '@nestjs/swagger';
import { IsObject } from 'class-validator';

/**
 * Contenido de una seccion. La forma depende de la plantilla, asi que aqui solo se exige un objeto; el service lo
 * valida campo por campo contra el manifiesto (sectionContentProblems de @app/shared) y rechaza lo no declarado.
 */
export class SaveSectionDto {
  @ApiProperty({ example: { title: { es: 'Hola', en: 'Hi' } } })
  @IsObject()
  content: Record<string, unknown>;
}
