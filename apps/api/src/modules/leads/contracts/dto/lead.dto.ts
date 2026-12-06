import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEmail, IsIn, IsOptional, IsString, IsUUID, Matches, MaxLength, MinLength, ValidateIf } from 'class-validator';
import { LOCALES, PHONE, type Locale } from '@app/shared';
import { SiteHostQueryDto } from '@/modules/sites';

export const LEAD_MESSAGE_MAX = 1000;

export class LeadHostQueryDto extends SiteHostQueryDto {}

/** Mensaje del formulario de contacto de un sitio. Hace falta telefono o correo para poder responder. */
export class CreateLeadDto {
  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name: string;

  @ApiPropertyOptional({ nullable: true })
  @ValidateIf((_, v) => v !== null && v !== undefined && v !== '')
  @IsEmail()
  @MaxLength(160)
  email?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @ValidateIf((_, v) => v !== null && v !== undefined && v !== '')
  @Matches(PHONE, { message: 'telefono invalido' })
  phone?: string | null;

  @ApiProperty()
  @IsString()
  @MinLength(3)
  @MaxLength(LEAD_MESSAGE_MAX)
  message: string;

  @ApiProperty({ enum: LOCALES })
  @IsIn(LOCALES)
  locale: Locale;
}

export class LeadSiteParamsDto {
  @IsUUID()
  siteId: string;
}

export class LeadParamsDto extends LeadSiteParamsDto {
  @IsUUID()
  leadId: string;
}

export class ListLeadsQueryDto {
  @ApiPropertyOptional({ description: 'nextCursor de la pagina anterior' })
  @IsOptional()
  @IsUUID()
  after?: string;
}

export class SetLeadReadDto {
  @IsBoolean()
  read: boolean;
}
