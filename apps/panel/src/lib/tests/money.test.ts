import { describe, expect, it } from 'vitest';
import { fromMinorUnits, toMinorUnits } from '../money';

describe('toMinorUnits', () => {
  it('CLP (sin decimales): enteros y miles; nada de fracciones', () => {
    expect([toMinorUnits('1990', 'CLP'), toMinorUnits('12.990', 'CLP'), toMinorUnits('1,234,567', 'CLP'), toMinorUnits(' 0 ', 'CLP')]).toEqual([1990, 12990, 1234567, 0]);
    expect([toMinorUnits('12,5', 'CLP'), toMinorUnits('12.5', 'CLP'), toMinorUnits('1.99', 'CLP')]).toEqual([null, null, null]);
  });

  it('USD (2 decimales): coma o punto decimal y miles agrupados', () => {
    expect([toMinorUnits('12.99', 'USD'), toMinorUnits('12,5', 'USD'), toMinorUnits('1.234,50', 'USD'), toMinorUnits('1,234.50', 'USD'), toMinorUnits('7', 'USD')]).toEqual([1299, 1250, 123450, 123450, 700]);
    expect(toMinorUnits('1.234.567', 'USD')).toBe(123456700);
    // "1.234" puede ser 1234 o 1,234: con plata no se adivina.
    expect([toMinorUnits('1.234', 'USD'), toMinorUnits('1,234', 'USD')]).toEqual([null, null]);
  });

  it('lo invalido da null: vacio, letras, signos, demasiados decimales, grupos raros y montos fuera de tope', () => {
    for (const bad of ['', 'abc', '-5', '12.999', '1.2.3', '1,2,3,4', '12..5', '1e5', '99999999999', '1.234.5']) expect(toMinorUnits(bad, 'USD'), bad).toBeNull();
    expect(toMinorUnits('2.000.000.000', 'CLP')).toBeNull();
  });
});

describe('fromMinorUnits', () => {
  it('es la inversa para mostrar en el campo', () => {
    expect([fromMinorUnits(12990, 'CLP'), fromMinorUnits(1299, 'USD'), fromMinorUnits(700, 'USD')]).toEqual(['12990', '12.99', '7.00']);
    expect(toMinorUnits(fromMinorUnits(1299, 'USD'), 'USD')).toBe(1299);
  });
});
