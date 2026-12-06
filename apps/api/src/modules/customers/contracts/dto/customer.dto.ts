import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CustomerSiteParamsDto {
  @IsUUID()
  siteId: string;
}

export class CustomerParamsDto extends CustomerSiteParamsDto {
  @IsUUID()
  customerId: string;
}

export class ListCustomersQueryDto {
  @ApiPropertyOptional({ description: 'nextCursor de la pagina anterior' })
  @IsOptional()
  @IsUUID()
  after?: string;

  @ApiPropertyOptional({ description: 'Busca por nombre, telefono o correo' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  q?: string;
}
