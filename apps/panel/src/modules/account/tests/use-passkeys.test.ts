import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPasskey } from '@/modules/auth';
import { usePasskeys } from '../composables/usePasskeys';
import { passkeysService, type Passkey } from '../services/passkeys.service';

vi.mock('../services/passkeys.service', () => ({ passkeysService: { list: vi.fn(), registerOptions: vi.fn(), registerVerify: vi.fn(), remove: vi.fn() } }));
vi.mock('@/modules/auth/services/passkey-browser', () => ({
  createPasskey: vi.fn(),
  getPasskey: vi.fn(),
  passkeyMessage: (e: { name?: string; code?: string }) => `msg:${e.name ?? e.code ?? 'x'}`,
}));
vi.mock('@/modules/auth/services/auth.service', () => ({ authService: {} }));

const service = vi.mocked(passkeysService);
const create = vi.mocked(createPasskey);
const key = (id: string): Passkey => ({ id, label: id, backedUp: false, transports: [], createdAt: '2026-12-13T00:00:00Z', lastUsedAt: null });
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((ok) => (resolve = ok));
  return { promise, resolve };
};

beforeEach(() => {
  vi.clearAllMocks();
  service.list.mockResolvedValue({ items: [] });
});

describe('usePasskeys', () => {
  it('un doble clic en agregar abre un solo aviso del dispositivo (el candado se toma antes de esperar)', async () => {
    const pending = deferred<Record<string, unknown>>();
    service.registerOptions.mockReturnValue(pending.promise);
    const data = usePasskeys();
    const first = data.add({ label: 'Mi laptop', password: 'x' });
    expect(await data.add({ label: 'Mi laptop', password: 'x' })).toBe(false);
    pending.resolve({});
    create.mockResolvedValue({ id: 'c' });
    service.registerVerify.mockResolvedValue({ id: '1', label: 'Mi laptop', backedUp: false });
    expect(await first).toBe(true);
    expect(service.registerOptions).toHaveBeenCalledTimes(1);
    expect(service.registerVerify).toHaveBeenCalledWith({ id: 'c' }, 'Mi laptop');
  });

  it('si la persona cancela el aviso del dispositivo no se guarda nada y se explica', async () => {
    service.registerOptions.mockResolvedValue({});
    create.mockRejectedValue(new DOMException('x', 'NotAllowedError'));
    const data = usePasskeys();
    expect(await data.add({ label: '' })).toBe(false);
    expect(service.registerVerify).not.toHaveBeenCalled();
    expect(data.error.value).toBe('msg:NotAllowedError');
    expect(data.busy.value).toBe(false);
  });

  it('agregar bien recarga la lista y avisa', async () => {
    service.registerOptions.mockResolvedValue({});
    create.mockResolvedValue({ id: 'c' });
    service.registerVerify.mockResolvedValue({ id: '1', label: 'x', backedUp: false });
    service.list.mockResolvedValue({ items: [key('1')] });
    const data = usePasskeys();
    expect(await data.add({ label: '  ' })).toBe(true);
    expect(service.registerVerify).toHaveBeenCalledWith({ id: 'c' }, undefined);
    expect(data.items.value.map((item) => item.id)).toEqual(['1']);
    expect(data.notice.value).not.toBe('');
  });

  it('una lista que llega tarde no pisa a la mas nueva', async () => {
    const old = deferred<{ items: Passkey[] }>();
    service.list.mockReturnValueOnce(old.promise).mockResolvedValueOnce({ items: [key('nueva')] });
    const data = usePasskeys();
    const slow = data.load();
    await data.load();
    old.resolve({ items: [key('vieja')] });
    await slow;
    expect(data.items.value.map((item) => item.id)).toEqual(['nueva']);
    expect(data.loading.value).toBe(false);
  });

  it('quitar dos veces seguidas manda una sola peticion y luego recarga', async () => {
    const pending = deferred<void>();
    service.remove.mockReturnValue(pending.promise);
    const data = usePasskeys();
    const first = data.remove('a');
    expect(await data.remove('a')).toBe(false);
    pending.resolve();
    expect(await first).toBe(true);
    expect(service.remove).toHaveBeenCalledTimes(1);
    expect(service.list).toHaveBeenCalledTimes(1);
  });
});
