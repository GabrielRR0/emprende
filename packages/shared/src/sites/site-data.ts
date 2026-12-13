import type { CurrencyCode } from '../commerce/money';
import type { SiteStore } from '../commerce/store';
import type { Locale } from '../i18n/locales';
import type { TemplateCategory } from '../templates/categories';
import type { SiteTheme } from './theme';

/** Una seccion con el contenido que escribio el emprendedor (ya validado contra el manifiesto). */
export interface SiteDataSection {
  key: string;
  content: Record<string, unknown>;
}

export interface SiteDataPage {
  key: string;
  sections: SiteDataSection[];
}

/**
 * Lo unico que recibe una plantilla para pintar un sitio (GET /api/public/sites/resolve). Es publico: no lleva ids
 * internos, datos del dueno ni nada que no se vaya a mostrar.
 */
export interface SiteData {
  slug: string;
  /** Direccion publica canonica del sitio segun el modo del admin (sin barra final): https://<slug>.<host> o https://<host>/s/<slug>. */
  origin: string;
  name: string;
  category: TemplateCategory;
  templateId: string;
  theme: SiteTheme;
  /** Idiomas activos; siempre incluye 'es'. Sin 'en' el sitio no expone /en. */
  locales: Locale[];
  /** Paginas activas, en el orden del manifiesto. */
  pages: SiteDataPage[];
  /** Moneda de los precios (unidades menores: CLP sin decimales, USD en centavos). */
  currency: CurrencyCode;
  /** Tienda (/tienda) si el sitio la activo; null si no. */
  store: SiteStore | null;
  /** true = se muestra el mini "hecho con" en el footer (el plan no lo oculta). */
  badge: boolean;
  /** Sube con cada cambio publicado: sirve para invalidar caches. */
  version: number;
  publishedAt: string;
}
