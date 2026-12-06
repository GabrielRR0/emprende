import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api';
import { authService, session } from '@/modules/auth';
import { useTwoFactor } from '../composables/useTwoFactor';

vi.mock('@/modules/auth/services/auth.service', () => ({ authService: { twoFactorSetup: vi.fn(), twoFactorConfirm: vi.fn(), twoFactorDisable: vi.fn(), backupCodes: vi.fn() } }));
const setAccessToken = vi.fn();
vi.mock('@/lib/api', async (original) => ({ ...(await original<typeof import('@/lib/api')>()), setAccessToken: (...args: unknown[]) => setAccessToken(...args) }));

const service = vi.mocked(authService);
const enabled = () => (session.user as { twoFactorEnabled: boolean } | null)?.twoFactorEnabled;
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((ok) => (resolve = ok));
  return { promise, resolve };
};

beforeEach(() => {
  vi.clearAllMocks();
  session.user = { id: 'u1', twoFactorEnabled: false } as never;
  session.status = 'authed';
});

describe('useTwoFactor', () => {
  it('un doble clic en confirmar manda un solo codigo (el candado se toma antes de esperar)', async () => {
    const pending = deferred<{ backupCodes: string[]; accessToken: string }>();
    service.twoFactorConfirm.mockReturnValue(pending.promise);
    const data = useTwoFactor();
    const a = data.confirm(' 123456 ');
    expect(await data.confirm('123456')).toBe(false);
    expect(service.twoFactorConfirm).toHaveBeenCalledTimes(1);
    expect(service.twoFactorConfirm).toHaveBeenCalledWith('123456');
    pending.resolve({ backupCodes: ['aaaa-bbbb'], accessToken: 'nuevo' });
    expect(await a).toBe(true);
    expect(data.busy.value).toBe(false);
  });

  it('al activar usa el token nuevo, marca la sesion con 2FA y deja ver los codigos de respaldo una vez', async () => {
    service.twoFactorSetup.mockResolvedValue({ secret: 's', otpauthUrl: 'o', qrCode: 'q' });
    service.twoFactorConfirm.mockResolvedValue({ backupCodes: ['c1', 'c2'], accessToken: 'tok' });
    const data = useTwoFactor();
    await data.start();
    expect(data.setup.value?.secret).toBe('s');
    await data.confirm('123456');
    expect(setAccessToken).toHaveBeenCalledWith('tok');
    expect(enabled()).toBe(true);
    expect(data.backupCodes.value).toEqual(['c1', 'c2']);
    expect(data.setup.value).toBeNull();
    data.dismissCodes();
    expect(data.backupCodes.value).toEqual([]);
  });

  it('un codigo incorrecto muestra el error, no activa nada y libera el candado', async () => {
    service.twoFactorConfirm.mockRejectedValue(new ApiError(400, 'X', 'Codigo incorrecto'));
    const data = useTwoFactor();
    expect(await data.confirm('000000')).toBe(false);
    expect(data.error.value).not.toBe('');
    expect(enabled()).toBe(false);
    expect(setAccessToken).not.toHaveBeenCalled();
    expect(data.busy.value).toBe(false);
  });

  it('desactivar apaga el 2FA en la sesion solo si el API acepta; regenerar muestra los codigos nuevos', async () => {
    session.user = { id: 'u1', twoFactorEnabled: true } as never;
    service.twoFactorDisable.mockRejectedValueOnce(new ApiError(400, 'X', 'Contrasena incorrecta')).mockResolvedValueOnce({});
    service.backupCodes.mockResolvedValue({ backupCodes: ['n1'] });
    const data = useTwoFactor();
    expect(await data.disable({ password: 'mal', code: '123456' })).toBe(false);
    expect(enabled()).toBe(true);
    await data.regenerate({ code: '123456' });
    expect(data.backupCodes.value).toEqual(['n1']);
    expect(await data.disable({ password: 'bien', code: '123456' })).toBe(true);
    expect(enabled()).toBe(false);
    expect(data.backupCodes.value).toEqual([]);
  });
});

