import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api';
import { useSiteMode } from '../composables/useSiteMode';
import { sitesService, type Site } from '../services/sites.service';

vi.mock('../services/sites.service', () => ({ sitesService: { get: vi.fn(), changeTheme: vi.fn() } }));
const service = vi.mocked(sitesService);
const site = (mode?: string) => ({ id: 's1', theme: { primary: '#1f6feb', accent: '#f59e0b', font: 'system', ...(mode ? { mode } : {}) } }) as Site;
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((ok) => {
    resolve = ok;
  });
  return { promise, resolve };
};

beforeEach(() => vi.clearAllMocks());

describe('modo de color del sitio', () => {
  it('un sitio guardado antes de existir el campo ofrece ambos modos', async () => {
    service.get.mockResolvedValue(site());
    const view = useSiteMode('s1');
    await view.load();
    expect(view.current.value).toBe('both');
  });

  it('manda SOLO el modo elegido y muestra el que devuelve el API', async () => {
    service.get.mockResolvedValue(site('both'));
    service.changeTheme.mockResolvedValue(site('light'));
    const view = useSiteMode('s1');
    await view.load();
    await view.choose('light');
    expect(service.changeTheme).toHaveBeenCalledWith('s1', { mode: 'light' });
    expect(view.current.value).toBe('light');
    expect(view.saved.value).toBe(true);
  });

  it('elegir el que ya esta no llama al API', async () => {
    service.get.mockResolvedValue(site('dark'));
    const view = useSiteMode('s1');
    await view.load();
    await view.choose('dark');
    expect(service.changeTheme).not.toHaveBeenCalled();
  });

  it('un doble clic manda UN solo cambio', async () => {
    service.get.mockResolvedValue(site('both'));
    const pending = deferred<Site>();
    service.changeTheme.mockReturnValue(pending.promise);
    const view = useSiteMode('s1');
    await view.load();
    const first = view.choose('light');
    const second = view.choose('dark');
    pending.resolve(site('light'));
    await Promise.all([first, second]);
    expect(service.changeTheme).toHaveBeenCalledTimes(1);
    expect(view.current.value).toBe('light');
  });

  it('si el API falla, sigue el modo anterior y se avisa', async () => {
    service.get.mockResolvedValue(site('both'));
    service.changeTheme.mockRejectedValue(new ApiError(500, 'INTERNAL', 'x'));
    const view = useSiteMode('s1');
    await view.load();
    await view.choose('dark');
    expect(view.current.value).toBe('both');
    expect(view.error.value).not.toBe('');
    expect(view.saved.value).toBe(false);
  });

  it('una carga vieja no pisa a la nueva', async () => {
    const old = deferred<Site>();
    service.get.mockReturnValueOnce(old.promise).mockResolvedValueOnce(site('dark'));
    const view = useSiteMode('s1');
    const first = view.load();
    await view.load();
    old.resolve(site('light'));
    await first;
    expect(view.current.value).toBe('dark');
  });
});
