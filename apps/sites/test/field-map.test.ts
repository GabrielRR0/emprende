import { describe, expect, it } from 'vitest';
import { fieldMap, normalizeText } from '../src/lib/field-map';

const IMG = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';
const page = {
  key: 'home',
  sections: [
    { key: 'hero', content: { title: { es: 'Hola  mundo', en: 'Hello world' }, image: IMG, ctaUrl: 'https://wa.me/1' } },
    { key: 'servicios', content: { items: [{ title: { es: 'Corte' }, text: { es: 'Rapido' } }, { title: { es: 'Color' } }] } },
    { key: 'otra', content: { title: { es: 'Hola mundo' } } },
  ],
};

describe('tabla de campos de la vista previa', () => {
  it('relaciona cada texto con su seccion y campo, normalizando los espacios', () => {
    const map = fieldMap(page, 'es');
    expect(map['Hola mundo']).toEqual({ section: 'hero', field: 'title' });
    expect(normalizeText('  a \n  b ')).toBe('a b');
  });

  it('las fotos se identifican por su id, y las URLs y otros textos sueltos no entran', () => {
    const map = fieldMap(page, 'es');
    expect(map[`img:${IMG}`]).toEqual({ section: 'hero', field: 'image' });
    expect(Object.keys(map).some((key) => key.includes('wa.me'))).toBe(false);
  });

  it('en una lista el campo lleva fila y subcampo (0 = primera fila)', () => {
    const map = fieldMap(page, 'es');
    expect(map.Corte).toEqual({ section: 'servicios', field: 'items.0.title' });
    expect(map.Color).toEqual({ section: 'servicios', field: 'items.1.title' });
  });

  it('si dos campos dicen lo mismo gana el primero, y en ingles usa el texto en ingles (o el espanol si falta)', () => {
    expect(fieldMap(page, 'es')['Hola mundo']!.section).toBe('hero');
    const en = fieldMap(page, 'en');
    expect(en['Hello world']).toEqual({ section: 'hero', field: 'title' });
    expect(en.Corte).toEqual({ section: 'servicios', field: 'items.0.title' });
  });
});
