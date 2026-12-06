import type { LocalizedText, PlanLimits, PlanPrices } from '@app/shared';

/** Un plan como lo ve cualquiera (pantalla "Mi plan" y comparativa). */
export interface PlanResource {
  code: string;
  name: LocalizedText;
  /** Todas las claves de PLAN_LIMIT_KEYS; null en un conteo = ilimitado. */
  limits: PlanLimits;
  /** Centavos por periodo; null = ese periodo no se ofrece. */
  prices: PlanPrices;
  currency: string;
  /** Orden de menor a mayor (tambien define el "plan minimo" de una plantilla). */
  rank: number;
  /** Con este plan nace todo sitio nuevo. */
  isDefault: boolean;
}

/** Planes que se ofrecen hoy. */
export interface PlanListResource {
  items: PlanResource[];
  /** false = beta: no se cobra y los planes de pago aun no se pueden contratar. */
  billingEnabled: boolean;
}

/** Un plan visto por el admin. */
export interface AdminPlanResource extends PlanResource {
  /** false = no se ofrece a sitios nuevos (los que lo tienen lo conservan). */
  active: boolean;
  updatedAt: Date;
}
