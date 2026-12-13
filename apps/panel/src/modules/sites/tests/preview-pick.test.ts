import { describe, expect, it } from 'vitest';
import { blockKey, fieldOf, fieldSelector, parsePick, topField } from '../utils/preview-pick';

describe('clic en la vista previa', () => {
  it('la llave del bloque es pagina/seccion, igual que la usa el editor', () => {
    expect(blockKey('home', 'hero')).toBe('home/hero');
  });

  it('el selector encuentra el campo suelto y, si es una lista, el primer campo de su primera fila', () => {
    expect(fieldSelector('hero', 'title')).toBe('[id="hero-title"], [id^="hero-title-"]');
    // ids que arma SectionEditor: `${seccion}-${campo}` y `${seccion}-${lista}-${fila}-${subcampo}`
    expect(fieldSelector('services', 'items')).toContain('[id^="services-items-"]');
  });

  it('un clic fuera de un elemento del DOM no marca ningun campo', () => {
    expect(fieldOf(null)).toBe('');
    expect(fieldOf({} as EventTarget)).toBe('');
  });
});

describe('clic en la plantilla real', () => {
  it('convierte el camino de una lista en el id del control', () => {
    expect(fieldSelector('services', 'items.2.title')).toBe('[id="services-items-2-title"], [id^="services-items-2-title-"]');
    expect(topField('items.2.title')).toBe('items');
    expect(topField('title')).toBe('title');
  });
  it('acepta solo mensajes pick con claves de forma valida', () => {
    expect(parsePick({ type: 'pick', section: 'hero', field: 'title' })).toEqual({ section: 'hero', field: 'title' });
    expect(parsePick({ type: 'pick', section: 'hero', field: 'items.0.title' })).toEqual({ section: 'hero', field: 'items.0.title' });
    expect(parsePick({ type: 'pick', section: 'hero' })).toEqual({ section: 'hero', field: '' });
    expect(parsePick({ type: 'pick', section: 'he ro', field: 'x' })).toBeNull();
    expect(parsePick({ type: 'pick', section: 'hero', field: '"] , body' })).toBeNull();
    expect(parsePick({ type: 'other', section: 'hero', field: 'title' })).toBeNull();
    expect(parsePick('pick')).toBeNull();
    expect(parsePick(null)).toBeNull();
  });
});
