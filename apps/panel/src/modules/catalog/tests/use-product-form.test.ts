import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useProductForm } from '../composables/useProductForm';
import { catalogService, type CatalogItem } from '../services/catalog.service';

vi.mock('../services/catalog.service', () => ({ catalogService: { categories: vi.fn(), one: vi.fn(), create: vi.fn(), update: vi.fn(), createCategory: vi.fn() } }));
const upload = vi.fn();
vi.mock('@/modules/sites', () => ({
  sitesService: { get: vi.fn().mockResolvedValue({ id: 's1', currency: 'USD', locales: ['es'] }) },
  contentService: { images: vi.fn().mockResolvedValue([]), upload: (...args: unknown[]) => upload(...args) },
  absoluteUrl: (url: string) => url,
}));

const service = vi.mocked(catalogService);
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((ok) => (resolve = ok));
  return { promise, resolve };
};
const saved = { id: 'i1' } as CatalogItem;

beforeEach(() => {
  vi.clearAllMocks();
  service.categories.mockResolvedValue([]);
});

async function ready(itemId: string | null = null) {
  const data = useProductForm('s1', itemId);
  await data.load();
  return data;
}

describe('useProductForm', () => {
  it('un doble clic en guardar crea una sola vez (el candado se toma antes de esperar)', async () => {
    const pending = deferred<CatalogItem>();
    service.create.mockReturnValue(pending.promise);
    const data = await ready();
    data.form.name = { es: 'Ramo' };
    data.form.price = '12,5';
    const a = data.save();
    const b = data.save();
    expect(service.create).toHaveBeenCalledTimes(1);
    expect(service.create.mock.calls[0]![1].price).toBe(1250);
    expect(await b).toBeNull();
    pending.resolve(saved);
    expect(await a).toBe(saved);
    expect(data.saving.value).toBe(false);
  });

  it('con campos por corregir no llama al API y los marca', async () => {
    const data = await ready();
    expect(await data.save()).toBeNull();
    expect(service.create).not.toHaveBeenCalled();
    expect(data.problems.value).toEqual(['name', 'price']);
  });

  it('no guarda mientras se sube una foto (se guardaria sin ella) y la foto subida queda de principal si es la primera', async () => {
    const pending = deferred<{ id: string; urls: { thumb: string } }>();
    upload.mockReturnValue(pending.promise);
    const data = await ready();
    data.form.name = { es: 'Ramo' };
    data.form.consult = true;
    const up = data.upload(new File(['x'], 'a.png'));
    expect(await data.save()).toBeNull();
    expect(service.create).not.toHaveBeenCalled();
    pending.resolve({ id: 'm1', urls: { thumb: '/t.webp' } });
    await up;
    expect(data.form.images).toEqual(['m1']);
    service.create.mockResolvedValue(saved);
    await data.save();
    expect(service.create.mock.calls[0]![1].images).toEqual(['m1']);
  });

  it('editar carga el producto con el precio en la moneda del sitio y guarda con PATCH', async () => {
    service.one.mockResolvedValue({ id: 'i1', kind: 'SERVICE', name: { es: 'Corte' }, description: null, price: 1250, compareAtPrice: null, stock: null, featured: true, visible: true, categoryId: null, images: ['m1'], position: 0, slug: 'corte' });
    service.update.mockResolvedValue(saved);
    const data = await ready('i1');
    expect(data.form).toMatchObject({ kind: 'SERVICE', price: '12.50', consult: false, featured: true });
    await data.save();
    expect(service.update).toHaveBeenCalledWith('s1', 'i1', expect.objectContaining({ price: 1250, featured: true }));
    expect(service.create).not.toHaveBeenCalled();
  });

  it('si guardar falla, devuelve null con el error y libera el candado; una categoria nueva queda elegida', async () => {
    service.create.mockRejectedValue(new Error('x'));
    const data = await ready();
    data.form.name = { es: 'Ramo' };
    data.form.consult = true;
    expect(await data.save()).toBeNull();
    expect(data.error.value).not.toBe('');
    expect(data.saving.value).toBe(false);
    service.createCategory.mockResolvedValue({ id: 'c9', name: { es: 'Ramos' }, position: 0 });
    expect(await data.addCategory({ es: 'Ramos' })).toBe(true);
    expect(data.form.categoryId).toBe('c9');
  });

  it('"guardar y agregar otro" deja el formulario vacio pero conserva tipo y categoria', async () => {
    const data = await ready();
    Object.assign(data.form, { kind: 'SERVICE', categoryId: 'c1', name: { es: 'Corte' }, price: '10' });
    data.reset();
    expect(data.form).toMatchObject({ kind: 'SERVICE', categoryId: 'c1', name: { es: '' }, price: '' });
  });
});
