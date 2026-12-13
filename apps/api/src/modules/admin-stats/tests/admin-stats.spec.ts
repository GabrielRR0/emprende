import { describeCase } from '@test/support/describe-case';
import { AdminStatsService } from '../services/admin-stats.service';
import { fillMonths, lastMonths, monthsStart, windowStart } from '../utils/stats-rules';

const AHORA = new Date('2027-02-15T10:00:00.000Z');

/** Prisma falso: guarda los argumentos de cada consulta y devuelve lo que se le indique. */
function fakePrisma(over: Record<string, unknown> = {}) {
  const calls: Record<string, unknown[]> = {};
  const fn = (name: string, result: unknown) => (args?: unknown) => {
    (calls[name] ??= []).push(args);
    return Promise.resolve(typeof result === 'function' ? (result as (a: unknown) => unknown)(args) : result);
  };
  const prisma = {
    user: { groupBy: fn('user.groupBy', [{ status: 'ACTIVE', _count: { _all: 4 } }, { status: 'SUSPENDED', _count: { _all: 1 } }]) },
    site: {
      groupBy: fn('site.groupBy', (a: { by: string[] }) =>
        a.by[0] === 'status' ? [{ status: 'PUBLISHED', _count: { _all: 3 } }, { status: 'DRAFT', _count: { _all: 2 } }] : a.by[0] === 'planId' ? [{ planId: 'p1', _count: { _all: 5 } }] : [{ templateId: 't1', _count: { _all: 5 } }]),
      count: fn('site.count', 1),
      findMany: fn('site.findMany', [{ id: 's1', slug: 'uno', name: 'Uno', templateId: 't1', status: 'PUBLISHED', suspendedAt: null, createdAt: AHORA }]),
    },
    plan: { findMany: fn('plan.findMany', [{ id: 'p1', code: 'free' }]) },
    catalogItem: { count: fn('item.count', 7) },
    order: {
      count: fn('order.count', 40),
      groupBy: fn('order.groupBy', (a: { by: string[] }) =>
        a.by[0] === 'status' ? [{ status: 'PENDING', _count: { _all: 2 } }, { status: 'PAID', _count: { _all: 3 } }] : a.by[0] === 'currency' ? [{ currency: 'CLP', _count: { _all: 3 }, _sum: { total: 30000 } }] : [{ siteId: 's1', _count: { _all: 5 } }]),
    },
    $queryRaw: fn('raw', [{ month: '2027-01', count: 2 }, { month: '2026-05', count: 9 }]),
    ...over,
  };
  return { prisma, calls };
}

describe('Resumen del super admin: reglas de fechas', () => {
  describeCase('admin-stats', {
    que: 'los meses mostrados cruzan el cambio de ano y los vacios valen 0',
    espera: 'seis meses, del mas viejo al actual; lo que cae fuera de la lista se descarta',
    ejecutar: () => fillMonths([{ month: '2027-01', count: 2 }, { month: '2026-05', count: 9 }], lastMonths(AHORA)),
    verificar: (filas) => {
      expect(filas.map((f) => f.month)).toEqual(['2026-09', '2026-10', '2026-11', '2026-12', '2027-01', '2027-02']);
      expect(filas.map((f) => f.count)).toEqual([0, 0, 0, 0, 2, 0]);
    },
  });

  describeCase('admin-stats', {
    que: 'la ventana de pedidos son 30 dias y los registros se cuentan desde el primer dia del mes mas viejo',
    espera: 'fechas exactas en UTC',
    ejecutar: () => ({ ventana: windowStart(AHORA).toISOString(), meses: monthsStart(AHORA).toISOString() }),
    verificar: (r) => expect(r).toEqual({ ventana: '2027-01-16T10:00:00.000Z', meses: '2026-09-01T00:00:00.000Z' }),
  });
});

describe('Resumen del super admin: servicio', () => {
  describeCase('admin-stats', {
    que: 'un sitio suspendido no cuenta como publicado ni como borrador',
    espera: 'publicados y borradores se piden con suspendedAt null; el total suma los suspendidos aparte',
    ejecutar: async () => {
      const { prisma, calls } = fakePrisma();
      const stats = await new AdminStatsService(prisma as never).overview(AHORA);
      return { stats, porEstado: calls['site.groupBy'].find((a) => (a as { by: string[] }).by[0] === 'status') };
    },
    verificar: ({ stats, porEstado }) => {
      expect(porEstado).toMatchObject({ where: { suspendedAt: null } });
      expect(stats.sites).toMatchObject({ total: 6, published: 3, draft: 2, suspended: 1 });
    },
  });

  describeCase('admin-stats', {
    que: 'los pedidos y las ventas se acotan a la ventana de 30 dias y las ventas solo cuentan pedidos cobrados',
    espera: 'el filtro de fecha esta en cada agregado y las ventas excluyen pendientes y rechazados',
    ejecutar: async () => {
      const { prisma, calls } = fakePrisma();
      const stats = await new AdminStatsService(prisma as never).overview(AHORA);
      return { stats, grupos: calls['order.groupBy'] as Array<{ by: string[]; where: { createdAt: { gte: Date }; status?: { in: string[] } } }> };
    },
    verificar: ({ stats, grupos }) => {
      for (const g of grupos) expect(g.where.createdAt.gte.toISOString()).toBe('2027-01-16T10:00:00.000Z');
      const ventas = grupos.find((g) => g.by[0] === 'currency')!;
      expect(ventas.where.status!.in).toEqual(['PAID', 'IN_DELIVERY', 'DELIVERED']);
      expect(stats.orders).toMatchObject({ all: 40, inWindow: 5 });
      expect(stats.sales).toEqual([{ currency: 'CLP', orders: 3, total: 30000 }]);
    },
  });

  describeCase('admin-stats', {
    que: 'solo cuenta emprendedores y no filtra datos personales',
    espera: 'usuarios con rol MERCHANT; la respuesta no trae correo, nombre de persona ni contrasena',
    ejecutar: async () => {
      const { prisma, calls } = fakePrisma();
      const stats = await new AdminStatsService(prisma as never).overview(AHORA);
      return { stats, donde: calls['user.groupBy'][0] };
    },
    verificar: ({ stats, donde }) => {
      expect(donde).toMatchObject({ where: { roles: { has: 'MERCHANT' } } });
      expect(stats.users).toMatchObject({ merchants: 5, active: 4, suspended: 1 });
      expect(JSON.stringify(stats)).not.toMatch(/email|password|ownerId|phone/i);
    },
  });

  describeCase('admin-stats', {
    que: 'los sitios mas activos conservan el orden por pedidos y omiten un sitio que ya no existe',
    espera: 'una fila con sus pedidos; el id desconocido no rompe',
    ejecutar: async () => {
      const { prisma } = fakePrisma();
      (prisma.order as { groupBy: unknown }).groupBy = (a: { by: string[] }) =>
        Promise.resolve(a.by[0] === 'siteId' ? [{ siteId: 's1', _count: { _all: 5 } }, { siteId: 'borrado', _count: { _all: 4 } }] : []);
      return (await new AdminStatsService(prisma as never).overview(AHORA)).topSites;
    },
    verificar: (top) => expect(top.map((s) => [s.slug, s.orders])).toEqual([['uno', 5]]),
  });

  describeCase('admin-stats', {
    que: 'los sitios se agrupan por el codigo del plan y por plantilla, de mayor a menor',
    espera: 'el plan sale por su codigo, no por su id',
    ejecutar: async () => (await new AdminStatsService(fakePrisma().prisma as never).overview(AHORA)).sites,
    verificar: (sitios) => {
      expect(sitios.byPlan).toEqual([{ key: 'free', label: 'free', count: 5 }]);
      expect(sitios.byTemplate).toEqual([{ key: 't1', label: 't1', count: 5 }]);
    },
  });
});
