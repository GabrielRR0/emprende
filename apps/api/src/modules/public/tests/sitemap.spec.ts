import { describeCase } from '@test/support/describe-case';
import type { PrismaService } from '@/common/prisma';
import { PublicSitesService, SITEMAP_LIMIT } from '../services/public-sites.service';

/** Prisma falso: guarda la consulta que recibe y devuelve las filas dadas. */
const serviceWith = (rows: Array<{ slug: string; publishedAt: Date | null; updatedAt: Date }>) => {
  const calls: Array<Record<string, unknown>> = [];
  const prisma = { site: { findMany: async (args: Record<string, unknown>) => (calls.push(args), rows) } } as unknown as PrismaService;
  return { service: new PublicSitesService(prisma, undefined as never, undefined as never, { urlOf: async () => (slug: string) => `https://x.app/s/${slug}` } as never, undefined as never, undefined as never), calls };
};

describe('Sitemap de la plataforma', () => {
  describeCase('public', {
    que: 'solo lista sitios publicados, no suspendidos y de cuentas activas, con tope',
    espera: 'la consulta filtra por esos tres criterios y pide como maximo el tope',
    ejecutar: async () => {
      const { service, calls } = serviceWith([]);
      await service.sitemapEntries();
      return calls[0];
    },
    verificar: (query) => {
      expect(query).toMatchObject({ where: { status: 'PUBLISHED', suspendedAt: null, owner: { status: 'ACTIVE' } }, take: SITEMAP_LIMIT });
      expect(Object.keys(query?.select as object).sort()).toEqual(['publishedAt', 'slug', 'updatedAt']);
    },
  });

  describeCase('public', {
    que: 'la fecha de cada sitio es la de publicacion o, si falta, la ultima edicion',
    espera: 'dos filas con su fecha ISO',
    ejecutar: async () => {
      const edited = new Date('2026-01-02T00:00:00Z');
      const { service } = serviceWith([
        { slug: 'a', publishedAt: new Date('2026-01-01T00:00:00Z'), updatedAt: edited },
        { slug: 'b', publishedAt: null, updatedAt: edited },
      ]);
      return service.sitemapEntries();
    },
    verificar: (rows) => expect(rows).toEqual([{ slug: 'a', origin: 'https://x.app/s/a', updatedAt: '2026-01-01T00:00:00.000Z' }, { slug: 'b', origin: 'https://x.app/s/b', updatedAt: '2026-01-02T00:00:00.000Z' }]),
  });
});
