import type { LocalizedText, PlanLimits, PlanPrices } from '@app/shared';
import { api } from '@/lib/api';

/** Espejo de PlanResource / PlanListResource del API (modules/plans/contracts/resources). */
export interface Plan {
  code: string;
  name: LocalizedText;
  limits: PlanLimits;
  /** Centavos por periodo; null = ese periodo no se ofrece. */
  prices: PlanPrices;
  currency: string;
  rank: number;
  isDefault: boolean;
}
export interface PlanList {
  items: Plan[];
  /** false = beta: no se cobra y los planes de pago aun no se pueden contratar. */
  billingEnabled: boolean;
}

export const planService = { list: () => api<PlanList>('/plans') };
