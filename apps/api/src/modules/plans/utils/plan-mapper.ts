import { Logger } from '@nestjs/common';
import { validatePlanLimits, validatePlanPrices, type LocalizedText, type PlanLimits, type PlanPrices } from '@app/shared';
import { DbSupport } from '@/support/db';
import type { AdminPlanResource, PlanResource } from '../contracts/resources';

const logger = new Logger('PlanMapper');

/**
 * Valor seguro si los limites guardados no sirven (alguien edito la base a mano): lo mas restrictivo, nunca "ilimitado".
 * Asi un dato roto no regala nada; queda en el log para corregirlo desde el admin.
 */
export const SAFE_LIMITS: PlanLimits = {
  sites: 0,
  pages: 0,
  items: 0,
  storageMb: 0,
  locations: 0,
  deliveryZones: 0,
  customDomain: false,
  hideBadge: false,
};

const NO_PRICES: PlanPrices = { monthly: null, semiannual: null, yearly: null };

export function limitsOf(plan: Pick<DbSupport.Plan, 'code' | 'limits'>): PlanLimits {
  const problems = validatePlanLimits(plan.limits);
  if (problems.length === 0) return plan.limits as unknown as PlanLimits;
  logger.error(`Limites invalidos en el plan "${plan.code}" (se usa el valor seguro): ${problems.join('; ')}`);
  return SAFE_LIMITS;
}

export function pricesOf(plan: Pick<DbSupport.Plan, 'code' | 'prices'>): PlanPrices {
  if (validatePlanPrices(plan.prices).length === 0) return plan.prices as unknown as PlanPrices;
  logger.error(`Precios invalidos en el plan "${plan.code}": no se ofrece ningun periodo`);
  return NO_PRICES;
}

export const toPlanResource = (plan: DbSupport.Plan): PlanResource => ({
  code: plan.code,
  name: plan.name as unknown as LocalizedText,
  limits: limitsOf(plan),
  prices: pricesOf(plan),
  currency: plan.currency,
  rank: plan.rank,
  isDefault: plan.isDefault,
});

export const toAdminPlanResource = (plan: DbSupport.Plan): AdminPlanResource => ({
  ...toPlanResource(plan),
  active: plan.active,
  updatedAt: plan.updatedAt,
});
