import { describeCase } from '../support/describe-case';
import { createAdmin, loginAdmin, registerVerified, auditLogFirst } from '../support/auth-helpers';
import { overrideEnv } from '../support/env-helpers';
import { createTestApp, type TestApp } from '../support/test-app';

/** Espera (hasta 3 s) a que se cumpla algo que ocurre despues de responder, como un bloqueo o una auditoria. */
async function esperar<T>(leer: () => Promise<T>, listo: (valor: T) => boolean = Boolean): Promise<T> {
  let valor = await leer();
  for (let i = 0; i < 30 && !listo(valor); i++) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    valor = await leer();
  }
  return valor;
}

describe('Modelo de amenazas (e2e)', () => {
  let t: TestApp;
  let adminToken = '';
  let duenoToken = '';
  let intrusoToken = '';
  let intrusoId = '';
  let restaurarEnv: () => void;

  const como = (token: string) => (method: 'get' | 'post' | 'patch' | 'delete') => (url: string) =>
    t.web(method)(url).set('Authorization', `Bearer ${token}`);

  beforeAll(async () => {
    // Esta suite corre con el modelo en "enforce" (bloquea de verdad); las demas suites usan "monitor".
    restaurarEnv = overrideEnv('THREAT_MODE', 'enforce');
    t = await createTestApp();
    ({ accessToken: duenoToken } = await registerVerified(t, 'dueno@correo.com'));
    ({ accessToken: intrusoToken, userId: intrusoId } = await registerVerified(t, 'intruso@correo.com'));
    const admin = await createAdmin(t, 'admin@correo.com', true);
    adminToken = await loginAdmin(t, 'admin@correo.com', admin.secret);
  });

  afterAll(async () => {
    await t.prisma.blockRule.deleteMany(); // lo que crea el modelo de amenazas no debe quedar para otras suites
    restaurarEnv?.();
    await t.close();
  });

  describeCase('threat-model (e2e)', {
    que: 'el admin abre el mapa del modelo; un usuario normal no',
    espera: 'admin 200 con modo enforce y las 6 letras STRIDE; usuario 403',
    ejecutar: async () => ({
      admin: await como(adminToken)('get')('/api/admin/security/threat-model'),
      usuario: (await como(duenoToken)('get')('/api/admin/security/threat-model')).status,
    }),
    verificar: ({ admin, usuario }) => {
      expect(admin.status).toBe(200);
      expect(admin.body.mode).toBe('enforce');
      const letras = new Set(admin.body.shields.map((s: { stride: string }) => s.stride));
      expect([...letras].sort().join('')).toBe('DEIRST');
      expect(admin.body.fileChecks.map((c: { id: string }) => c.id)).toEqual(
        expect.arrayContaining(['dangerous-filename', 'executable-content']),
      );
      expect(usuario).toBe(403);
    },
    describirObtenido: ({ admin, usuario }) => `admin ${admin.status} (${admin.body.shields?.length} escudos, ${admin.body.fileChecks?.length} revisiones); usuario ${usuario}`,
  });

  // Pendiente fase 3 (modulos media y catalog): volver a cubrir aqui el archivo disfrazado de imagen
  // (escudo de archivos) y el emprendedor que intenta modificar un producto ajeno (ownership + auditoria).

  describeCase('threat-model (e2e)', {
    que: 'un usuario insiste con 10 rutas de admin prohibidas (escudo E) en modo enforce',
    espera: 'se audita threat.detected, se crea un bloqueo USER temporal y su siguiente peticion recibe "Acceso restringido"; el admin y el dueno siguen entrando',
    ejecutar: async () => {
      const intruso = como(intrusoToken);
      for (let i = 0; i < 10; i++) await intruso('get')('/api/admin/security');
      const regla = await esperar(
        () => t.prisma.blockRule.findFirst({ where: { type: 'USER', value: intrusoId } }),
        Boolean,
      );
      const siguiente = await intruso('get')('/api/users/me');
      // El registro se escribe justo despues del bloqueo (lleva su resultado): se espera un instante.
      const deteccion = await esperar(
        () => auditLogFirst(t, { where: { action: 'threat.detected', userId: intrusoId } }),
        Boolean,
      );
      return {
        regla,
        deteccion,
        siguiente,
        admin: (await como(adminToken)('get')('/api/admin/security/threat-model')).status,
        dueno: (await como(duenoToken)('get')('/api/users/me')).status,
      };
    },
    verificar: ({ regla, deteccion, siguiente, admin, dueno }) => {
      expect(regla).toMatchObject({ type: 'USER', value: intrusoId, createdBy: 'threat-model' });
      expect(regla!.expiresAt!.getTime()).toBeGreaterThan(Date.now());
      expect(deteccion).toMatchObject({ resourceId: 'privilege-probing', metadata: { stride: 'E', blocked: true, mode: 'enforce' } });
      expect(siguiente.status).toBe(403);
      expect(siguiente.body.message).toBe('Acceso restringido');
      expect([admin, dueno]).toEqual([200, 200]);
    },
    describirObtenido: ({ regla, siguiente }) => `bloqueo ${regla?.type} hasta ${regla?.expiresAt?.toISOString()}; siguiente peticion ${siguiente.status} "${siguiente.body.message}"`,
  });
});
