import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches, MaxLength } from 'class-validator';

/**
 * El Host que recibio apps/sites (`yane.mitienda.com`, con o sin puerto). Lo usan todas las rutas publicas: el sitio
 * sale de aqui (LiveSiteService), nunca de un siteId que mande el navegador.
 */
export class SiteHostQueryDto {
  @ApiProperty({ example: 'yane-creativa.mitienda.com' })
  @IsString()
  @MaxLength(253)
  @Matches(/^[A-Za-z0-9.-]+(:\d{1,5})?$/, { message: 'host invalido' })
  host: string;
}
