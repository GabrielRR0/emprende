import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PLAN_LIMIT_KEYS, withinLimit, type PlanCountKey, type PlanLimits } from '@app/shared';
import { DbSupport } from '@/support/db';
import { limitsOf } from '../../utils/plan-mapper';

type Tx = DbSupport.Prisma.TransactionClient;

/** Cuenta lo que ya existe, con la MISMA transaccion (y la fila padre ya bloqueada). */
export type CountInTx = (tx: Tx) => Promise<number>;

/** 403 con un codigo estable para que el panel ofrezca subir de plan. */
export class PlanLimitReachedException extends ForbiddenException {
  constructor(key: PlanCountKey, limit: number) {
    super({
      message: `Llegaste al limite de tu plan (${PLAN_LIMIT_KEYS[key].label.es}: ${limit})`,
      code: 'PLAN_LIMIT_REACHED',
      limit: key,
      max: limit,
    });
  }
}

/**
 * UNICA puerta de los limites del plan. Panel, carga masiva, jobs y comandos crean cosas por aqui, dentro de la
 * transaccion que escribe:
 *   1. se bloquea la fila padre (SELECT ... FOR UPDATE): dos creaciones a la vez esperan su turno;
 *   2. se leen los limites del plan EN ESE MOMENTO (un cambio del admin rige sin deploy);
 *   3. se cuenta con la misma transaccion; si no cabe, 403 PLAN_LIMIT_REACHED y no se escribe nada.
 */
@Injectable()
export class PlanLimitsService {
  /** Limites del plan del sitio, con la fila del sitio bloqueada hasta que termine la transaccion. */
  async lockSite(tx: Tx, siteId: string): Promise<PlanLimits> {
    const rows = await tx.$queryRaw<Array<{ planId: string }>>`SELECT "planId" FROM "Site" WHERE "id" = ${siteId} FOR UPDATE`;
    if (rows.length === 0) throw new NotFoundException('Sitio no encontrado');
    return limitsOf(await tx.plan.findUniqueOrThrow({ where: { id: rows[0].planId } }));
  }

  /** ¿Cabe `adding` mas de `key` en el sitio? Lanza PLAN_LIMIT_REACHED si no. */
  async assertCanAdd(tx: Tx, siteId: string, key: PlanCountKey, count: CountInTx, adding = 1): Promise<void> {
    const limits = await this.lockSite(tx, siteId);
    const current = await count(tx);
    if (!withinLimit(limits[key], current, adding)) throw new PlanLimitReachedException(key, limits[key] as number);
  }

  /**
   * ¿Puede esta cuenta crear otro sitio? Se bloquea la fila del usuario. El tope es el mayor entre el plan por defecto
   * (con el que nacera el sitio) y los planes de los sitios que ya tiene (quien paga Pro puede tener mas sitios).
   */
  async assertCanCreateSite(tx: Tx, ownerId: string): Promise<DbSupport.Plan> {
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${ownerId} FOR UPDATE`;
    const defaultPlan = await tx.plan.findFirst({ where: { isDefault: true } });
    if (!defaultPlan) throw new NotFoundException('No hay un plan por defecto configurado');
    const owned = await tx.site.findMany({ where: { ownerId }, select: { plan: true } });
    const limits = [defaultPlan, ...owned.map((site) => site.plan)].map((plan) => limitsOf(plan).sites);
    const max = limits.includes(null) ? null : Math.max(...(limits as number[]));
    if (!withinLimit(max, owned.length)) throw new PlanLimitReachedException('sites', max as number);
    return defaultPlan;
  }

  /** Limites del plan de un sitio, sin bloquear (para mostrar, nunca para decidir si algo cabe). */
  async limitsOfSite(tx: Tx, siteId: string): Promise<PlanLimits> {
    const site = await tx.site.findUnique({ where: { id: siteId }, select: { plan: true } });
    if (!site) throw new NotFoundException('Sitio no encontrado');
    return limitsOf(site.plan);
  }
}
