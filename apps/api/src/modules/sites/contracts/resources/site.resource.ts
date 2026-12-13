import type { CurrencyCode, Locale, LocalizedText, SiteTheme, TemplateCategory } from '@app/shared';

/** El sitio como lo ve su dueno en el panel. */
export interface SiteResource {
  id: string;
  slug: string;
  name: string;
  category: TemplateCategory;
  templateId: string;
  theme: SiteTheme;
  locales: Locale[];
  currency: CurrencyCode;
  /** Plantilla de la tienda (/tienda); null = sin tienda. */
  storeTemplateId: string | null;
  /** DRAFT = solo lo ve su dueno; PUBLISHED = visible en su direccion. */
  status: 'DRAFT' | 'PUBLISHED';
  /** Suspendido por el admin: no se ve aunque este publicado. */
  suspended: boolean;
  /** Sube con cada cambio visible. */
  version: number;
  publishedAt: Date | null;
  /** Direccion publica (subdominio). */
  url: string;
  plan: { code: string; name: LocalizedText };
  createdAt: Date;
  updatedAt: Date;
}

export interface SiteListResource {
  items: SiteResource[];
}

/** Resultado de revisar un slug. */
export interface SlugCheckResource {
  /** Ya normalizado (minusculas). */
  slug: string;
  available: boolean;
  /** Por que no sirve (formato, reservado o tomado); null si esta libre. */
  problem: string | null;
  /** La direccion que tendria el sitio con ese slug, segun el modo de direcciones del admin (ruta o subdominio). */
  url: string;
}

/** Un sitio visto por el admin. */
export interface AdminSiteResource extends SiteResource {
  ownerId: string;
  suspendedReason: string | null;
}

export interface AdminSiteListResource {
  items: AdminSiteResource[];
  /** Para pedir la pagina siguiente (`after`); null = no hay mas. */
  nextCursor: string | null;
}
