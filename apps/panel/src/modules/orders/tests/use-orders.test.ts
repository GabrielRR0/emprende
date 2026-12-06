import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api';
import { useOrder } from '../composables/useOrder';
import { useOrders } from '../composables/useOrders';
import { ordersService, type Order, type OrderList, type OrderSummary } from '../services/orders.service';

vi.mock('../services/orders.service', () => ({ ordersService: { list: vi.fn(), one: vi.fn(), act: vi.fn(), confirmPayment: vi.fn(), rejectPayment: vi.fn() } }));

const service = vi.mocked(ordersService);
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((ok) => (resolve = ok));
  return { promise, resolve };
};
const summary = (id: string) => ({ id, number: 1, status: 'PENDING' }) as OrderSummary;
const page = (ids: string[], nextCursor: string | null = null): OrderList => ({ items: ids.map(summary), nextCursor });
const order = (status: string) => ({ id: 'o1', status, lines: [], payments: [] }) as unknown as Order;

beforeEach(() => {
  vi.clearAllMocks();
  service.list.mockResolvedValue(page([]));
});

describe('useOrders', () => {
  it('una carga vieja (filtro anterior) que llega tarde no pisa a la nueva', async () => {
    const slow = deferred<OrderList>();
    service.list.mockReturnValueOnce(slow.promise).mockResolvedValueOnce(page(['pagado']));
    const data = useOrders('s1');
    const first = data.load();
    data.status.value = 'PAID';
    await data.load();
    slow.resolve(page(['viejo']));
    await first;
    expect(data.items.value.map((o) => o.id)).toEqual(['pagado']);
    expect(service.list).toHaveBeenLastCalledWith('s1', 'PAID');
  });

  it('"ver mas" no duplica pedidos y se descarta si hubo una carga nueva en medio', async () => {
    service.list.mockResolvedValueOnce(page(['a'], 'a'));
    const data = useOrders('s1');
    await data.load();
    const slow = deferred<OrderList>();
    service.list.mockReturnValueOnce(slow.promise);
    const more = data.more();
    service.list.mockResolvedValueOnce(page(['nuevo']));
    await data.load();
    slow.resolve(page(['viejo']));
    await more;
    expect(data.items.value.map((o) => o.id)).toEqual(['nuevo']);

    service.list.mockResolvedValueOnce(page(['a'], 'a'));
    await data.load();
    service.list.mockResolvedValueOnce(page(['a', 'b']));
    await data.more();
    expect(data.items.value.map((o) => o.id)).toEqual(['a', 'b']);
  });
});

describe('useOrder', () => {
  beforeEach(() => service.one.mockResolvedValue(order('PENDING')));

  it('un doble clic en aceptar manda una sola accion y muestra el pedido que devuelve el API', async () => {
    const pending = deferred<Order>();
    service.act.mockReturnValue(pending.promise);
    const data = useOrder('s1', 'o1');
    await data.load();
    const a = data.act('accept');
    const b = data.act('accept');
    expect(service.act).toHaveBeenCalledTimes(1);
    expect(await b).toBe(false);
    pending.resolve(order('ACCEPTED'));
    expect(await a).toBe(true);
    expect(data.order.value?.status).toBe('ACCEPTED');
    expect(data.busy.value).toBe(false);
  });

  it('si el API rechaza la accion muestra el error, libera el candado y relee el pedido (pudo cambiar)', async () => {
    service.act.mockRejectedValue(new ApiError(409, 'ORDER_STATE', 'No se puede'));
    service.one.mockResolvedValueOnce(order('PENDING')).mockResolvedValueOnce(order('CANCELLED'));
    const data = useOrder('s1', 'o1');
    await data.load();
    expect(await data.act('accept')).toBe(false);
    expect(data.error.value).not.toBe('');
    expect(data.busy.value).toBe(false);
    expect(data.order.value?.status).toBe('CANCELLED');
  });

  it('confirmar un pago releer el pedido (pasa a pagado) y no se puede mientras otra accion corre', async () => {
    const pending = deferred<unknown>();
    service.confirmPayment.mockReturnValue(pending.promise);
    service.one.mockResolvedValueOnce(order('ACCEPTED')).mockResolvedValueOnce(order('PAID'));
    const data = useOrder('s1', 'o1');
    await data.load();
    const a = data.confirmPayment('r1');
    expect(await data.rejectPayment('r1', 'no llego')).toBe(false);
    expect(service.rejectPayment).not.toHaveBeenCalled();
    pending.resolve({});
    expect(await a).toBe(true);
    expect(data.order.value?.status).toBe('PAID');
    expect(data.loading.value).toBe(false);
  });

  it('no deja actuar mientras el pedido carga', async () => {
    const data = useOrder('s1', 'o1');
    const loading = data.load();
    expect(await data.act('cancel')).toBe(false);
    expect(service.act).not.toHaveBeenCalled();
    await loading;
  });
});
