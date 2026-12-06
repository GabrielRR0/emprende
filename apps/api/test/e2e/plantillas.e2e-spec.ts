import { describeCase } from '../support/describe-case';
import { adminSession, createSite, merchant, syncTemplates, type Session } from '../support/site-helpers';
import { SERVICIOS_A, SERVICIOS_B, SERVICIOS_PRO, TEMPLATE_FIXTURES } from '../support/template-fixtures';
import { createTestApp, type TestApp } from '../support/test-app';

/** Catalogo de plantillas: sync desde manifiestos (todo o nada, sin pisar al admin) y galeria publica. */
let t: TestApp;
let admin: Session;

const errorDe = async (promesa: Promise<unknown>) => {
  try {
    await promesa;
    return null;
  } catch (error) {
    return (error as { response?: { problems?: string[] }; message: string }).response?.problems?.join(' | ') ?? (error as Error).message;
  }
};

beforeAll(async () => {
  t = await createTestApp();
  admin = await adminSession(t, 'admin-plantillas@correo.com');
});
afterAll(() => t.close());

describe('Plantillas (e2e)', () => {
  describeCase('plantillas (e2e)', {
    que: 'la primera sincronizacion crea las cuatro plantillas y lo registra en la auditoria',
    espera: '4 creadas (3 de sitio y 1 de tienda); un registro templates.sync',
    ejecutar: async () => ({ resultado: await syncTemplates(t), auditados: await t.prisma.auditLog.count({ where: { action: 'templates.sync' } }) }),
    verificar: ({ resultado, auditados }) => {
      expect(resultado.created.sort()).toEqual(['servicios-a', 'servicios-b', 'servicios-pro', 'tienda-a']);
      expect(auditados).toBe(1);
    },
  });

  describeCase('plantillas (e2e)', {
    que: 'un manifiesto invalido en el lote: no se sincroniza ninguno',
    espera: 'error que nombra el problema; servicios-a conserva su nombre aunque venia cambiado en el mismo lote',
    ejecutar: async () => {
      const roto = { ...SERVICIOS_B, id: 'roto', pages: [{ key: 'home', sections: [] }] };
      const error = await errorDe(syncTemplates(t, [{ ...SERVICIOS_A, name: { es: 'Cambiado' } }, roto]));
      return { error, nombre: ((await t.prisma.template.findUniqueOrThrow({ where: { id: 'servicios-a' } })).name as { es: string }).es };
    },
    verificar: ({ error, nombre }) => {
      expect(error).toContain('roto');
      expect(nombre).toBe('Servicios A');
    },
  });

  describeCase('plantillas (e2e)', {
    que: 'una lista vacia o un plan minimo que no existe se rechazan',
    espera: 'error en ambos casos (una lista vacia retiraria todo el catalogo)',
    ejecutar: async () => [await errorDe(syncTemplates(t, [])), await errorDe(syncTemplates(t, [{ ...SERVICIOS_PRO, minPlan: 'platino' }, SERVICIOS_A, SERVICIOS_B]))],
    verificar: ([vacia, plan]) => {
      expect(vacia).toContain('ningun manifiesto');
      expect(plan).toContain('el plan "platino" no existe');
    },
  });

  describeCase('plantillas (e2e)', {
    que: 'el admin apaga servicios-b y la destaca; el siguiente sync cambia su nombre pero NO pisa esas decisiones',
    espera: 'nombre nuevo, active false y featured true; la galeria publica ya no la ofrece',
    ejecutar: async () => {
      const flags = await admin.as('patch')('/api/admin/templates/servicios-b').send({ active: false, featured: true });
      const sync = await syncTemplates(t, [SERVICIOS_A, { ...SERVICIOS_B, name: { es: 'Servicios B v2' } }, SERVICIOS_PRO]);
      const fila = await t.prisma.template.findUniqueOrThrow({ where: { id: 'servicios-b' } });
      const galeria = (await t.web('get')('/api/templates?category=servicios')).body.map((p: { id: string }) => p.id);
      return { flags: flags.status, actualizadas: sync.updated, fila: { nombre: (fila.name as { es: string }).es, active: fila.active, featured: fila.featured }, galeria };
    },
    verificar: ({ flags, actualizadas, fila, galeria }) => {
      expect(flags).toBe(200);
      expect(actualizadas).toEqual(['servicios-b']);
      expect(fila).toEqual({ nombre: 'Servicios B v2', active: false, featured: true });
      expect(galeria).toEqual(['servicios-a', 'servicios-pro']);
    },
  });

  describeCase('plantillas (e2e)', {
    que: 'una plantilla que sale del repositorio se retira sin borrarse: el sitio que la usa sigue intacto',
    espera: 'retirada servicios-a (available false), el sitio conserva su plantilla y ya no se ofrece a sitios nuevos',
    ejecutar: async () => {
      const dueno = await merchant(t, 'dueno-plantilla@correo.com');
      const siteId = await createSite(dueno, 'usa-plantilla-a');
      const sync = await syncTemplates(t, [SERVICIOS_B, SERVICIOS_PRO]);
      const fila = await t.prisma.template.findUniqueOrThrow({ where: { id: 'servicios-a' } });
      const sitio = await dueno.as('get')(`/api/sites/${siteId}`);
      const otro = await merchant(t, 'nuevo-plantilla@correo.com');
      const nuevo = await otro.as('post')('/api/sites').send({ name: 'X', slug: 'quiere-a', category: 'servicios', templateId: 'servicios-a' });
      return { retiradas: sync.retired, disponible: fila.available, plantillaDelSitio: sitio.body.templateId, nuevo: nuevo.status };
    },
    verificar: (r) => expect(r).toEqual({ retiradas: ['servicios-a'], disponible: false, plantillaDelSitio: 'servicios-a', nuevo: 400 }),
  });

  describeCase('plantillas (e2e)', {
    que: 'si vuelve al repositorio, se ofrece otra vez',
    espera: 'servicios-a actualizada (available true)',
    ejecutar: async () => {
      const sync = await syncTemplates(t, TEMPLATE_FIXTURES);
      return { actualizadas: sync.updated, disponible: (await t.prisma.template.findUniqueOrThrow({ where: { id: 'servicios-a' } })).available };
    },
    verificar: ({ actualizadas, disponible }) => {
      expect(actualizadas).toContain('servicios-a');
      expect(disponible).toBe(true);
    },
  });

  describeCase('plantillas (e2e)', {
    que: 'el detalle publico trae las paginas y los campos de cada seccion',
    espera: 'servicios-a con 6 paginas y el campo title de la portada',
    ejecutar: async () => (await t.web('get')('/api/templates/servicios-a')).body,
    verificar: (detalle) => {
      expect(detalle.pages).toHaveLength(6);
      expect(detalle.pages[0].sections[0].fields.title).toEqual({ type: 'text', max: 80, required: true });
    },
  });
});
