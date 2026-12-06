import { DbSupport } from '@/support/db';

type Tx = DbSupport.Prisma.TransactionClient;

/**
 * Que productos ve el publico. Si el sitio tiene mas productos ACTIVOS que los que permite su plan (bajo de plan),
 * no se borra nada: se muestran solo los primeros N por fecha de creacion (y el dueno elige cuales ocultando otros).
 *   'all'  = todos los activos      'none' = ninguno (tope 0)
 *   { createdAt, id } = el ultimo visible: se ve todo lo que va antes o es igual, en orden (createdAt, id)
 */
export type VisibilityCutoff = 'all' | 'none' | { createdAt: Date; id: string };

export async function visibilityCutoff(tx: Tx, siteId: string, limit: number | null): Promise<VisibilityCutoff> {
  if (limit === null) return 'all';
  if (limit <= 0) return 'none';
  const last = await tx.catalogItem.findFirst({
    where: { siteId, status: DbSupport.CatalogItemStatus.ACTIVE },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    skip: limit - 1,
    select: { createdAt: true, id: true },
  });
  return last ?? 'all';
}

/** Condicion Prisma de "visible al publico" (activo y dentro del tope del plan). */
export function visibleWhere(siteId: string, cutoff: VisibilityCutoff): DbSupport.Prisma.CatalogItemWhereInput {
  const base = { siteId, status: DbSupport.CatalogItemStatus.ACTIVE };
  if (cutoff === 'all') return base;
  if (cutoff === 'none') return { ...base, id: { in: [] } };
  return { ...base, OR: [{ createdAt: { lt: cutoff.createdAt } }, { createdAt: cutoff.createdAt, id: { lte: cutoff.id } }] };
}

/** La misma condicion en SQL (para el listado publico con busqueda). */
export function visibleSql(cutoff: VisibilityCutoff): DbSupport.Prisma.Sql {
  if (cutoff === 'all') return DbSupport.Prisma.sql`TRUE`;
  if (cutoff === 'none') return DbSupport.Prisma.sql`FALSE`;
  return DbSupport.Prisma.sql`("createdAt", "id") <= (${cutoff.createdAt}, ${cutoff.id})`;
}
