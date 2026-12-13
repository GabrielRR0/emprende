import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api';
import { useAdminStats } from '../composables/useAdminStats';
import { adminService, type AdminStats } from '../services/admin.service';
import { barWidth, money, monthLabel } from '../utils/stats-view';

vi.mock('../services/admin.service', () => ({ adminService: { stats: vi.fn() } }));

const service = vi.mocked(adminService);
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((ok, no) => ((resolve = ok), (reject = no)));
  return { promise, resolve, reject };
};
const stats = (merchants: number) => ({ users: { merchants } }) as AdminStats;

beforeEach(() => vi.clearAllMocks());

describe('useAdminStats', () => {
  it('una carga vieja que llega tarde no pisa a la nueva (gana la ultima)', async () => {
    const slow = deferred<AdminStats>();
    service.stats.mockReturnValueOnce(slow.promise).mockResolvedValueOnce(stats(2));
    const data = useAdminStats();
    const first = data.load();
    await data.load();
    slow.resolve(stats(1));
    await first;
    expect(data.stats.value?.users.merchants).toBe(2);
    expect(data.loading.value).toBe(false);
  });

  it('una carga vieja que falla tarde no borra lo nuevo ni muestra su error', async () => {
    const slow = deferred<AdminStats>();
    service.stats.mockReturnValueOnce(slow.promise).mockResolvedValueOnce(stats(3));
    const data = useAdminStats();
    const first = data.load();
    await data.load();
    slow.reject(new ApiError(500, undefined, 'boom'));
    await first;
    expect(data.stats.value?.users.merchants).toBe(3);
    expect(data.error.value).toBe('');
  });

  it('si al actualizar el API falla, se queda lo que ya se veia y aparece el error', async () => {
    service.stats.mockResolvedValueOnce(stats(4)).mockRejectedValueOnce(new ApiError(500, undefined, 'boom'));
    const data = useAdminStats();
    await data.load();
    await data.load();
    expect(data.stats.value?.users.merchants).toBe(4);
    expect(data.error.value).not.toBe('');
    expect(data.loading.value).toBe(false);
  });
});

describe('cifras del resumen', () => {
  it('las barras son proporcionales al mayor y una cifra positiva nunca queda invisible', () => {
    expect(barWidth(50, 100)).toBe(50);
    expect(barWidth(1, 1000)).toBe(4);
    expect(barWidth(0, 10)).toBe(0);
    expect(barWidth(5, 0)).toBe(0);
  });

  it('el mes sale del servidor en UTC, sin correrse por la zona del navegador', () => {
    expect(monthLabel('2027-01', 'en')).toBe('Jan 2027');
    expect(monthLabel('2026-12', 'es').toLowerCase()).toContain('dic');
  });

  it('una moneda desconocida se muestra con su codigo en vez de romper', () => {
    expect(money(1500, 'ZZZ', 'es')).toBe('1500 ZZZ');
    expect(money(1500, 'CLP', 'es')).toContain('1.500');
  });
});
