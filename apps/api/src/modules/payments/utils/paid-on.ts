/** Dias hacia atras que se acepta como fecha de un pago (un reporte de hace mas de un ano no es de este pedido). */
export const PAID_ON_MAX_AGE_DAYS = 366;

/**
 * Fecha del pago como Date (UTC, sin hora) o null si no es una fecha real o esta fuera de rango. Se acepta hasta un dia
 * "en el futuro" por la diferencia de husos horarios entre el comprador y el servidor.
 */
export function parsePaidOn(value: string, now = new Date()): Date | null {
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return null;
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const day = 24 * 60 * 60 * 1000;
  if (date.getTime() > today + day || date.getTime() < today - PAID_ON_MAX_AGE_DAYS * day) return null;
  return date;
}
