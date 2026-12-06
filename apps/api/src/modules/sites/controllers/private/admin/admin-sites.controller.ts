import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AdminGroup } from '@/common/security/groups';
import { Audit } from '@/modules/audit';
import { ListSitesQueryDto } from '@/modules/sites/contracts/dto/list-sites-query.dto';
import { SetSiteSuspensionDto } from '@/modules/sites/contracts/dto/set-site-suspension.dto';
import type { AdminSiteListResource, AdminSiteResource } from '@/modules/sites/contracts/resources';
import { SitesService } from '@/modules/sites/services/sites.service';

/** Sitios en el admin: buscar y suspender. Solo administradores con 2FA. */
@AdminGroup()
@ApiTags('admin / sitios')
@Controller()
export class AdminSitesController {
  constructor(private readonly sitesService: SitesService) {}

  @Get()
  list(@Query() query: ListSitesQueryDto): Promise<AdminSiteListResource> {
    return this.sitesService.adminList(query);
  }

  @Audit('sites.suspension', 'Site')
  @Patch(':id/suspension')
  setSuspension(@Param('id', ParseUUIDPipe) id: string, @Body() dto: SetSiteSuspensionDto): Promise<AdminSiteResource> {
    return this.sitesService.setSuspension(id, dto);
  }
}
