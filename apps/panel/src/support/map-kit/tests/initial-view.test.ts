import { describe, expect, it } from 'vitest';
import { parseCenter } from '../initial-view';

describe('vista inicial del mapa', () => {
  it('lee "lat,lng,zoom"', () => {
    expect(parseCenter('-33.45, -70.66, 12')).toEqual({ lat: -33.45, lng: -70.66, zoom: 12 });
    expect(parseCenter('10,20')).toEqual({ lat: 10, lng: 20, zoom: 10 });
  });

  it('un valor mal escrito cae a Santiago en vez de dejar un mapa en blanco', () => {
    for (const bad of ['', 'x,y,z', '95,0,5', '0,200,5']) expect(parseCenter(bad)).toEqual({ lat: -33.45, lng: -70.66, zoom: 10 });
    expect(parseCenter('10,20,99').zoom).toBe(10);
  });
});
