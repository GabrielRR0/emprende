import { AuditService } from '../../src/modules/audit';
import { auditLogs } from '../support/auth-helpers';
import { describeCase } from '../support/describe-case';
import { adminSession, merchant, type Session } from '../support/site-helpers';
import { createTestApp, type TestApp } from '../support/test-app';

/** Planes: lo que se ofrece al publico y la edicion del admin (limites sin deploy, con auditoria). */
let t: TestApp;
let admin: Session;
const LIMITES_GRATIS = { sites: 1, pages: null, items: 20, storageMb: 100, locations: 5, deliveryZones: 5, customDomain: false, hideBadge: false };

beforeAll(async () => {
  t = await createTestApp();
  admin = await adminSession(t, 'admin-planes@correo.com');
});
afterAll(() => t.close());

describe('Planes (e2e)', () => {
  describeCase('planes (e2e)', {
    que: 'cualquiera ve los planes que se ofrecen; en la beta el cobro esta apagado',
    espera: 'free (por defecto, 20 productos), basico y pro en orden; billingEnabled false',
    ejecutar: async () => (await t.web('get')('/api/plans')).body,
    verificar: (body) => {
      expect(body.billingEnabled).toBe(false);
      expect(body.items.map((p: { code: string }) => p.code)).toEqual(['free', 'basico', 'pro']);
      expect(body.items[0]).toMatchObject({ isDefault: true, limits: LIMITES_GRATIS });
    },
  });

  describeCase('planes (e2e)', {
    que: 'el admin no puede guardar una clave de limite desconocida, un negativo ni limites incompletos',
    espera: '400 en los tres casos y el plan queda igual',
    ejecutar: async () => {
      const editar = async (limits: object) => (await admin.as('patch')('/api/admin/plans/free').send({ limits })).status;
      const estados = [await editar({ ...LIMITES_GRATIS, todoGratis: true }), await editar({ ...LIMITES_GRATIS, items: -1 }), await editar({ items: 30 })];
      return { estados, limites: (await t.prisma.plan.findUniqueOrThrow({ where: { code: 'free' } })).limits };
    },
    verificar: ({ estados, limites }) => {
      expect(estados).toEqual([400, 400, 400]);
      expect(limites).toEqual(LIMITES_GRATIS);
    },
  });

  describeCase('planes (e2e)', {
    que: 'el admin sube el limite de productos del plan gratis de 20 a 25',
    espera: '200 con el nuevo valor y la auditoria guarda el antes (20) y el despues (25)',
    ejecutar: async () => {
      const res = await admin.as('patch')('/api/admin/plans/free').send({ limits: { ...LIMITES_GRATIS, items: 25 } });
      const [registro] = await auditLogs(t, { where: { action: 'plans.update', resourceId: 'free' } });
      return { res, metadata: registro?.metadata as { before: { limits: { items: number } }; after: { limits: { items: number } } } };
    },
    verificar: ({ res, metadata }) => {
      expect(res.status).toBe(200);
      expect(res.body.limits.items).toBe(25);
      expect(metadata.before.limits.items).toBe(20);
      expect(metadata.after.limits.items).toBe(25);
    },
  });

  describeCase('planes (e2e)', {
    que: 'si la auditoria falla, el cambio del plan se deshace entero',
    espera: '500 y el plan sigue con el valor anterior',
    ejecutar: async () => {
      const audit = t.app.get(AuditService);
      const original = audit.logStrict.bind(audit);
      audit.logStrict = async () => {
        throw new Error('auditoria caida');
      };
      try {
        const res = await admin.as('patch')('/api/admin/plans/free').send({ limits: { ...LIMITES_GRATIS, items: 99 } });
        return { status: res.status, items: ((await t.prisma.plan.findUniqueOrThrow({ where: { code: 'free' } })).limits as { items: number }).items };
      } finally {
        audit.logStrict = original;
      }
    },
    verificar: ({ status, items }) => {
      expect(status).toBe(500);
      expect(items).toBe(25);
    },
  });

  describeCase('planes (e2e)', {
    que: 'siempre hay un plan por defecto y esta activo',
    espera: 'quitar el defecto 400; desactivar el de defecto 400; marcar basico como defecto deja a free sin marca',
    ejecutar: async () => {
      const quitar = await admin.as('patch')('/api/admin/plans/free').send({ isDefault: false });
      const desactivar = await admin.as('patch')('/api/admin/plans/free').send({ active: false });
      const cambiar = await admin.as('patch')('/api/admin/plans/basico').send({ isDefault: true });
      const defectos = await t.prisma.plan.findMany({ where: { isDefault: true }, select: { code: true } });
      await admin.as('patch')('/api/admin/plans/free').send({ isDefault: true });
      return { quitar: quitar.status, desactivar: desactivar.status, cambiar: cambiar.status, defectos: defectos.map((p) => p.code) };
    },
    verificar: (r) => expect(r).toEqual({ quitar: 400, desactivar: 400, cambiar: 200, defectos: ['basico'] }),
  });

  describeCase('planes (e2e)', {
    que: 'un emprendedor no puede editar planes ni ver la lista del admin',
    espera: '403 en ambas',
    ejecutar: async () => {
      const yo = await merchant(t, 'curioso@correo.com');
      return [(await yo.as('get')('/api/admin/plans')).status, (await yo.as('patch')('/api/admin/plans/free').send({ rank: 1 })).status];
    },
    verificar: (estados) => expect(estados).toEqual([403, 403]),
  });

  describeCase('planes (e2e)', {
    que: 'encender el cobro desde los ajustes se refleja en la lista publica',
    espera: 'billingEnabled true despues de guardar billing.enabled = true',
    ejecutar: async () => {
      await admin.as('put')('/api/admin/settings/billing.enabled').send({ value: 'true' });
      return (await t.web('get')('/api/plans')).body.billingEnabled;
    },
    verificar: (activo) => expect(activo).toBe(true),
  });
});
