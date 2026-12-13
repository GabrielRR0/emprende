import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/common/prisma';
import { DbSupport } from '@/support/db';
import type { AdminStatsResource, StatCountResource, StatSiteResource } from '../contracts/resources';
import { fillMonths, LIST_SIZE, lastMonths, monthsStart, WINDOW_DAYS, windowStart } from '../utils/stats-rules';

/** Pedidos que ya se cobraron: de ahi salen las ventas. */
const PAID = [DbSupport.OrderStatus.PAID, DbSupport.OrderStatus.IN_DELIVERY, DbSupport.OrderStatus.DELIVERED];

const siteSelect = { id: true, slug: true, name: true, templateId: true, status: true, suspendedAt: true, createdAt: true } as const;
type SiteRow = { id: string; slug: string; name: string; templateId: string; status: string; suspendedAt: Date | null; createdAt: Date };

const toSite = (row: SiteRow, orders: number | null): StatSiteResource => ({
  id: row.id,
  slug: row.slug,
  name: row.name,
  templateId: row.templateId,
  status: row.status,
  suspended: row.suspendedAt !== null,
  orders,
  createdAt: row.createdAt,
});

/**
 * Resumen de solo lectura para el super admin. Todo son conteos y agregados con indices (createdAt, planId, templateId):
 * lo historico va con `count` y lo demas queda acotado a una ventana de fechas, asi no recorre tablas enteras.
 */
@Injectable()
export class AdminStatsService {
  constructor(private readonly prisma: PrismaService) {}

  async overview(now: Date = new Date()): Promise<AdminStatsResource> {
    const since = windowStart(now);
    const months = lastMonths(now);
    const merchants: DbSupport.Prisma.UserWhereInput = { roles: { has: DbSupport.Role.MERCHANT } };
    const inWindow = { createdAt: { gte: since } };

    const [userStatus, monthRows, siteStatus, siteSuspended, withStore, byTemplate, byPlan, plans, items, activeItems] = await Promise.all([
      this.prisma.user.groupBy({ by: ['status'], where: merchants, _count: { _all: true } }),
      this.prisma.$queryRaw<Array<{ month: string; count: number }>>`
        SELECT to_char(date_trunc('month', "createdAt"), 'YYYY-MM') AS month, count(*)::int AS count
        FROM "User" WHERE "createdAt" >= ${monthsStart(now)} AND 'MERCHANT' = ANY("roles") GROUP BY 1`,
      this.prisma.site.groupBy({ by: ['status'], where: { suspendedAt: null }, _count: { _all: true } }),
      this.prisma.site.count({ where: { suspendedAt: { not: null } } }),
      this.prisma.site.count({ where: { storeTemplateId: { not: null } } }),
      this.prisma.site.groupBy({ by: ['templateId'], _count: { _all: true } }),
      this.prisma.site.groupBy({ by: ['planId'], _count: { _all: true } }),
      this.prisma.plan.findMany({ select: { id: true, code: true } }),
      this.prisma.catalogItem.count(),
      this.prisma.catalogItem.count({ where: { status: DbSupport.CatalogItemStatus.ACTIVE } }),
    ]);

    const [ordersAll, ordersByStatus, sales, recent, top] = await Promise.all([
      this.prisma.order.count(),
      this.prisma.order.groupBy({ by: ['status'], where: inWindow, _count: { _all: true } }),
      this.prisma.order.groupBy({ by: ['currency'], where: { ...inWindow, status: { in: PAID } }, _count: { _all: true }, _sum: { total: true } }),
      this.prisma.site.findMany({ orderBy: { createdAt: 'desc' }, take: LIST_SIZE, select: siteSelect }),
      this.prisma.order.groupBy({ by: ['siteId'], where: inWindow, _count: { _all: true }, orderBy: { _count: { siteId: 'desc' } }, take: LIST_SIZE }),
    ]);
    const topRows = await this.prisma.site.findMany({ where: { id: { in: top.map((row) => row.siteId) } }, select: siteSelect });

    const count = (rows: Array<{ status: string; _count: { _all: number } }>, status: string) => rows.find((row) => row.status === status)?._count._all ?? 0;
    const labelled = (rows: Array<{ key: string; count: number }>): StatCountResource[] => rows.map((row) => ({ ...row, label: row.key })).sort((a, b) => b.count - a.count);
    const planCode = new Map(plans.map((plan) => [plan.id, plan.code]));
    const merchantsActive = count(userStatus, DbSupport.UserStatus.ACTIVE);
    const merchantsSuspended = count(userStatus, DbSupport.UserStatus.SUSPENDED);
    const published = count(siteStatus, DbSupport.SiteStatus.PUBLISHED);
    const draft = count(siteStatus, DbSupport.SiteStatus.DRAFT);

    return {
      generatedAt: now,
      windowDays: WINDOW_DAYS,
      users: { merchants: merchantsActive + merchantsSuspended, active: merchantsActive, suspended: merchantsSuspended, byMonth: fillMonths(monthRows, months) },
      sites: {
        total: published + draft + siteSuspended,
        published,
        draft,
        suspended: siteSuspended,
        withStore,
        byTemplate: labelled(byTemplate.map((row) => ({ key: row.templateId, count: row._count._all }))),
        byPlan: labelled(byPlan.map((row) => ({ key: planCode.get(row.planId) ?? row.planId, count: row._count._all }))),
      },
      catalog: { items, active: activeItems },
      orders: {
        all: ordersAll,
        inWindow: ordersByStatus.reduce((sum, row) => sum + row._count._all, 0),
        byStatus: labelled(ordersByStatus.map((row) => ({ key: row.status, count: row._count._all }))),
      },
      sales: sales.map((row) => ({ currency: row.currency, orders: row._count._all, total: row._sum.total ?? 0 })).sort((a, b) => b.total - a.total),
      recentSites: recent.map((row) => toSite(row, null)),
      topSites: top.flatMap((row) => {
        const site = topRows.find((candidate) => candidate.id === row.siteId);
        return site ? [toSite(site, row._count._all)] : [];
      }),
    };
  }
}
