import { describe, expect, it } from 'vitest';
import en from '../en';
import es from '../es';
import { errorMessage, initialLocale } from '../index';

const keys = (value: unknown, prefix = ''): string[] =>
  Object.entries(value as Record<string, unknown>).flatMap(([key, item]) => (typeof item === 'string' ? [`${prefix}${key}`] : keys(item, `${prefix}${key}.`)));

describe('i18n del panel', () => {
  it('es y en tienen exactamente las mismas claves', () => {
    expect(keys(en).sort()).toEqual(keys(es).sort());
  });

  it('idioma inicial: el guardado, luego el del navegador, si no espanol', () => {
    expect([initialLocale('en', 'es-CL'), initialLocale(null, 'en-US'), initialLocale(null, 'fr'), initialLocale('xx', 'es')]).toEqual(['en', 'en', 'es', 'es']);
  });

  it('un error se muestra por su codigo; sin codigo, el mensaje del API (4xx); un 5xx, el generico', () => {
    expect(errorMessage({ code: 'SLUG_TAKEN', status: 409, message: 'x' })).toBe(es.errors.SLUG_TAKEN);
    expect(errorMessage({ status: 400, message: 'Nombre invalido' })).toBe('Nombre invalido');
    expect(errorMessage({ status: 500, message: 'boom' })).toBe(es.errors.generic);
    expect(errorMessage(new Error('x'))).toBe(es.errors.generic);
  });
});
