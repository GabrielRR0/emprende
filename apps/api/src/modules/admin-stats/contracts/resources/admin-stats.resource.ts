/** Un conteo con su etiqueta (plantilla, plan, estado...). */
export interface StatCountResource {
  key: string;
  label: string;
  count: number;
}

/** Un mes (`2026-12`, en UTC) con cuantas cuentas de emprendedor se crearon. */
export interface MonthCountResource {
  month: string;
  count: number;
}

/** Ventas de los pedidos ya pagados de la ventana, por moneda (montos en la unidad menor de esa moneda). */
export interface SalesResource {
  currency: string;
  orders: number;
  total: number;
}

/** Un sitio en las listas del resumen: solo nombre y direccion, nada del dueno. */
export interface StatSiteResource {
  id: string;
  slug: string;
  name: string;
  templateId: string;
  status: string;
  suspended: boolean;
  /** Pedidos de la ventana (solo en "sitios mas activos"). */
  orders: number | null;
  createdAt: Date;
}

/** Resumen del servicio para el super admin. Solo conteos y nombres de sitio: nunca correos ni datos de compradores. */
export interface AdminStatsResource {
  generatedAt: Date;
  /** Dias de la ventana de pedidos y ventas. */
  windowDays: number;
  users: { merchants: number; active: number; suspended: number; byMonth: MonthCountResource[] };
  sites: { total: number; published: number; draft: number; suspended: number; withStore: number; byTemplate: StatCountResource[]; byPlan: StatCountResource[] };
  catalog: { items: number; active: number };
  /** `total` y `all` cuentan todo; el resto de pedidos, solo la ventana. */
  orders: { all: number; inWindow: number; byStatus: StatCountResource[] };
  sales: SalesResource[];
  recentSites: StatSiteResource[];
  topSites: StatSiteResource[];
}
