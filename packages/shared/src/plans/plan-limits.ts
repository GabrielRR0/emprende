/**
 * Catalogo CERRADO de limites de un plan. El admin los edita sin deploy, pero solo estas claves existen:
 * una clave desconocida o un valor fuera de tipo se rechaza (validatePlanLimits).
 *   count: entero >= 0, o null = ilimitado
 *   flag:  true / false
 */
export const PLAN_LIMIT_KEYS = {
  sites: { kind: 'count', label: { es: 'Sitios por cuenta', en: 'Sites per account' } },
  pages: { kind: 'count', label: { es: 'Paginas por sitio', en: 'Pages per site' } },
  items: { kind: 'count', label: { es: 'Productos o servicios', en: 'Products or services' } },
  storageMb: { kind: 'count', label: { es: 'Espacio para imagenes (MB)', en: 'Image storage (MB)' } },
  locations: { kind: 'count', label: { es: 'Sedes', en: 'Locations' } },
  deliveryZones: { kind: 'count', label: { es: 'Zonas de entrega', en: 'Delivery zones' } },
  customDomain: { kind: 'flag', label: { es: 'Dominio propio', en: 'Custom domain' } },
  hideBadge: { kind: 'flag', label: { es: 'Ocultar "hecho con"', en: 'Hide "made with"' } },
} as const;

export type PlanLimitKey = keyof typeof PLAN_LIMIT_KEYS;
export type PlanCountKey = { [K in PlanLimitKey]: (typeof PLAN_LIMIT_KEYS)[K]['kind'] extends 'count' ? K : never }[PlanLimitKey];
export type PlanFlagKey = Exclude<PlanLimitKey, PlanCountKey>;

/** Limites completos de un plan: todas las claves, siempre. */
export type PlanLimits = { [K in PlanCountKey]: number | null } & { [K in PlanFlagKey]: boolean };

/** Mayor numero que se acepta en un limite (evita valores absurdos que desborden la columna o los calculos). */
export const PLAN_LIMIT_MAX = 1_000_000;

/** Periodos de cobro de los planes de pago. */
export const BILLING_PERIODS = ['monthly', 'semiannual', 'yearly'] as const;
export type BillingPeriod = (typeof BILLING_PERIODS)[number];

/** Precio en centavos por periodo; null = ese periodo no se ofrece. */
export type PlanPrices = Record<BillingPeriod, number | null>;

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Problemas de un objeto de limites (vacio = valido). Exige TODAS las claves y ninguna otra. */
export function validatePlanLimits(input: unknown): string[] {
  if (!isPlainObject(input)) return ['Los limites deben ser un objeto'];
  const problems: string[] = [];
  for (const key of Object.keys(input)) {
    if (!Object.hasOwn(PLAN_LIMIT_KEYS, key)) problems.push(`"${key}" no es un limite conocido`);
  }
  for (const [key, def] of Object.entries(PLAN_LIMIT_KEYS)) {
    const value = input[key];
    if (value === undefined) problems.push(`Falta el limite "${key}"`);
    else if (def.kind === 'flag' && typeof value !== 'boolean') problems.push(`"${key}" debe ser true o false`);
    else if (def.kind === 'count' && value !== null && !(Number.isInteger(value) && (value as number) >= 0 && (value as number) <= PLAN_LIMIT_MAX)) {
      problems.push(`"${key}" debe ser un entero entre 0 y ${PLAN_LIMIT_MAX}, o null (ilimitado)`);
    }
  }
  return problems;
}

/** Problemas de un objeto de precios (vacio = valido). */
export function validatePlanPrices(input: unknown): string[] {
  if (!isPlainObject(input)) return ['Los precios deben ser un objeto'];
  const problems: string[] = [];
  for (const key of Object.keys(input)) {
    if (!(BILLING_PERIODS as readonly string[]).includes(key)) problems.push(`"${key}" no es un periodo conocido`);
  }
  for (const period of BILLING_PERIODS) {
    const value = input[period];
    if (value === undefined) problems.push(`Falta el precio "${period}"`);
    else if (value !== null && !(Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 100_000_000)) {
      problems.push(`"${period}" debe ser un entero de centavos >= 0, o null (no se ofrece)`);
    }
  }
  return problems;
}

/** ¿Cabe `adding` mas si ya hay `current`? null = ilimitado. */
export const withinLimit = (limit: number | null, current: number, adding = 1): boolean => limit === null || current + adding <= limit;
