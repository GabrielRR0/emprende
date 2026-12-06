import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PublicGroup } from '@/common/security/groups';
import type { PlanListResource } from '@/modules/plans/contracts/resources';
import { PlansService } from '@/modules/plans/services/plans.service';

/** Planes que se ofrecen hoy, con sus limites y precios (comparativa de la landing y "Mi plan" del panel). */
@PublicGroup()
@ApiTags('planes')
@Controller()
export class PlansController {
  constructor(private readonly plansService: PlansService) {}

  @Get()
  offered(): Promise<PlanListResource> {
    return this.plansService.offered();
  }
}
