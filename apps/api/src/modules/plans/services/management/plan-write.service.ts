import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@/common/prisma';
import type { AuthUserContext, RequestContext } from '@/common/security/types';
import { AuditService } from '@/modules/audit';
import { DbSupport } from '@/support/db';
import type { UpdatePlanDto } from '../../contracts/dto/update-plan.dto';
import type { AdminPlanResource } from '../../contracts/resources';
import { toAdminPlanResource } from '../../utils/plan-mapper';

/** Lo que se guarda en la auditoria de un plan: el antes y el despues de cada campo editable. */
const snapshot = (plan: DbSupport.Plan) => ({
  name: plan.name,
  limits: plan.limits,
  prices: plan.prices,
  active: plan.active,
  isDefault: plan.isDefault,
  rank: plan.rank,
});

/**
 * Editar un plan desde el admin, sin deploy. Reglas:
 *   - siempre hay exactamente un plan por defecto, y ese plan esta activo;
 *   - la auditoria (antes y despues) va dentro de la misma transaccion: si no se puede registrar, no se cambia nada.
 * Los sitios leen sus limites en el momento de crear algo, asi que el nuevo tope rige de inmediato.
 */
@Injectable()
export class PlanWriteService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async update(code: string, dto: UpdatePlanDto, admin: AuthUserContext, context: RequestContext): Promise<AdminPlanResource> {
    const updated = await this.prisma.$transaction(async (tx) => {
      // Se bloquean TODOS los planes (son pocos): dos admins cambiando el plan por defecto a la vez no dejan cero ni dos.
      await tx.$queryRaw`SELECT "id" FROM "Plan" ORDER BY "id" FOR UPDATE`;
      const before = await tx.plan.findUnique({ where: { code } });
      if (!before) throw new NotFoundException('Plan no encontrado');

      const isDefault = dto.isDefault ?? before.isDefault;
      const active = dto.active ?? before.active;
      if (before.isDefault && !isDefault) throw new BadRequestException('Siempre debe haber un plan por defecto: marca otro como por defecto');
      if (isDefault && !active) throw new BadRequestException('El plan por defecto no se puede desactivar');

      if (isDefault && !before.isDefault) await tx.plan.updateMany({ where: { isDefault: true }, data: { isDefault: false } });
      const after = await tx.plan.update({
        where: { id: before.id },
        data: {
          name: dto.name ? { ...dto.name } : undefined,
          limits: dto.limits,
          prices: dto.prices,
          active,
          isDefault,
          rank: dto.rank,
        },
      });
      await this.audit.logStrict(
        {
          action: 'plans.update',
          userId: admin.id,
          resource: 'Plan',
          resourceId: code,
          ip: context.ip,
          userAgent: context.userAgent,
          metadata: { before: snapshot(before), after: snapshot(after) },
        },
        tx,
      );
      return after;
    });
    return toAdminPlanResource(updated);
  }
}
