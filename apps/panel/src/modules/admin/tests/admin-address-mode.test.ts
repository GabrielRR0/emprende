import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api';
import { adminService, type Setting } from '../services/admin.service';
import { useAdminSettings } from '../composables/useAdminSettings';

vi.mock('../services/admin.service', () => ({ adminService: { settings: vi.fn(), setSetting: vi.fn() } }));
const service = vi.mocked(adminService);
const mode = (value?: string) => ({ key: 'sites.addressMode', value: value ?? null, configured: value !== undefined }) as unknown as Setting;
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((ok) => (resolve = ok));
  return { promise, resolve };
};

beforeEach(() => vi.clearAllMocks());

describe('modo de direcciones de los sitios (admin)', () => {
  it('sin valor guardado rige "path"; con "subdomain" se refleja', async () => {
    service.settings.mockResolvedValue([mode()]);
    const data = useAdminSettings();
    await data.load();
    expect(data.addressMode.value).toBe('path');
    service.settings.mockResolvedValue([mode('subdomain')]);
    await data.load();
    expect(data.addressMode.value).toBe('subdomain');
  });

  it('elegir el modo ya activo no llama al API; cambiarlo guarda una sola vez aunque se haga doble clic', async () => {
    service.settings.mockResolvedValue([mode('path')]);
    const pending = deferred<Setting>();
    service.setSetting.mockReturnValue(pending.promise);
    const data = useAdminSettings();
    await data.load();
    expect(await data.setAddressMode('path')).toBe(false);
    expect(service.setSetting).not.toHaveBeenCalled();
    const first = data.setAddressMode('subdomain');
    expect(await data.setAddressMode('subdomain')).toBe(false);
    expect(service.setSetting).toHaveBeenCalledTimes(1);
    expect(service.setSetting).toHaveBeenCalledWith('sites.addressMode', 'subdomain');
    pending.resolve(mode('subdomain'));
    await first;
    expect(data.addressMode.value).toBe('subdomain');
  });

  it('si el API rechaza el valor, el modo no cambia y se ve el error', async () => {
    service.settings.mockResolvedValue([mode('path')]);
    service.setSetting.mockRejectedValue(new ApiError(400, 'X', 'Valor invalido'));
    const data = useAdminSettings();
    await data.load();
    expect(await data.setAddressMode('subdomain')).toBe(false);
    expect(data.addressMode.value).toBe('path');
    expect(data.actionError.value).not.toBe('');
  });
});
