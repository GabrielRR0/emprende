import { formatMoney, isCurrency } from '@app/shared';

/** Ancho (0 a 100) de una barra respecto al mayor de la lista; una cifra mayor que 0 siempre deja una barra visible. */
export const barWidth = (count: number, max: number): number => (max <= 0 || count <= 0 ? 0 : Math.max(4, Math.round((count / max) * 100)));

/** `2026-12` -> "dic 2026" / "Dec 2026" (UTC: el mes viene del servidor, no de la zona del navegador). */
export const monthLabel = (month: string, locale: 'es' | 'en'): string => {
  const [year, number] = month.split('-').map(Number);
  return new Intl.DateTimeFormat(locale, { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(year, number - 1, 1)));
};

/** Monto en la unidad menor de su moneda; una moneda que el panel no conoce se muestra como "monto CODIGO", sin inventar decimales. */
export const money = (amount: number, currency: string, locale: 'es' | 'en'): string => (isCurrency(currency) ? formatMoney(amount, currency, locale) : `${amount} ${currency}`);

/** Fecha y hora de la ultima actualizacion, en la zona del navegador. */
export const whenLabel = (iso: string, locale: 'es' | 'en'): string => new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
