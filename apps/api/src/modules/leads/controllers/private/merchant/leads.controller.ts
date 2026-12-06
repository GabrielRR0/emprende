import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser, RequestInfo } from '@/common/security/decorators';
import { MerchantGroup } from '@/common/security/groups';
import type { AuthUserContext, RequestContext } from '@/common/security/types';
import { LeadParamsDto, LeadSiteParamsDto, ListLeadsQueryDto, SetLeadReadDto } from '@/modules/leads/contracts/dto/lead.dto';
import type { LeadListResource, LeadResource } from '@/modules/leads/contracts/resources';
import { LeadsService } from '@/modules/leads/services/leads.service';

/** Mensajes recibidos (/api/sites/:siteId/leads). Solo su dueno. */
@MerchantGroup()
@ApiTags('sitios / mensajes')
@Controller()
export class LeadsController {
  constructor(private readonly leadsService: LeadsService) {}

  @Get()
  list(@Param() params: LeadSiteParamsDto, @Query() query: ListLeadsQueryDto, @CurrentUser() user: AuthUserContext, @RequestInfo() ctx: RequestContext): Promise<LeadListResource> {
    return this.leadsService.list(user, params.siteId, query.after, ctx);
  }

  @Patch(':leadId')
  setRead(@Param() params: LeadParamsDto, @Body() dto: SetLeadReadDto, @CurrentUser() user: AuthUserContext, @RequestInfo() ctx: RequestContext): Promise<LeadResource> {
    return this.leadsService.setRead(user, params.siteId, params.leadId, dto.read, ctx);
  }
}
