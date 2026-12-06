import { PasswordSupport } from '../../src/support/password';
import { createAdmin, createUserRow, jwtPayload, userByEmail } from '../support/auth-helpers';
import { describeCase } from '../support/describe-case';
import { overrideEnv } from '../support/env-helpers';
import { FakeAuthenticator } from '../support/fake-authenticator';
import { cookieDe, lugares, type Lugar } from '../support/lugares';
import { createTestApp, PASSWORD, totp, type TestApp } from '../support/test-app';

/**
 * Segundo factor (passkey o 2FA): obligatorio SOLO para el admin de la plataforma (security/second-factor/policy.ts).
 * Al emprendedor nunca se le bloquea: se le recomienda. Con enforce, un admin sin factor solo usa las rutas de enrolamiento.
 */
let t: TestApp;
const { pedir, crearCuenta, login } = lugares(() => t);

const lugar = (n: number, extra: Partial<Lugar> = {}): Lugar => ({ ip: `190.${n}.${n}.${n}`, country: 'VE', ...extra });
const PK = '/api/auth/passkeys';
const BLOQUEADO = { status: 403, code: 'SECOND_FACTOR_ENROLLMENT_REQUIRED' };

const resumen = (res: { status: number; body: { code?: string } }) => ({ status: res.status, code: res.body.code });
/** Ruta normal (sin @AllowWithoutSecondFactor): queda cerrada mientras falte el factor obligatorio. */
const editarPerfil = (donde: Lugar, token: string) => pedir('patch', '/api/users/me', donde, { name: 'Nombre Nuevo' }, token);

/** Registra una passkey completa con la cuenta y el dispositivo dados. */
async function registrarPasskey(auth: FakeAuthenticator, donde: Lugar, token: string) {
  const opciones = await pedir('post', `${PK}/register/options`, donde, { password: PASSWORD }, token);
  if (opciones.status !== 200) return opciones;
  auth.userHandle = Buffer.from(opciones.body.user.id, 'base64url');
  return pedir('post', `${PK}/register/verify`, donde, { credential: auth.create({ challenge: opciones.body.challenge }) }, token);
}
const autenticador = () => new FakeAuthenticator({ rpId: 'localhost', origin: 'http://localhost:3000' });

/** Admin creado directo en la base (los admin nunca se registran por la API), sin passkey ni 2FA. */
async function adminSinFactor(email: string) {
  await createUserRow(t, {
    email,
    name: 'Admin Sin Factor',
    roles: ['ADMIN'],
    passwordHash: await PasswordSupport.hash(PASSWORD),
    emailVerifiedAt: new Date(),
  });
  return (await userByEmail(t, email)).id;
}

describe('Segundo factor obligatorio: modo enforce (e2e)', () => {
  let restaurarEnv: Array<() => void> = [];
  /** El admin sin factor que atraviesa varios casos. */
  let admin: { id: string; token: string; device: string; refresh: string; donde: Lugar };

  beforeAll(async () => {
    restaurarEnv = [overrideEnv('SECOND_FACTOR_MODE', 'enforce'), overrideEnv('RISK_MODE', 'enforce'), overrideEnv('TRUST_PROXY', 'true')];
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.prisma.blockRule.deleteMany();
    restaurarEnv.forEach((restaurar) => restaurar());
    await t.close();
  });

  describeCase('segundo factor (e2e)', {
    que: 'un emprendedor nuevo sin passkey ni 2FA',
    espera: 'nunca se bloquea: el estado dice "recommended" para que el panel le sugiera activarlo y sus rutas funcionan',
    ejecutar: async () => {
      const cuenta = await crearCuenta('emprendedor@correo.com', lugar(10));
      const perfil = await editarPerfil(lugar(10, { device: cuenta.device }), cuenta.token);
      return { enrollment: cuenta.res.body.enrollment, claims: jwtPayload(cuenta.token), perfil: perfil.status };
    },
    verificar: ({ enrollment, claims, perfil }) => {
      expect(enrollment).toMatchObject({ required: false, hasFactor: false, mustEnrollNow: false, blocked: false, recommended: true, graceEndsAt: null });
      expect(claims.enroll).toBeUndefined();
      expect(perfil).toBe(200);
    },
  });

  describeCase('segundo factor (e2e)', {
    que: 'un admin sin passkey ni 2FA inicia sesion',
    espera: 'queda limitado en el acto (fecha guardada ahora); solo abre las rutas de enrolamiento y el resto da 403 SECOND_FACTOR_ENROLLMENT_REQUIRED',
    ejecutar: async () => {
      const id = await adminSinFactor('admin-sin@correo.com');
      const res = await login('admin-sin@correo.com', lugar(20));
      const donde = lugar(20, { device: cookieDe(res, 'device_token') });
      admin = { id, token: res.body.accessToken, device: cookieDe(res, 'device_token') as string, refresh: cookieDe(res, 'refresh_token') as string, donde };
      const get = (url: string) => pedir('get', url, donde, undefined, admin.token).then(resumen);
      return {
        enrollment: res.body.enrollment,
        claims: jwtPayload(admin.token),
        guardado: ((await t.prisma.user.findUniqueOrThrow({ where: { id } })).secondFactorRequiredFrom as Date).getTime() - Date.now(),
        permitidas: [await get('/api/users/me'), await get('/api/auth/second-factor'), await get('/api/auth/sessions'), await get('/api/auth/devices'), await get(PK)],
        bloqueada: resumen(await editarPerfil(donde, admin.token)),
      };
    },
    verificar: ({ enrollment, claims, guardado, permitidas, bloqueada }) => {
      expect(enrollment).toMatchObject({ mode: 'enforce', required: true, hasFactor: false, mustEnrollNow: true, blocked: true, recommended: false });
      expect(claims.enroll).toBe(true);
      expect(Math.abs(guardado)).toBeLessThan(60_000);
      expect(permitidas.map((p) => p.status)).toEqual([200, 200, 200, 200, 200]);
      expect(bloqueada).toEqual(BLOQUEADO);
    },
    describirObtenido: ({ enrollment, bloqueada }) => `blocked=${enrollment.blocked}; editar perfil ${bloqueada.status} ${bloqueada.code}`,
  });

  describeCase('segundo factor (e2e)', {
    que: 'ese admin registra una passkey con el MISMO token que ya tenia',
    espera: 'el token viejo funciona de inmediato (el guard confirma en la base); al renovar, el token nuevo ya no lleva enroll',
    ejecutar: async () => {
      const registro = await registrarPasskey(autenticador(), admin.donde, admin.token);
      const conTokenViejo = await editarPerfil(admin.donde, admin.token);
      const renovado = await pedir('post', '/api/auth/refresh', { ...admin.donde, refresh: admin.refresh, device: admin.device }, {});
      return { registro: registro.status, conTokenViejo: conTokenViejo.status, renovado, claims: jwtPayload(renovado.body.accessToken ?? 'a.e30.b') };
    },
    verificar: ({ registro, conTokenViejo, renovado, claims }) => {
      expect(registro).toBe(201);
      expect(conTokenViejo).toBe(200);
      expect(renovado.status).toBe(200);
      expect(renovado.body.enrollment).toMatchObject({ hasFactor: true, blocked: false });
      expect(claims.enroll).toBeUndefined();
    },
    describirObtenido: ({ registro, conTokenViejo, renovado }) => `registro ${registro}; token viejo ${conTokenViejo}; renovado ${renovado.status}`,
  });

  describeCase('segundo factor (e2e)', {
    que: 'otro admin sin factor lo activa con la app autenticadora (2FA)',
    espera: 'setup y confirm estan permitidos; el token que devuelve confirm ya no lleva enroll y abre las rutas normales',
    ejecutar: async () => {
      await adminSinFactor('admin-totp@correo.com');
      const res = await login('admin-totp@correo.com', lugar(30));
      const donde = lugar(30, { device: cookieDe(res, 'device_token') });
      const antes = await editarPerfil(donde, res.body.accessToken);
      const setup = await pedir('post', '/api/auth/2fa/setup', donde, {}, res.body.accessToken);
      const confirmar = await pedir('post', '/api/auth/2fa/confirm', donde, { code: totp(setup.body.secret) }, res.body.accessToken);
      const despues = await editarPerfil(donde, confirmar.body.accessToken);
      return { antes: resumen(antes), setup: setup.status, confirmar: confirmar.status, claims: jwtPayload(confirmar.body.accessToken ?? 'a.e30.b'), despues: despues.status };
    },
    verificar: ({ antes, setup, confirmar, claims, despues }) => {
      expect(antes).toEqual(BLOQUEADO);
      expect([setup, confirmar]).toEqual([200, 200]);
      expect(claims.enroll).toBeUndefined();
      expect(claims.twoFactor).toBe(true);
      expect(despues).toBe(200);
    },
  });

  describeCase('segundo factor (e2e)', {
    que: 'un admin que ya tiene 2FA',
    espera: 'inicia sesion con su codigo y no queda limitado',
    ejecutar: async () => {
      const { secret } = await createAdmin(t, 'admin-con@correo.com', true);
      const desafio = await login('admin-con@correo.com', lugar(40));
      const res = await pedir('post', '/api/auth/login/2fa', lugar(40), { challengeToken: desafio.body.challengeToken, code: totp(secret) });
      return res.body.enrollment;
    },
    verificar: (enrollment) => expect(enrollment).toMatchObject({ required: true, hasFactor: true, blocked: false }),
  });

  describeCase('segundo factor (e2e)', {
    que: 'el admin de la passkey quita su ULTIMO factor',
    espera: 'se permite (con dispositivo confirmado); en el siguiente token vuelve a quedar limitado',
    ejecutar: async () => {
      const lista = await pedir('get', PK, admin.donde, undefined, admin.token);
      const quitar = await pedir('delete', `${PK}/${lista.body.items[0].id}`, admin.donde, undefined, admin.token);
      const nuevaSesion = await login('admin-sin@correo.com', admin.donde);
      const renovado = await pedir('post', '/api/auth/refresh', { ...admin.donde, refresh: cookieDe(nuevaSesion, 'refresh_token') }, {});
      const perfil = await editarPerfil(admin.donde, renovado.body.accessToken);
      return { quitar: quitar.status, enrollment: renovado.body.enrollment, perfil: resumen(perfil) };
    },
    verificar: ({ quitar, enrollment, perfil }) => {
      expect(quitar).toBe(204);
      expect(enrollment).toMatchObject({ hasFactor: false, mustEnrollNow: true, blocked: true });
      expect(perfil).toEqual(BLOQUEADO);
    },
  });
});

describe('Segundo factor obligatorio: modo monitor (e2e)', () => {
  let restaurarEnv: Array<() => void> = [];

  beforeAll(async () => {
    restaurarEnv = [overrideEnv('SECOND_FACTOR_MODE', 'monitor'), overrideEnv('RISK_MODE', 'monitor'), overrideEnv('TRUST_PROXY', 'true')];
    t = await createTestApp();
  });
  afterAll(async () => {
    restaurarEnv.forEach((restaurar) => restaurar());
    await t.close();
  });

  describeCase('segundo factor monitor (e2e)', {
    que: 'en monitor un admin sin factor NO se bloquea, pero el estado lo avisa',
    espera: 'enrollment.mustEnrollNow true y blocked false; el token no lleva enroll; sus rutas funcionan',
    ejecutar: async () => {
      await adminSinFactor('monitor@correo.com');
      const res = await login('monitor@correo.com', lugar(60));
      const perfil = await editarPerfil(lugar(60, { device: cookieDe(res, 'device_token') }), res.body.accessToken);
      return { enrollment: res.body.enrollment, claims: jwtPayload(res.body.accessToken), perfil: perfil.status };
    },
    verificar: ({ enrollment, claims, perfil }) => {
      expect(enrollment).toMatchObject({ mode: 'monitor', required: true, mustEnrollNow: true, blocked: false });
      expect(claims.enroll).toBeUndefined();
      expect(perfil).toBe(200);
    },
  });
});
