import { describe, expect, it } from 'vitest';
import { requestTarget } from '../src/lib/request-target';

const BASE = 'https://mitienda.site';

describe('requestTarget: que pide cada Host', () => {
  it.each([
    ['mitienda.site', { kind: 'landing' }],
    ['MiTienda.site:443', { kind: 'landing' }],
    ['ana.mitienda.site', { kind: 'site', slug: 'ana' }],
    ['Ana.MiTienda.site.', { kind: 'site', slug: 'ana' }],
    ['www.mitienda.site', { kind: 'redirect', location: BASE }],
    ['x.ana.mitienda.site', { kind: 'unknown' }],
    ['admin.mitienda.site', { kind: 'unknown' }],
    ['a--b.mitienda.site', { kind: 'unknown' }],
    ['ana.otro.com', { kind: 'unknown' }],
    ['mitienda.site.evil.com', { kind: 'unknown' }],
    ['ana mitienda.site', { kind: 'unknown' }],
    ['', { kind: 'unknown' }],
  ])('%s', (host, expected) => expect(requestTarget(BASE, host)).toEqual(expected));

  it('sin cabecera Host no hay sitio', () => expect(requestTarget(BASE, null)).toEqual({ kind: 'unknown' }));
});
