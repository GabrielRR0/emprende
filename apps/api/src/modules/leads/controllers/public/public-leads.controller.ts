import { Body, Controller, HttpCode, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { ClientIp, RequireHumanCheck, SitesServer } from '@/common/security/decorators';
import { PublicGroup } from '@/common/security/groups';
import { limitPerMinute, RATE_LIMITS } from '@/common/security/rate-limits';
import { CreateLeadDto, LeadHostQueryDto } from '@/modules/leads/contracts/dto/lead.dto';
import { LeadsService } from '@/modules/leads/services/leads.service';

/** Formulario de contacto (/api/public/leads), via apps/sites. Turnstile y limite estricto por IP del visitante. */
@PublicGroup()
@SitesServer()
@ApiTags('publico')
@Controller()
export class PublicLeadsController {
  constructor(private readonly leadsService: LeadsService) {}

  @RequireHumanCheck()
  @Throttle(limitPerMinute(RATE_LIMITS.sensitive))
  @HttpCode(204)
  @Post()
  async create(@Query() query: LeadHostQueryDto, @Body() dto: CreateLeadDto, @ClientIp() ip: string): Promise<void> {
    await this.leadsService.create(query.host, dto, ip);
  }
}
