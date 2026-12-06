import { DbSupport } from '@/support/db';

/** Quien debe tener passkey o 2FA, y cuanto tiempo tienen para activarlo. Un solo lugar para cambiarlo. */
export const SECOND_FACTOR_POLICY = {
  /** Obligatorio solo para el admin de la plataforma. Para emprendedores es recomendado (registro sin friccion). */
  requiredRoles: [DbSupport.Role.ADMIN] as readonly DbSupport.Role[],
  /** Roles que deben activarlo YA (sin plazo de gracia). */
  immediateRoles: [DbSupport.Role.ADMIN] as readonly DbSupport.Role[],
  /**
   * Dias de gracia para cuentas que reciben el rol despues (ej. un emprendedor ascendido a admin): se cuentan desde
   * que se emite su proximo token.
   */
  graceDays: 7,
  /** Minutos que vale una verificacion del segundo factor para las acciones sensibles (@RecentTwoFactor). */
  recentMinutes: 5,
} as const;
