import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api';
import { useSiteTransition } from '../composables/useSiteTransition';
import { sitesService, type Site } from '../services/sites.service';

vi.mock('../services/sites.service', () => ({ sitesService: { get: vi.fn(), changeTheme: vi.fn() } }));
const service = vi.mocked(sitesService);
const site = (transition?: string) => ({ id: 's1', theme: { primary: '#1f6feb', accent: '#f59e0b', font: 'system', ...(transition ? { transition } : {}) } }) as Site;
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((ok) => {
    resolve = ok;
  });
  return { promise, resolve };
};

beforeEach(() => vi.clearAllMocks());

describe('animacion entre paginas', () => {
  it('un sitio guardado antes de existir el campo usa la animacion por defecto', async () => {
    service.get.mockResolvedValue(site());
    const view = useSiteTransition('s1');
    await view.load();
    expect(view.current.value).toBe('fade');
  });

  it('manda SOLO la animacion elegida y muestra la que devuelve el API', async () => {
    service.get.mockResolvedValue(site('fade'));
    service.changeTheme.mockResolvedValue(site('slide'));
    const view = useSiteTransition('s1');
    await view.load();
    await view.choose('slide');
    expect(service.changeTheme).toHaveBeenCalledWith('s1', { transition: 'slide' });
    expect(view.current.value).toBe('slide');
    expect(view.saved.value).toBe(true);
  });

  it('elegir la que ya esta no llama al API', async () => {
    service.get.mockResolvedValue(site('zoom'));
    const view = useSiteTransition('s1');
    await view.load();
    await view.choose('zoom');
    expect(service.changeTheme).not.toHaveBeenCalled();
  });

  it('un doble clic manda UN solo cambio', async () => {
    service.get.mockResolvedValue(site('fade'));
    const pending = deferred<Site>();
    service.changeTheme.mockReturnValue(pending.promise);
    const view = useSiteTransition('s1');
    await view.load();
    const first = view.choose('blur');
    const second = view.choose('zoom');
    pending.resolve(site('blur'));
    await Promise.all([first, second]);
    expect(service.changeTheme).toHaveBeenCalledTimes(1);
    expect(view.current.value).toBe('blur');
  });

  it('si el API falla, sigue la animacion anterior y se avisa', async () => {
    service.get.mockResolvedValue(site('fade'));
    service.changeTheme.mockRejectedValue(new ApiError(500, 'INTERNAL', 'x'));
    const view = useSiteTransition('s1');
    await view.load();
    await view.choose('blur');
    expect(view.current.value).toBe('fade');
    expect(view.error.value).not.toBe('');
    expect(view.saved.value).toBe(false);
  });

  it('una carga vieja no pisa a la nueva', async () => {
    const old = deferred<Site>();
    service.get.mockReturnValueOnce(old.promise).mockResolvedValueOnce(site('zoom'));
    const view = useSiteTransition('s1');
    const first = view.load();
    await view.load();
    old.resolve(site('blur'));
    await first;
    expect(view.current.value).toBe('zoom');
  });
});
