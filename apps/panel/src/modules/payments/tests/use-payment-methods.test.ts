import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api';
import { usePaymentMethods } from '../composables/usePaymentMethods';
import { paymentsService, type PaymentMethod } from '../services/payments.service';

vi.mock('../services/payments.service', () => ({ paymentsService: { types: vi.fn(), list: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() } }));

const service = vi.mocked(paymentsService);
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((ok) => (resolve = ok));
  return { promise, resolve };
};
const method = (id: string) => ({ id, label: id, active: true }) as PaymentMethod;
const input = { label: 'Cuenta', data: { bank: 'X' }, active: true };

beforeEach(() => {
  vi.clearAllMocks();
  service.types.mockResolvedValue([]);
  service.list.mockResolvedValue([]);
});

describe('usePaymentMethods', () => {
  it('una carga vieja que llega tarde no pisa a la nueva', async () => {
    const slow = deferred<PaymentMethod[]>();
    service.list.mockReturnValueOnce(slow.promise).mockResolvedValueOnce([method('nueva')]);
    const data = usePaymentMethods('s1');
    const first = data.load();
    await data.load();
    slow.resolve([method('vieja')]);
    await first;
    expect(data.methods.value.map((m) => m.id)).toEqual(['nueva']);
  });

  it('un doble clic en guardar crea una sola vez (el candado se toma antes de esperar)', async () => {
    const pending = deferred<PaymentMethod>();
    service.create.mockReturnValue(pending.promise);
    const data = usePaymentMethods('s1');
    const a = data.save(null, 'bank_transfer', input);
    const b = data.save(null, 'bank_transfer', input);
    expect(service.create).toHaveBeenCalledTimes(1);
    expect(service.create).toHaveBeenCalledWith('s1', 'bank_transfer', input);
    expect(await b).toBe(false);
    pending.resolve(method('m1'));
    expect(await a).toBe(true);
    expect(data.busy.value).toBe(false);
  });

  it('despues de guardar recarga la lista real; si el API rechaza, devuelve false con el error y libera el candado', async () => {
    service.update.mockResolvedValue(method('m1'));
    service.list.mockResolvedValueOnce([]).mockResolvedValueOnce([method('m1')]);
    const data = usePaymentMethods('s1');
    await data.load();
    await data.save('m1', 'bank_transfer', input);
    expect(service.update).toHaveBeenCalledWith('s1', 'm1', input);
    expect(data.methods.value.map((m) => m.id)).toEqual(['m1']);

    service.remove.mockRejectedValue(new ApiError(403, 'X', 'no'));
    expect(await data.remove('m1')).toBe(false);
    expect(data.error.value).not.toBe('');
    expect(data.busy.value).toBe(false);
  });

  it('activar o desactivar solo manda ese cambio', async () => {
    service.update.mockResolvedValue(method('m1'));
    const data = usePaymentMethods('s1');
    await data.setActive(method('m1'), false);
    expect(service.update).toHaveBeenCalledWith('s1', 'm1', { active: false });
  });
});
