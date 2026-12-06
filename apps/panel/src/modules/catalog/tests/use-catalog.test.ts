import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api';
import { useCatalog } from '../composables/useCatalog';
import { catalogService, type CatalogItem, type ItemList } from '../services/catalog.service';

vi.mock('../services/catalog.service', () => ({ catalogService: { list: vi.fn(), categories: vi.fn(), update: vi.fn(), remove: vi.fn() } }));
vi.mock('@/modules/sites', () => ({
  sitesService: { get: vi.fn().mockResolvedValue({ id: 's1', currency: 'CLP', locales: ['es'] }) },
  contentService: { images: vi.fn().mockResolvedValue([]) },
  absoluteUrl: (url: string) => url,
}));

const service = vi.mocked(catalogService);
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((ok) => (resolve = ok));
  return { promise, resolve };
};
const item = (id: string, extra: Partial<CatalogItem> = {}) => ({ id, name: { es: id }, featured: false, visible: true, ...extra }) as CatalogItem;
const page = (items: CatalogItem[], extra: Partial<ItemList> = {}): ItemList => ({ items, nextCursor: null, total: items.length, limit: 20, ...extra });

beforeEach(() => {
  vi.clearAllMocks();
  service.list.mockResolvedValue(page([item('a'), item('b', { featured: true }), item('c', { visible: false })]));
  service.categories.mockResolvedValue([]);
});

describe('useCatalog', () => {
  it('una carga vieja que llega tarde no pisa a la nueva', async () => {
    const slow = deferred<ItemList>();
    service.list.mockReturnValueOnce(slow.promise).mockResolvedValueOnce(page([item('nueva')]));
    const data = useCatalog('s1');
    const first = data.load();
    await data.load();
    slow.resolve(page([item('vieja')]));
    await first;
    expect(data.items.value.map((i) => i.id)).toEqual(['nueva']);
    expect(data.loading.value).toBe(false);
  });

  it('un doble clic en destacar manda una sola peticion y deja el producto como lo devuelve el API', async () => {
    const pending = deferred<CatalogItem>();
    service.update.mockReturnValue(pending.promise);
    const data = useCatalog('s1');
    await data.load();
    const target = data.items.value[0]!;
    const a = data.toggleFeatured(target);
    const b = data.toggleFeatured(target);
    expect(service.update).toHaveBeenCalledTimes(1);
    expect(service.update).toHaveBeenCalledWith('s1', 'a', { featured: true });
    expect(await b).toBe(false);
    pending.resolve(item('a', { featured: true }));
    expect(await a).toBe(true);
    expect(data.featuredCount.value).toBe(2);
    expect(data.busy.value).toEqual([]);
  });

  it('si el API rechaza el cambio, el producto sigue como estaba, se muestra el error y se libera el candado', async () => {
    service.update.mockRejectedValue(new ApiError(500, 'X', 'falla'));
    const data = useCatalog('s1');
    await data.load();
    expect(await data.toggleVisible(data.items.value[0]!)).toBe(false);
    expect(data.items.value[0]!.visible).toBe(true);
    expect(data.error.value).not.toBe('');
    expect(data.busy.value).toEqual([]);
  });

  it('no deja cambiar nada mientras carga (una carga vieja no pisaria el cambio)', async () => {
    const data = useCatalog('s1');
    const loading = data.load();
    expect(await data.toggleFeatured(item('a'))).toBe(false);
    expect(service.update).not.toHaveBeenCalled();
    await loading;
  });

  it('borrar quita el producto y baja el total del plan; los filtros miran destacados y ocultos', async () => {
    service.remove.mockResolvedValue(undefined);
    const data = useCatalog('s1');
    await data.load();
    data.filter.value = 'featured';
    expect(data.visibleItems.value.map((i) => i.id)).toEqual(['b']);
    data.filter.value = 'hidden';
    expect(data.visibleItems.value.map((i) => i.id)).toEqual(['c']);
    await data.remove('c');
    expect(data.items.value.map((i) => i.id)).toEqual(['a', 'b']);
    expect(data.total.value).toBe(2);
  });

  it('"ver mas" agrega la pagina siguiente sin duplicar, y si hubo una carga nueva en medio se descarta', async () => {
    service.list.mockResolvedValueOnce(page([item('a')], { nextCursor: 'a', total: 3 }));
    const data = useCatalog('s1');
    await data.load();
    const slow = deferred<ItemList>();
    service.list.mockReturnValueOnce(slow.promise);
    const more = data.more();
    service.list.mockResolvedValueOnce(page([item('nueva')]));
    await data.load();
    slow.resolve(page([item('vieja')]));
    await more;
    expect(data.items.value.map((i) => i.id)).toEqual(['nueva']);

    service.list.mockResolvedValueOnce(page([item('a')], { nextCursor: 'a', total: 2 }));
    await data.load();
    service.list.mockResolvedValueOnce(page([item('a'), item('z')], { total: 2 }));
    await data.more();
    expect(data.items.value.map((i) => i.id)).toEqual(['a', 'z']);
  });

  it('el plan lleno se nota (total >= limite) y sin limite nunca esta lleno', async () => {
    service.list.mockResolvedValueOnce(page([item('a')], { total: 20, limit: 20 }));
    const data = useCatalog('s1');
    await data.load();
    expect(data.full.value).toBe(true);
    service.list.mockResolvedValueOnce(page([item('a')], { total: 500, limit: null }));
    await data.load();
    expect(data.full.value).toBe(false);
  });
});
