import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AdminGroup } from '@/common/security/groups';
import { Audit } from '@/modules/audit';
import { SetTemplateFlagsDto } from '@/modules/templates/contracts/dto/set-template-flags.dto';
import type { AdminTemplateResource } from '@/modules/templates/contracts/resources';
import { TemplatesService } from '@/modules/templates/services/templates.service';

/** Catalogo de plantillas en el admin: activar, desactivar y destacar. Solo administradores con 2FA. */
@AdminGroup()
@ApiTags('admin / plantillas')
@Controller()
export class AdminTemplatesController {
  constructor(private readonly templatesService: TemplatesService) {}

  @Get()
  list(): Promise<AdminTemplateResource[]> {
    return this.templatesService.adminList();
  }

  @Audit('templates.flags', 'Template')
  @Patch(':id')
  setFlags(@Param('id') id: string, @Body() dto: SetTemplateFlagsDto): Promise<AdminTemplateResource> {
    return this.templatesService.setFlags(id, dto);
  }
}
