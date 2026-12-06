import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api';
import { useSiteCurrency } from '../composables/useSiteCurrency';
import { sitesService, type Site } from '../services/sites.service';

vi.mock('../services/sites.service', () => ({ sitesService: { get: vi.fn(), changeCurrency: vi.fn() } }));

const service = vi.mocked(sitesService);
const site = (currency: string) => ({ id: 's1', currency }) as Site;
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((ok) => (resolve = ok));
  return { promise, resolve };
};

beforeEach(() => {
  vi.clearAllMocks();
  service.get.mockResolvedValue(site('CLP'));
});

describe('useSiteCurrency', () => {
  it('un doble clic manda un solo cambio (el candado se toma antes de esperar)', async () => {
    const pending = deferred<Site>();
    service.changeCurrency.mockReturnValue(pending.promise);
    const data = useSiteCurrency('s1');
    await data.load();
    const a = data.setCurrency('USD');
    const b = data.setCurrency('VES');
    expect(service.changeCurrency).toHaveBeenCalledTimes(1);
    expect(service.changeCurrency).toHaveBeenCalledWith('s1', 'USD');
    await b;
    pending.resolve(site('USD'));
    await a;
    expect(data.site.value?.currency).toBe('USD');
    expect(data.saved.value).toBe(true);
  });

  it('si el API rechaza (pedidos abiertos) la moneda sigue siendo la real y se muestra el error', async () => {
    service.changeCurrency.mockRejectedValue(new ApiError(409, 'OPEN_ORDERS', 'Hay pedidos abiertos'));
    const data = useSiteCurrency('s1');
    await data.load();
    await data.setCurrency('USD');
    expect(data.site.value?.currency).toBe('CLP');
    expect(data.error.value).not.toBe('');
    expect(data.saved.value).toBe(false);
    expect(data.saving.value).toBe(false);
  });

  it('elegir la moneda que ya tiene no llama al API; y una carga vieja no pisa a la nueva', async () => {
    const slow = deferred<Site>();
    service.get.mockReturnValueOnce(slow.promise).mockResolvedValueOnce(site('USD'));
    const data = useSiteCurrency('s1');
    const first = data.load();
    await data.load();
    slow.resolve(site('CLP'));
    await first;
    expect(data.site.value?.currency).toBe('USD');
    await data.setCurrency('USD');
    expect(service.changeCurrency).not.toHaveBeenCalled();
  });
});
