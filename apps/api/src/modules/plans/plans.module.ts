import { Module } from '@nestjs/common';
import { AdminPlansController } from './controllers/private/admin/admin-plans.controller';
import { PlansController } from './controllers/public/plans.controller';
import { PlanCatalogService } from './services/catalog/plan-catalog.service';
import { PlanLimitsService } from './services/limits/plan-limits.service';
import { PlanWriteService } from './services/management/plan-write.service';
import { PlansService } from './services/plans.service';

/** Rutas publicas (/api/plans) y PlanLimitsService para los modulos que crean cosas. */
@Module({
  controllers: [PlansController],
  providers: [PlansService, PlanCatalogService, PlanWriteService, PlanLimitsService],
  exports: [PlansService, PlanLimitsService],
})
export class PlansModule {}

/** Panel admin (/api/<admin>/plans). Aparte porque cada modulo se monta en una sola ruta. */
@Module({
  imports: [PlansModule],
  controllers: [AdminPlansController],
})
export class PlansAdminModule {}
