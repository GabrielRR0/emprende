import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PublicGroup } from '@/common/security/groups';
import { ListTemplatesQueryDto } from '@/modules/templates/contracts/dto/list-templates-query.dto';
import type { TemplateDetailResource, TemplateResource } from '@/modules/templates/contracts/resources';
import { TemplatesService } from '@/modules/templates/services/templates.service';

/** Galeria de plantillas (asistente "crea tu pagina" y landing). El catalogo no es secreto. */
@PublicGroup()
@ApiTags('plantillas')
@Controller()
export class TemplatesController {
  constructor(private readonly templatesService: TemplatesService) {}

  @Get()
  list(@Query() query: ListTemplatesQueryDto): Promise<TemplateResource[]> {
    return this.templatesService.list(query.category);
  }

  @Get(':id')
  detail(@Param('id') id: string): Promise<TemplateDetailResource> {
    return this.templatesService.detail(id);
  }
}
