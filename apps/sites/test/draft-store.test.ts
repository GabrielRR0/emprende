import type { SiteData } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { DRAFT_MAX, DRAFT_TTL_MS, getDraft, parseDraft, putDraft } from '../src/lib/draft-store';

const site = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
  slug: 'mi-sitio',
  origin: 'http://localhost:4321/s/mi-sitio',
  name: 'Mi sitio',
  category: 'productos',
  templateId: 'productos-regalos',
  theme: { primary: '#1f6feb', accent: '#f59e0b', font: 'system' },
  locales: ['es'],
  pages: [{ key: 'home', sections: [{ key: 'hero', content: { title: { es: 'Hola' } } }] }],
  currency: 'CLP',
  store: { templateId: 'tienda-x' },
  badge: true,
  version: 3,
  publishedAt: '2026-01-01T00:00:00.000Z',
  ...over,
});
const valid = () => parseDraft(site()) as SiteData;

describe('borradores de la vista previa del editor', () => {
  it('acepta un sitio valido y descarta la tienda y todo campo que no conoce', () => {
    const parsed = parseDraft(site({ extra: '<script>', owner: 'x' }));
    expect(parsed?.name).toBe('Mi sitio');
    expect(parsed?.store).toBeNull();
    expect(parsed).not.toHaveProperty('extra');
    expect(parsed).not.toHaveProperty('owner');
  });

  it('rechaza formas invalidas: colores que no son #rrggbb, tipografias desconocidas y secciones mal formadas', () => {
    expect(parseDraft(null)).toBeNull();
    expect(parseDraft(site({ theme: { primary: 'red;background:url(x)', accent: '#f59e0b', font: 'system' } }))).toBeNull();
    expect(parseDraft(site({ theme: { primary: '#1f6feb', accent: '#f59e0b', font: 'comic' } }))).toBeNull();
    expect(parseDraft(site({ pages: [{ key: 'home', sections: [{ key: 'hero', content: 'texto' }] }] }))).toBeNull();
    expect(parseDraft(site({ pages: Array.from({ length: 21 }, (_, i) => ({ key: `p${i}`, sections: [] })) }))).toBeNull();
    expect(parseDraft(site({ locales: ['en'] }))).toBeNull();
  });

  it('guarda y lee por id; con el mismo id reemplaza el borrador en vez de crear otro', () => {
    const id = putDraft(valid());
    expect(getDraft(id)?.name).toBe('Mi sitio');
    const again = putDraft({ ...valid(), name: 'Otro nombre' }, id);
    expect(again).toBe(id);
    expect(getDraft(id)?.name).toBe('Otro nombre');
  });

  it('un id que no existe o no tiene la forma de un id no devuelve nada (y no se puede adivinar otro)', () => {
    expect(getDraft('0'.repeat(24))).toBeNull();
    expect(getDraft('../../etc/passwd')).toBeNull();
    const id = putDraft(valid(), 'ffffffffffffffffffffffff');
    expect(id).not.toBe('ffffffffffffffffffffffff');
  });

  it('un borrador vence a los 30 minutos', () => {
    const now = Date.now();
    const id = putDraft(valid(), null, now);
    expect(getDraft(id, now + DRAFT_TTL_MS - 1)).not.toBeNull();
    expect(getDraft(id, now + DRAFT_TTL_MS + 1)).toBeNull();
  });

  it('con el tope lleno se descarta el mas viejo, no el recien tocado', () => {
    const first = putDraft(valid());
    const ids = Array.from({ length: DRAFT_MAX - 1 }, () => putDraft(valid()));
    putDraft(valid(), first); // se toca el primero: pasa a ser el mas reciente
    const extra = putDraft(valid());
    expect(getDraft(first)).not.toBeNull();
    expect(getDraft(extra)).not.toBeNull();
    expect(ids.filter((id) => getDraft(id) !== null).length).toBe(DRAFT_MAX - 2);
  });
});
