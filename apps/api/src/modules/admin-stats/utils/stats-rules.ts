/** Reglas puras del resumen del admin (fechas y relleno de meses): se prueban sin base de datos. */

export const WINDOW_DAYS = 30;
export const MONTHS_SHOWN = 6;
export const LIST_SIZE = 8;

const DAY_MS = 86_400_000;

/** Inicio de la ventana de pedidos: `days` dias antes de `now`. */
export const windowStart = (now: Date, days = WINDOW_DAYS): Date => new Date(now.getTime() - days * DAY_MS);

const monthKey = (year: number, month: number): string => `${year}-${String(month + 1).padStart(2, '0')}`;

/** Los ultimos `count` meses (UTC, del mas viejo al actual), como `2026-12`. */
export const lastMonths = (now: Date, count = MONTHS_SHOWN): string[] =>
  Array.from({ length: count }, (_, i) => {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (count - 1 - i), 1));
    return monthKey(date.getUTCFullYear(), date.getUTCMonth());
  });

/** Primer instante (UTC) del mes mas viejo mostrado: de ahi se cuentan los registros. */
export const monthsStart = (now: Date, count = MONTHS_SHOWN): Date => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (count - 1), 1));

/** Una fila por mes mostrado: los meses sin registros valen 0 y lo que cae fuera de la lista se descarta. */
export const fillMonths = (rows: ReadonlyArray<{ month: string; count: number }>, months: readonly string[]): Array<{ month: string; count: number }> => {
  const byMonth = new Map(rows.map((row) => [row.month, row.count]));
  return months.map((month) => ({ month, count: byMonth.get(month) ?? 0 }));
};
