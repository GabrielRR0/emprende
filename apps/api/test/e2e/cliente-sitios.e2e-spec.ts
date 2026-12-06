import request from 'supertest';
import { describeCase } from '../support/describe-case';
import { createTestApp, type TestApp } from '../support/test-app';

/**
 * Cliente `sites` (el servidor Astro de los sitios publicos): no se limita por IP (todas las visitas llegan desde sus
 * pocas IPs) y, a cambio, solo puede usar las rutas marcadas con @SitesServer().
 */
let t: TestApp;

beforeAll(async () => {
  t = await createTestApp();
});
afterAll(() => t.close());

describe('Cliente del servidor de sitios (e2e)', () => {
  describeCase('cliente sites (e2e)', {
    que: 'el servidor de sitios pide mas de 120 veces por minuto el sitio por host',
    espera: 'ninguna respuesta 429 (todas 404: el host no existe); la app web si llega al limite',
    ejecutar: async () => {
      const url = '/api/public/sites/resolve?host=nadie.localhost';
      const sitios: number[] = [];
      for (let i = 0; i < 125; i++) sitios.push((await t.sites('get')(url)).status);
      const web: number[] = [];
      for (let i = 0; i < 125; i++) web.push((await t.web('get')(url)).status);
      return { sitios: [...new Set(sitios)], webLimitada: web.includes(429) };
    },
    verificar: (r) => expect(r).toEqual({ sitios: [404], webLimitada: true }),
  });

  describeCase('cliente sites (e2e)', {
    que: 'con la clave del servidor de sitios no se puede usar ninguna otra ruta',
    espera: '403 en login, registro y planes (aunque la clave sea correcta)',
    ejecutar: async () => [
      (await t.sites('post')('/api/auth/login').send({ email: 'x@correo.com', password: 'Incorrecta1' })).status,
      (await t.sites('post')('/api/auth/register').send({})).status,
      (await t.sites('get')('/api/plans')).status,
    ],
    verificar: (estados) => expect(estados).toEqual([403, 403, 403]),
  });

  describeCase('cliente sites (e2e)', {
    que: 'una clave equivocada o un cliente inventado ("toString") no pasan',
    espera: '403 en ambos casos',
    ejecutar: async () => {
      const url = '/api/public/sites/resolve?host=nadie.localhost';
      const server = t.app.getHttpServer();
      return [
        (await request(server).get(url).set({ 'x-app-client': 'sites', 'x-app-key': 'otra' })).status,
        (await request(server).get(url).set({ 'x-app-client': 'toString', 'x-app-key': 'x' })).status,
      ];
    },
    verificar: (estados) => expect(estados).toEqual([403, 403]),
  });
});
