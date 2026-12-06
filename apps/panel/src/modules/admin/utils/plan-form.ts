import { BILLING_PERIODS, PLAN_LIMIT_KEYS, PLAN_LIMIT_MAX, isCurrency, type CurrencyCode, type PlanLimitKey, type PlanLimits, type PlanPrices } from '@app/shared';
import { fromMinorUnits, toMinorUnits } from '@/lib/money';
import type { AdminPlan, PlanChanges } from '../services/admin.service';

/** Lo que se escribe en el formulario de un plan (todo texto). */
export interface PlanForm {
  nameEs: string;
  nameEn: string;
  rank: string;
  active: boolean;
  isDefault: boolean;
  /** Topes numericos: texto, o `unlimited` (null en el API). */
  counts: Record<string, { unlimited: boolean; value: string }>;
  flags: Record<string, boolean>;
  /** Precio por periodo en la moneda del plan; vacio = ese periodo no se ofrece. */
  prices: Record<string, string>;
}

const currencyOf = (plan: AdminPlan): CurrencyCode => (isCurrency(plan.currency) ? plan.currency : 'USD');

export function formFromPlan(plan: AdminPlan): PlanForm {
  const counts: PlanForm['counts'] = {};
  const flags: PlanForm['flags'] = {};
  for (const key of Object.keys(PLAN_LIMIT_KEYS) as PlanLimitKey[]) {
    const value = plan.limits[key];
    if (typeof value === 'boolean') flags[key] = value;
    else counts[key] = { unlimited: value === null, value: value === null ? '' : String(value) };
  }
  const prices: PlanForm['prices'] = {};
  for (const period of BILLING_PERIODS) prices[period] = plan.prices[period] === null ? '' : fromMinorUnits(plan.prices[period]!, currencyOf(plan));
  return { nameEs: plan.name.es, nameEn: plan.name.en ?? '', rank: String(plan.rank), active: plan.active, isDefault: plan.isDefault, counts, flags, prices };
}

export type PlanProblem = 'name' | 'rank' | `limit:${string}` | `price:${string}`;

/** Formulario -> cambios para el API, o los campos que no sirven (nada se manda si hay alguno). */
export function buildPlanChanges(form: PlanForm, plan: AdminPlan): { changes: PlanChanges; problems: [] } | { changes: null; problems: PlanProblem[] } {
  const problems: PlanProblem[] = [];
  const nameEs = form.nameEs.trim();
  const nameEn = form.nameEn.trim();
  if (!nameEs || nameEs.length > 40 || nameEn.length > 40) problems.push('name');
  const rank = /^\d+$/.test(form.rank.trim()) ? Number(form.rank.trim()) : -1;
  if (rank < 0 || rank > 1000) problems.push('rank');

  const limits: Record<string, number | boolean | null> = { ...form.flags };
  for (const [key, count] of Object.entries(form.counts)) {
    if (count.unlimited) limits[key] = null;
    else if (/^\d+$/.test(count.value.trim()) && Number(count.value.trim()) <= PLAN_LIMIT_MAX) limits[key] = Number(count.value.trim());
    else problems.push(`limit:${key}`);
  }
  const prices: Record<string, number | null> = {};
  for (const period of BILLING_PERIODS) {
    const text = form.prices[period]?.trim() ?? '';
    if (!text) prices[period] = null;
    else {
      const amount = toMinorUnits(text, currencyOf(plan));
      if (amount === null) problems.push(`price:${period}`);
      else prices[period] = amount;
    }
  }
  if (problems.length > 0) return { changes: null, problems };
  return {
    problems: [],
    changes: { name: nameEn ? { es: nameEs, en: nameEn } : { es: nameEs }, limits: limits as unknown as PlanLimits, prices: prices as unknown as PlanPrices, active: form.active, isDefault: form.isDefault, rank },
  };
}
