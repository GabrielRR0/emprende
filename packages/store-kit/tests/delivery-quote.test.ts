import { describe, expect, it, vi } from 'vitest';
import type { StoreDeliveryQuote } from '@app/shared';
import { useDeliveryQuote } from '../src/vue/useDeliveryQuote';
import { StoreApiError } from '../src/api';

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((ok, fail) => {
    resolve = ok;
    reject = fail;
  });
  return { promise, resolve, reject };
};
const covered: StoreDeliveryQuote = { covered: true, zone: null, fee: 2500 };
const outside: StoreDeliveryQuote = { covered: false, zone: null, fee: null };
const A = { lat: -33.4, lng: -70.6 };
const B = { lat: -33.5, lng: -70.7 };

describe('useDeliveryQuote (punto del mapa -> cobertura y costo)', () => {
  it('cotiza el punto y marca pending solo mientras espera', async () => {
    const pending = deferred<StoreDeliveryQuote>();
    const quote = useDeliveryQuote(() => pending.promise, 'es');
    const run = quote.setPoint(A);
    expect(quote.pending.value).toBe(true);
    pending.resolve(covered);
    await run;
    expect([quote.pending.value, quote.covered.value, quote.quote.value?.fee]).toEqual([false, true, 2500]);
  });

  it('al mover el pin la cobertura anterior se descarta de inmediato (no se envia con la de otro punto)', async () => {
    const second = deferred<StoreDeliveryQuote>();
    const fn = vi.fn().mockResolvedValueOnce(covered).mockReturnValueOnce(second.promise);
    const quote = useDeliveryQuote(fn, 'es');
    await quote.setPoint(A);
    expect(quote.covered.value).toBe(true);
    const run = quote.setPoint(B);
    expect(quote.quote.value).toBeNull();
    expect(quote.covered.value).toBe(false);
    expect(quote.pending.value).toBe(true);
    second.resolve(outside);
    await run;
    expect(quote.covered.value).toBe(false);
    expect(quote.quote.value).toEqual(outside);
  });

  it('una respuesta tardia de un punto viejo no pisa a la del punto nuevo', async () => {
    const slowA = deferred<StoreDeliveryQuote>();
    const fn = vi.fn().mockReturnValueOnce(slowA.promise).mockResolvedValueOnce(outside);
    const quote = useDeliveryQuote(fn, 'es');
    const first = quote.setPoint(A);
    await quote.setPoint(B);
    slowA.resolve(covered);
    await first;
    expect(quote.point.value).toEqual(B);
    expect(quote.quote.value).toEqual(outside);
    expect(quote.pending.value).toBe(false);
  });

  it('quitar el punto limpia todo y no pide nada', async () => {
    const fn = vi.fn().mockResolvedValue(covered);
    const quote = useDeliveryQuote(fn, 'es');
    await quote.setPoint(A);
    await quote.setPoint(null);
    expect([quote.point.value, quote.quote.value, quote.pending.value]).toEqual([null, null, false]);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('si la cotizacion falla muestra el error, deja de esperar y no queda cubierto', async () => {
    const quote = useDeliveryQuote(async () => { throw new StoreApiError(0, 'NETWORK', 'x'); }, 'es');
    await quote.setPoint(A);
    expect(quote.error.value).not.toBe('');
    expect([quote.pending.value, quote.covered.value]).toEqual([false, false]);
  });
});
