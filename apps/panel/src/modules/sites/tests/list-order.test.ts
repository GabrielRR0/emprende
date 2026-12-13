import { describe, expect, it } from 'vitest';
import { moveItem } from '../utils/list-order';

describe('moveItem', () => {
  const abcd = ['a', 'b', 'c', 'd'];
  it('arrastra hacia abajo y hacia arriba', () => {
    expect(moveItem(abcd, 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moveItem(abcd, 3, 1)).toEqual(['a', 'd', 'b', 'c']);
  });
  it('un paso arriba o abajo equivale a intercambiar vecinos', () => {
    expect(moveItem(abcd, 1, 2)).toEqual(['a', 'c', 'b', 'd']);
    expect(moveItem(abcd, 1, 0)).toEqual(['b', 'a', 'c', 'd']);
  });
  it('fuera de rango, igual posicion o indices raros no cambian nada', () => {
    for (const [from, to] of [[0, 0], [-1, 2], [1, 9], [Number.NaN, 1], [1.5, 2]] as const) expect(moveItem(abcd, from, to)).toEqual(abcd);
  });
  it('no modifica la lista original', () => {
    const original = [...abcd];
    moveItem(abcd, 0, 3);
    expect(abcd).toEqual(original);
  });
});
