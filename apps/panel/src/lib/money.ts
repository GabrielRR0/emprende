import { CURRENCIES, MAX_AMOUNT, type CurrencyCode } from '@app/shared';

const GROUPED = /^\d{1,3}([.,]\d{3})+$/;

/**
 * Lo que escribe la persona ("12.990", "12,5", "1.234,50", "1990") -> unidad menor entera de la moneda (centavos), o null
 * si no sirve. Reglas:
 *  - Sin decimales (CLP): solo enteros; "12.990" son miles. "12,5" no es valido.
 *  - Con decimales: si hay punto y coma, el ULTIMO es el decimal; con un solo separador, es decimal si lo que sigue cabe
 *    en los decimales de la moneda ("12,5", "12.99"). Un solo separador seguido de 3 digitos ("1.234") es ambiguo y se rechaza.
 * Nunca usa flotantes para el resultado.
 */
export function toMinorUnits(text: string, currency: CurrencyCode): number | null {
  const { digits } = CURRENCIES[currency];
  const value = text.trim().replace(/\s/g, '');
  if (!/^[\d.,]+$/.test(value)) return null;
  let integer: string;
  let fraction = '';
  // Con decimales, "1.234" es ambiguo (¿1234 o 1,234?) y con plata no se adivina: se pide escribirlo claro ("1234" o "1.234,00").
  const ambiguous = digits > 0 && GROUPED.test(value) && (value.match(/[.,]/g) ?? []).length === 1;
  if (ambiguous) return null;
  if (/^\d+$/.test(value) || GROUPED.test(value)) {
    integer = value.replace(/[.,]/g, '');
  } else if (digits === 0) {
    return null;
  } else {
    const at = Math.max(value.lastIndexOf(','), value.lastIndexOf('.'));
    const head = value.slice(0, at);
    fraction = value.slice(at + 1);
    // Antes del decimal solo puede haber miles bien agrupados (o nada) y no el mismo separador otra vez.
    if (!/^\d+$/.test(fraction) || fraction.length === 0 || fraction.length > digits) return null;
    if (!(/^\d+$/.test(head) || GROUPED.test(head)) || head.includes(value[at]!)) return null;
    integer = head.replace(/[.,]/g, '');
  }
  const amount = Number(integer) * 10 ** digits + Number(fraction.padEnd(digits, '0') || 0);
  return Number.isSafeInteger(amount) && amount <= MAX_AMOUNT ? amount : null;
}

/** Unidad menor -> lo que se muestra en un campo de edicion ("12990" en CLP; "12.99" en USD). */
export function fromMinorUnits(amount: number, currency: CurrencyCode): string {
  const { digits } = CURRENCIES[currency];
  return digits === 0 ? String(amount) : (amount / 10 ** digits).toFixed(digits);
}
