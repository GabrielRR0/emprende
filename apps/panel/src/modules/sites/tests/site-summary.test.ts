import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';
import { catalogService } from '@/modules/catalog';
import { locationsService } from '@/modules/locations';
import { ordersService } from '@/modules/orders';
import { paymentsService } from '@/modules/payments';
import { useSiteSummary } from '../composables/useSiteSummary';

vi.mock('@/modules/catalog', () => ({ catalogService: { list: vi.fn() } }));
vi.mock('@/modules/locations', () => ({ locationsService: { places: vi.fn() } }));
vi.mock('@/modules/orders', () => ({ ordersService: { list: vi.fn() } }));
vi.mock('@/modules/payments', () => ({ paymentsService: { list: vi.fn() } }));

const orders = vi.mocked(ordersService);
const catalog = vi.mocked(catalogService);
const payments = vi.mocked(paymentsService);
const places = vi.mocked(locationsService);
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((ok) => {
    resolve = ok;
  });
  return { promise, resolve };
};
function fill(opts: { pending?: number; more?: boolean; products?: number; methods?: { active: boolean }[]; places?: number } = {}) {
  orders.list.mockResolvedValue({ items: Array(opts.pending ?? 0).fill({}), nextCursor: opts.more ? 'c' : null } as never);
  catalog.list.mockResolvedValue({ items: [], nextCursor: null, total: opts.products ?? 0, limit: 20 });
  payments.list.mockResolvedValue((opts.methods ?? []) as never);
  places.places.mockResolvedValue({ items: Array(opts.places ?? 0).fill({}), limit: 5 } as never);
}

beforeEach(() => vi.clearAllMocks());

describe('inicio del sitio', () => {
  it('un sitio nuevo tiene 0% y el primer paso pendiente es publicar', async () => {
    fill();
    const view = useSiteSummary(ref('s1'), ref(false));
    await view.load();
    expect(view.progress.value).toBe(0);
    expect(view.nextStep.value?.key).toBe('publish');
    expect(orders.list).toHaveBeenCalledWith('s1', 'PENDING');
  });

  it('cuenta solo los metodos de cobro activos y avanza el porcentaje', async () => {
    fill({ products: 3, methods: [{ active: true }, { active: false }], places: 0 });
    const view = useSiteSummary(ref('s1'), ref(true));
    await view.load();
    expect(view.data.value?.paymentMethods).toBe(1);
    expect(view.progress.value).toBe(75);
    expect(view.nextStep.value?.key).toBe('place');
  });

  it('con todo hecho no queda siguiente paso', async () => {
    fill({ products: 1, methods: [{ active: true }], places: 2 });
    const view = useSiteSummary(ref('s1'), ref(true));
    await view.load();
    expect(view.progress.value).toBe(100);
    expect(view.nextStep.value).toBeNull();
  });

  it('avisa que hay mas pedidos pendientes que la primera pagina', async () => {
    fill({ pending: 20, more: true });
    const view = useSiteSummary(ref('s1'), ref(false));
    await view.load();
    expect(view.data.value).toMatchObject({ pendingOrders: 20, pendingMore: true });
  });

  it('si una consulta falla muestra el error y no cifras a medias', async () => {
    fill();
    payments.list.mockRejectedValue(new Error('boom'));
    const view = useSiteSummary(ref('s1'), ref(false));
    await view.load();
    expect(view.error.value).not.toBe('');
    expect(view.data.value).toBeNull();
    expect(view.loading.value).toBe(false);
  });

  it('la respuesta tardia de una carga vieja no pisa a la nueva', async () => {
    const slow = deferred<never>();
    fill({ products: 9 });
    orders.list.mockReturnValueOnce(slow.promise);
    const id = ref('a');
    const view = useSiteSummary(id, ref(false));
    const first = view.load();
    id.value = 'b';
    fill({ products: 2 });
    await view.load();
    slow.resolve({ items: [{}, {}, {}], nextCursor: null } as never);
    await first;
    expect(view.data.value?.products).toBe(2);
    expect(view.data.value?.pendingOrders).toBe(0);
  });
});
