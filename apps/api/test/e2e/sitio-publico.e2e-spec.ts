import { describeCase } from '../support/describe-case';
import { overrideEnv } from '../support/env-helpers';
import { adminSession, createSite, merchant, syncTemplates, type Session } from '../support/site-helpers';
import { createTestApp, type TestApp } from '../support/test-app';

/**
 * Sitio publico por host (lo que pide apps/sites). Esta suite enciende la cache (en los demas tests esta apagada)
 * para probar que cada cambio del dueno o del admin se ve al instante.
 */
let t: TestApp;
let ana: Session;
let siteId: string;
let restaurar: () => void;
const HOST = 'ana-publica.localhost:4321';
const resolver = (host = HOST) => t.web('get')(`/api/public/sites/resolve?host=${encodeURIComponent(host)}`);

beforeAll(async () => {
  restaurar = overrideEnv('CACHE_TTL_SECONDS', '60');
  t = await createTestApp();
  await syncTemplates(t);
  ana = await merchant(t, 'ana-publica@correo.com');
  siteId = await createSite(ana, 'ana-publica', { locales: ['es', 'en'] });
  await ana.as('put')(`/api/sites/${siteId}/content/pages/home/sections/hero`).send({ content: { title: { es: 'Bienvenidos', en: 'Welcome' } } });
});
afterAll(async () => {
  await t.close();
  restaurar();
});

describe('Sitio publico (e2e)', () => {
  describeCase('publico (e2e)', {
    que: 'un sitio en borrador no se ve',
    espera: '404 igual que un host que no existe',
    ejecutar: async () => [(await resolver()).status, (await resolver('nadie.localhost')).status],
    verificar: (estados) => expect(estados).toEqual([404, 404]),
  });

  describeCase('publico (e2e)', {
    que: 'publicado: devuelve SiteData sin ids internos ni datos del dueno, sin cookies y con Cache-Control publico',
    espera: 'paginas activas con su contenido, badge true (plan gratis), idiomas es/en; sin Set-Cookie',
    ejecutar: async () => {
      await ana.as('post')(`/api/sites/${siteId}/publish`);
      return resolver();
    },
    verificar: (res) => {
      expect(res.status).toBe(200);
      expect(res.headers['set-cookie']).toBeUndefined();
      expect(res.headers['cache-control']).toContain('public');
      expect(res.body).toMatchObject({ slug: 'ana-publica', templateId: 'servicios-a', locales: ['es', 'en'], badge: true });
      expect(res.body.pages.map((p: { key: string }) => p.key)).toEqual(['home', 'about', 'servicios', 'contacto']);
      expect(res.body.pages[0].sections[0]).toEqual({ key: 'hero', content: { title: { es: 'Bienvenidos', en: 'Welcome' } } });
      const texto = JSON.stringify(res.body);
      for (const interno of [siteId, ana.userId, 'ownerId', 'planId', 'ana-publica@correo.com']) expect(texto).not.toContain(interno);
    },
  });

  describeCase('publico (e2e)', {
    que: 'con la cache encendida, un cambio del dueno se ve en la siguiente visita',
    espera: 'el titulo nuevo y la version mayor, sin esperar a que venza la cache',
    ejecutar: async () => {
      const antes = (await resolver()).body.version;
      await ana.as('put')(`/api/sites/${siteId}/content/pages/home/sections/hero`).send({ content: { title: { es: 'Nuevo titulo' } } });
      const despues = (await resolver()).body;
      return { antes, despues: despues.version, titulo: despues.pages[0].sections[0].content.title.es };
    },
    verificar: ({ antes, despues, titulo }) => {
      expect(titulo).toBe('Nuevo titulo');
      expect(despues).toBeGreaterThan(antes);
    },
  });

  describeCase('publico (e2e)', {
    que: 'el admin suspende el sitio y luego lo reactiva',
    espera: 'suspendido 404 al instante; reactivado vuelve publicado (no pasa a borrador)',
    ejecutar: async () => {
      const admin = await adminSession(t, 'admin-publico@correo.com');
      await admin.as('patch')(`/api/admin/sites/${siteId}/suspension`).send({ suspended: true, reason: 'contenido reportado' });
      const suspendido = (await resolver()).status;
      const reactivar = await admin.as('patch')(`/api/admin/sites/${siteId}/suspension`).send({ suspended: false });
      return { suspendido, estado: reactivar.body.status, visible: (await resolver()).status };
    },
    verificar: (r) => expect(r).toEqual({ suspendido: 404, estado: 'PUBLISHED', visible: 200 }),
  });

  describeCase('publico (e2e)', {
    que: 'el admin suspende la CUENTA del dueno: su sitio deja de verse al instante y vuelve al reactivarla',
    espera: 'con la cache encendida: 404 justo despues de suspender; 200 al reactivar',
    ejecutar: async () => {
      const admin = await adminSession(t, 'admin-cuentas@correo.com');
      await resolver(); // deja el sitio en la cache
      await admin.as('patch')(`/api/admin/users/${ana.userId}/status`).send({ status: 'SUSPENDED', reason: 'prueba' });
      const suspendida = (await resolver()).status;
      await admin.as('patch')(`/api/admin/users/${ana.userId}/status`).send({ status: 'ACTIVE' });
      return { suspendida, reactivada: (await resolver()).status };
    },
    verificar: (r) => expect(r).toEqual({ suspendida: 404, reactivada: 200 }),
  });

  describeCase('publico (e2e)', {
    que: 'hosts que no son un subdominio directo de los sitios no resuelven',
    espera: '404 para otro dominio, dos niveles y el dominio raiz; 400 para un host con caracteres raros',
    ejecutar: async () => [
      (await resolver('ana-publica.otro.com')).status,
      (await resolver('x.ana-publica.localhost')).status,
      (await resolver('localhost')).status,
      (await resolver('ana publica<script>.localhost')).status,
    ],
    verificar: (estados) => expect(estados).toEqual([404, 404, 404, 400]),
  });

  describeCase('publico (e2e)', {
    que: 'el modo de direcciones lo cambia el admin y rige al instante, con la cache encendida y sin borrar ningun sitio',
    espera: 'por ruta de entrada (/s/<slug>), subdominio al cambiarlo y otra vez ruta al borrar el ajuste; un valor invalido da 400 y no cambia nada',
    ejecutar: async () => {
      const admin = await adminSession(t, 'admin-direcciones@correo.com');
      const origen = async () => (await resolver()).body.origin as string;
      const entrada = await origen();
      const invalido = await admin.as('put')('/api/admin/settings/sites.addressMode').send({ value: 'otro' });
      const sinCambio = await origen();
      const cambio = await admin.as('put')('/api/admin/settings/sites.addressMode').send({ value: 'subdomain' });
      const subdominio = await origen();
      const url = (await ana.as('get')(`/api/sites/${siteId}`)).body.url as string;
      await admin.as('delete')('/api/admin/settings/sites.addressMode');
      return { entrada, invalido: invalido.status, sinCambio, cambio: cambio.status, subdominio, url, vuelta: await origen() };
    },
    verificar: (r) => {
      expect(r.entrada).toMatch(/^https?:\/\/[^/]+\/s\/ana-publica$/);
      expect(r.invalido).toBe(400);
      expect(r.sinCambio).toBe(r.entrada);
      expect(r.cambio).toBe(200);
      expect(r.subdominio).toMatch(/^https?:\/\/ana-publica\./);
      expect(r.url).toBe(r.subdominio);
      expect(r.vuelta).toBe(r.entrada);
    },
    describirObtenido: (r) => JSON.stringify(r),
  });
});
