import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser, RecentTwoFactor, RequestInfo } from '@/common/security/decorators';
import { AdminGroup } from '@/common/security/groups';
import type { AuthUserContext, RequestContext } from '@/common/security/types';
import { UpdatePlanDto } from '@/modules/plans/contracts/dto/update-plan.dto';
import type { AdminPlanResource } from '@/modules/plans/contracts/resources';
import { PlansService } from '@/modules/plans/services/plans.service';

/** Planes, limites y precios: editables sin deploy. Solo administradores con 2FA. */
@AdminGroup()
@ApiTags('admin / planes')
@Controller()
export class AdminPlansController {
  constructor(private readonly plansService: PlansService) {}

  @Get()
  list(): Promise<AdminPlanResource[]> {
    return this.plansService.all();
  }

  // Cambia lo que pueden hacer todos los sitios del plan: pide 2FA reciente. Se audita dentro del service (antes y despues).
  @RecentTwoFactor()
  @Patch(':code')
  update(
    @Param('code') code: string,
    @Body() dto: UpdatePlanDto,
    @CurrentUser() admin: AuthUserContext,
    @RequestInfo() ctx: RequestContext,
  ): Promise<AdminPlanResource> {
    return this.plansService.update(code, dto, admin, ctx);
  }
}
