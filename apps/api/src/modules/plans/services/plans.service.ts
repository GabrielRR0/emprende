import { Injectable } from '@nestjs/common';
import type { AuthUserContext, RequestContext } from '@/common/security/types';
import type { UpdatePlanDto } from '../contracts/dto/update-plan.dto';
import { PlanCatalogService } from './catalog/plan-catalog.service';
import { PlanWriteService } from './management/plan-write.service';

/** Fachada del modulo: los controllers solo hablan con este service. Los limites se aplican con PlanLimitsService. */
@Injectable()
export class PlansService {
  constructor(
    private readonly catalog: PlanCatalogService,
    private readonly writer: PlanWriteService,
  ) {}

  offered() {
    return this.catalog.offered();
  }
  all() {
    return this.catalog.all();
  }
  update(code: string, dto: UpdatePlanDto, admin: AuthUserContext, ctx: RequestContext) {
    return this.writer.update(code, dto, admin, ctx);
  }
}
