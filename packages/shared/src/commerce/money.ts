/**
 * Monedas que puede elegir un sitio. Los montos se guardan SIEMPRE como enteros en la unidad menor de la moneda
 * (centavos; en CLP la unidad menor es el peso): nada de decimales flotantes en precios ni totales.
 */
export const CURRENCIES = {
  CLP: { digits: 0, symbol: '$' },
  USD: { digits: 2, symbol: 'US$' },
  EUR: { digits: 2, symbol: '€' },
  MXN: { digits: 2, symbol: '$' },
  ARS: { digits: 2, symbol: '$' },
  COP: { digits: 0, symbol: '$' },
  PEN: { digits: 2, symbol: 'S/' },
  VES: { digits: 2, symbol: 'Bs.' },
} as const satisfies Record<string, { digits: number; symbol: string }>;

export type CurrencyCode = keyof typeof CURRENCIES;
export const DEFAULT_CURRENCY: CurrencyCode = 'CLP';
export const isCurrency = (value: unknown): value is CurrencyCode => typeof value === 'string' && Object.hasOwn(CURRENCIES, value);

/** Tope de un monto (unidad menor): cabe holgado en un INTEGER de Postgres. */
export const MAX_AMOUNT = 1_000_000_000;
export const isAmount = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0 && (value as number) <= MAX_AMOUNT;

/** "$12.990", "US$ 12.99"... con el formato del idioma. Para mostrar; nunca para calcular. */
export function formatMoney(amount: number, currency: CurrencyCode, locale: 'es' | 'en' = 'es'): string {
  const { digits } = CURRENCIES[currency];
  return new Intl.NumberFormat(locale === 'es' ? 'es-CL' : 'en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(amount / 10 ** digits);
}
