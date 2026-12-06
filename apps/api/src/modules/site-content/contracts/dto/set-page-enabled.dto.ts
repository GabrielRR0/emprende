import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

/** Encender o apagar una pagina opcional de la plantilla. */
export class SetPageEnabledDto {
  @ApiProperty()
  @IsBoolean()
  enabled: boolean;
}
