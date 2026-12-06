import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api';
import { useSiteBrand } from '../composables/useSiteBrand';
import { sitesService, type Site } from '../services/sites.service';

vi.mock('../services/sites.service', () => ({ sitesService: { get: vi.fn(), changeTheme: vi.fn() } }));
const service = vi.mocked(sitesService);
const site = (primary: string) => ({ id: 's1', theme: { primary, accent: '#f59e0b', font: 'system' } }) as Site;
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((ok) => {
    resolve = ok;
  });
  return { promise, resolve };
};

beforeEach(() => vi.clearAllMocks());

describe('color de marca del sitio', () => {
  it('guarda el color nuevo conservando el acento y la letra', async () => {
    service.get.mockResolvedValue(site('#1f6feb'));
    service.changeTheme.mockResolvedValue(site('#c4155f'));
    const view = useSiteBrand('s1');
    await view.load();
    view.pick('#C4155F');
    expect(view.dirty.value).toBe(true);
    await view.save();
    expect(service.changeTheme).toHaveBeenCalledWith('s1', { primary: '#c4155f', accent: '#f59e0b', font: 'system' });
    expect(view.dirty.value).toBe(false);
    expect(view.saved.value).toBe(true);
  });

  it('un color invalido no se guarda ni llega al API', async () => {
    service.get.mockResolvedValue(site('#1f6feb'));
    const view = useSiteBrand('s1');
    await view.load();
    for (const bad of ['rojo', '#fff', '#c4155f;}body{display:none', '']) {
      view.pick(bad);
      expect(view.valid.value).toBe(false);
      await view.save();
    }
    expect(service.changeTheme).not.toHaveBeenCalled();
  });

  it('un doble clic en Guardar manda UN solo cambio', async () => {
    service.get.mockResolvedValue(site('#1f6feb'));
    const pending = deferred<Site>();
    service.changeTheme.mockReturnValue(pending.promise);
    const view = useSiteBrand('s1');
    await view.load();
    view.pick('#c4155f');
    void view.save();
    void view.save();
    expect(service.changeTheme).toHaveBeenCalledTimes(1);
    pending.resolve(site('#c4155f'));
    await vi.waitFor(() => expect(view.saving.value).toBe(false));
  });

  it('si el API lo rechaza, el color guardado no cambia y se avisa', async () => {
    service.get.mockResolvedValue(site('#1f6feb'));
    service.changeTheme.mockRejectedValue(new ApiError(400, 'X', 'No se pudo'));
    const view = useSiteBrand('s1');
    await view.load();
    view.pick('#c4155f');
    await view.save();
    expect(view.site.value?.theme.primary).toBe('#1f6feb');
    expect(view.error.value).not.toBe('');
    expect(view.dirty.value).toBe(true);
    expect(view.saving.value).toBe(false);
  });

  it('recargar no pisa el color que se esta eligiendo', async () => {
    service.get.mockResolvedValue(site('#1f6feb'));
    const view = useSiteBrand('s1');
    await view.load();
    view.pick('#c4155f');
    await view.load();
    expect(view.color.value).toBe('#c4155f');
  });

  it('elegir el mismo color que ya tiene el sitio no es un cambio', async () => {
    service.get.mockResolvedValue(site('#1f6feb'));
    const view = useSiteBrand('s1');
    await view.load();
    view.pick('#1F6FEB');
    expect(view.dirty.value).toBe(false);
  });
});
