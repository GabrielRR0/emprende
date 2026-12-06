import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@/common/prisma';
import { SettingsService } from '@/modules/settings';
import type { AdminPlanResource, PlanListResource } from '../../contracts/resources';
import { toAdminPlanResource, toPlanResource } from '../../utils/plan-mapper';

/** Leer planes: los que se ofrecen (publico) y todos (admin). Son pocas filas: sin paginar. */
@Injectable()
export class PlanCatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
  ) {}

  async offered(): Promise<PlanListResource> {
    const plans = await this.prisma.plan.findMany({ where: { active: true }, orderBy: { rank: 'asc' } });
    return { items: plans.map(toPlanResource), billingEnabled: (await this.settings.get('billing.enabled')) === 'true' };
  }

  async all(): Promise<AdminPlanResource[]> {
    const plans = await this.prisma.plan.findMany({ orderBy: { rank: 'asc' } });
    return plans.map(toAdminPlanResource);
  }

  async one(code: string): Promise<AdminPlanResource> {
    const plan = await this.prisma.plan.findUnique({ where: { code } });
    if (!plan) throw new NotFoundException('Plan no encontrado');
    return toAdminPlanResource(plan);
  }
}
