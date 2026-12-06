import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api';
import { useAdminPlans } from '../composables/useAdminPlans';
import { useAdminSettings } from '../composables/useAdminSettings';
import { useAdminSites } from '../composables/useAdminSites';
import { useAdminTemplates } from '../composables/useAdminTemplates';
import { useAdminUsers } from '../composables/useAdminUsers';
import { useAuditLog } from '../composables/useAuditLog';
import { adminService, type AdminPlan, type AdminSite, type AdminSiteList, type AdminTemplate, type AdminUser, type AdminUserList, type AuditList, type Setting } from '../services/admin.service';

vi.mock('../services/admin.service', () => ({
  adminService: { sites: vi.fn(), setSuspension: vi.fn(), users: vi.fn(), setUserStatus: vi.fn(), plans: vi.fn(), updatePlan: vi.fn(), templates: vi.fn(), setTemplateFlags: vi.fn(), settings: vi.fn(), setSetting: vi.fn(), removeSetting: vi.fn(), testMail: vi.fn(), audit: vi.fn() },
}));

const service = vi.mocked(adminService);
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((ok) => (resolve = ok));
  return { promise, resolve };
};
const site = (id: string, suspended = false) => ({ id, suspended }) as AdminSite;
const sites = (ids: string[], nextCursor: string | null = null): AdminSiteList => ({ items: ids.map((id) => site(id)), nextCursor });
const user = (id: string) => ({ id, status: 'ACTIVE' }) as AdminUser;
const users = (ids: string[], total: number, page = 1): AdminUserList => ({ items: ids.map(user), total, page, limit: 20 });

beforeEach(() => vi.clearAllMocks());

describe('useAdminSites', () => {
  beforeEach(() => service.sites.mockResolvedValue(sites([])));

  it('una carga vieja no pisa a la nueva y "ver mas" no duplica ni sobrevive a otra carga', async () => {
    const slow = deferred<AdminSiteList>();
    service.sites.mockReturnValueOnce(slow.promise).mockResolvedValueOnce(sites(['nuevo'], 'c'));
    const data = useAdminSites();
    const first = data.load();
    await data.load();
    slow.resolve(sites(['viejo']));
    await first;
    expect(data.items.value.map((s) => s.id)).toEqual(['nuevo']);

    const late = deferred<AdminSiteList>();
    service.sites.mockReturnValueOnce(late.promise);
    const more = data.more();
    service.sites.mockResolvedValueOnce(sites(['otro']));
    await data.load();
    late.resolve(sites(['tarde']));
    await more;
    expect(data.items.value.map((s) => s.id)).toEqual(['otro']);
  });

  it('suspender con doble clic manda una sola peticion y muestra lo que devuelve el API', async () => {
    service.sites.mockResolvedValue(sites(['a']));
    const pending = deferred<AdminSite>();
    service.setSuspension.mockReturnValue(pending.promise);
    const data = useAdminSites();
    await data.load();
    const a = data.setSuspension(data.items.value[0]!, true, ' abuso ');
    const b = data.setSuspension(data.items.value[0]!, true);
    expect(service.setSuspension).toHaveBeenCalledTimes(1);
    expect(service.setSuspension).toHaveBeenCalledWith('a', true, 'abuso');
    expect(await b).toBe(false);
    pending.resolve(site('a', true));
    expect(await a).toBe(true);
    expect(data.items.value[0]!.suspended).toBe(true);
    expect(data.busy.value).toEqual([]);
  });

  it('si el API rechaza, el sitio queda igual y se ve el error', async () => {
    service.sites.mockResolvedValue(sites(['a']));
    service.setSuspension.mockRejectedValue(new ApiError(403, 'X', 'No permitido'));
    const data = useAdminSites();
    await data.load();
    expect(await data.setSuspension(data.items.value[0]!, true)).toBe(false);
    expect(data.items.value[0]!.suspended).toBe(false);
    expect(data.actionError.value).not.toBe('');
  });
});

describe('useAdminUsers', () => {
  it('una pagina fuera de rango vuelve a la ultima que existe', async () => {
    service.users.mockResolvedValueOnce(users([], 25, 5)).mockResolvedValueOnce(users(['u21'], 25, 2));
    const data = useAdminUsers();
    data.page.value = 5;
    await data.load();
    expect(service.users).toHaveBeenLastCalledWith({ q: undefined, status: undefined, page: 2 });
    expect(data.page.value).toBe(2);
    expect(data.items.value.map((u) => u.id)).toEqual(['u21']);
    expect(data.loading.value).toBe(false);
  });

  it('buscar vuelve a la primera pagina y una busqueda vieja no pisa a la nueva', async () => {
    const slow = deferred<AdminUserList>();
    service.users.mockReturnValueOnce(slow.promise).mockResolvedValueOnce(users(['ana'], 1));
    const data = useAdminUsers();
    data.page.value = 3;
    const first = data.load();
    data.q.value = 'ana';
    await data.search();
    slow.resolve(users(['viejo'], 1));
    await first;
    expect(data.page.value).toBe(1);
    expect(data.items.value.map((u) => u.id)).toEqual(['ana']);
  });

  it('suspender una cuenta toma el candado y deja el estado que devuelve el API', async () => {
    service.users.mockResolvedValue(users(['u1'], 1));
    const pending = deferred<{ id: string; status: AdminUser['status'] }>();
    service.setUserStatus.mockReturnValue(pending.promise);
    const data = useAdminUsers();
    await data.load();
    const a = data.setStatus(data.items.value[0]!, 'SUSPENDED');
    expect(await data.setStatus(data.items.value[0]!, 'SUSPENDED')).toBe(false);
    pending.resolve({ id: 'u1', status: 'SUSPENDED' });
    await a;
    expect(service.setUserStatus).toHaveBeenCalledTimes(1);
    expect(data.items.value[0]!.status).toBe('SUSPENDED');
  });
});

describe('useAdminPlans', () => {
  const plan = (code: string, rank: number) => ({ code, rank }) as AdminPlan;

  it('ordena por rango; un doble clic en guardar guarda una vez y recarga los planes reales', async () => {
    service.plans.mockResolvedValueOnce([plan('pro', 2), plan('free', 0)]).mockResolvedValueOnce([plan('free', 0)]);
    const pending = deferred<AdminPlan>();
    service.updatePlan.mockReturnValue(pending.promise);
    const data = useAdminPlans();
    await data.load();
    expect(data.plans.value.map((p) => p.code)).toEqual(['free', 'pro']);
    const a = data.save('free', { active: true });
    expect(await data.save('free', { active: true })).toBe(false);
    pending.resolve(plan('free', 0));
    expect(await a).toBe(true);
    expect(service.updatePlan).toHaveBeenCalledTimes(1);
    expect(data.plans.value.map((p) => p.code)).toEqual(['free']);
  });

  it('si el API pide 2FA reciente (o rechaza), devuelve false con el error y libera el candado', async () => {
    service.plans.mockResolvedValue([plan('free', 0)]);
    service.updatePlan.mockRejectedValue(new ApiError(403, 'X', 'Confirma tu segundo factor'));
    const data = useAdminPlans();
    await data.load();
    expect(await data.save('free', { rank: 1 })).toBe(false);
    expect(data.error.value).not.toBe('');
    expect(data.saving.value).toBe(false);
  });
});

describe('useAdminTemplates', () => {
  it('destacar con doble clic manda una sola peticion y muestra la plantilla que devuelve el API', async () => {
    service.templates.mockResolvedValue([{ id: 't1', featured: false } as AdminTemplate]);
    const pending = deferred<AdminTemplate>();
    service.setTemplateFlags.mockReturnValue(pending.promise);
    const data = useAdminTemplates();
    await data.load();
    const a = data.setFlags(data.items.value[0]!, { featured: true });
    expect(await data.setFlags(data.items.value[0]!, { featured: true })).toBe(false);
    pending.resolve({ id: 't1', featured: true } as AdminTemplate);
    await a;
    expect(service.setTemplateFlags).toHaveBeenCalledTimes(1);
    expect(data.items.value[0]!.featured).toBe(true);
  });
});

describe('useAdminSettings', () => {
  const billing = (value: string) => ({ key: 'billing.enabled', value }) as Setting;

  it('el interruptor de cobro manda true/false una sola vez y refleja lo que guardo el API', async () => {
    service.settings.mockResolvedValue([billing('false')]);
    const pending = deferred<Setting>();
    service.setSetting.mockReturnValue(pending.promise);
    const data = useAdminSettings();
    await data.load();
    expect(data.billingOn.value).toBe(false);
    const a = data.setBilling(true);
    expect(await data.setBilling(true)).toBe(false);
    expect(service.setSetting).toHaveBeenCalledWith('billing.enabled', 'true');
    pending.resolve(billing('true'));
    await a;
    expect(data.billingOn.value).toBe(true);
  });

  it('si el API rechaza el valor, se ve el error y el ajuste no cambia; la prueba de correo no se repite mientras corre', async () => {
    service.settings.mockResolvedValue([billing('false')]);
    service.setSetting.mockRejectedValue(new ApiError(400, 'X', 'Valor invalido'));
    const data = useAdminSettings();
    await data.load();
    expect(await data.setBilling(true)).toBe(false);
    expect(data.billingOn.value).toBe(false);
    expect(data.actionError.value).not.toBe('');

    const mail = deferred<{ ok: boolean; to: string; error: string | null }>();
    service.testMail.mockReturnValue(mail.promise);
    const a = data.testMail();
    await data.testMail();
    expect(service.testMail).toHaveBeenCalledTimes(1);
    mail.resolve({ ok: true, to: 'a@b.c', error: null });
    await a;
    expect(data.mail.value?.ok).toBe(true);
    expect(data.testing.value).toBe(false);
  });
});

describe('useAuditLog', () => {
  const audit = (n: number, total: number, page = 1): AuditList => ({ items: Array.from({ length: n }, (_, i) => ({ id: `e${i}` }) as never), total, page, limit: 50 });

  it('una pagina fuera de rango vuelve a la ultima y filtrar vuelve a la primera', async () => {
    service.audit.mockResolvedValueOnce(audit(0, 60, 9)).mockResolvedValueOnce(audit(10, 60, 2));
    const data = useAuditLog();
    data.page.value = 9;
    await data.load();
    expect(data.page.value).toBe(2);
    expect(data.items.value).toHaveLength(10);
    service.audit.mockResolvedValueOnce(audit(3, 3, 1));
    data.action.value = 'sites.suspension';
    await data.search();
    expect(service.audit).toHaveBeenLastCalledWith({ action: 'sites.suspension', resource: undefined, page: 1 });
  });
});
