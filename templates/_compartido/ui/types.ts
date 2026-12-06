import type { Locale, SiteData, SiteDataPage, StoreItemDetail } from '@app/shared';

/** Traductor de textos fijos: busca la clave en la plantilla, luego en el diccionario comun; si falta en ingles usa el espanol. */
export type Translate = (key: string, vars?: Record<string, string | number>) => string;

/** Lo que apps/sites calcula para cada pagina y le pasa a la plantilla (la plantilla no lee el entorno ni llama al API). */
export interface RenderContext {
  locale: Locale;
  /** Paginas activas del sitio para el menu, en orden, con su ruta en el idioma actual. */
  nav: Array<{ key: string; href: string; current: boolean }>;
  /** Esta misma pagina en cada idioma activo (hreflang y selector de idioma). */
  alternates: Array<{ locale: Locale; href: string }>;
  /** URL absoluta canonica de esta pagina. */
  canonical: string;
  /** Base publica de las imagenes subidas (fase 3); null = se muestra un marcador en su lugar. */
  mediaBaseUrl: string | null;
  /** Pagina de la plataforma (destino del mini "hecho con"). */
  platformUrl: string;
  /** true en la vista previa de plantillas: no se indexa. */
  preview: boolean;
  /** Solo en las paginas de la tienda (/tienda, /pedido): direcciones y datos que necesitan las islas de store-kit. */
  store?: {
    catalogPath: string;
    /** Ficha de un producto: `${itemPath}/<slug>`. */
    itemPath: string;
    cartPath: string;
    /** Pagina del pedido: `${orderPath}/<token>`. */
    orderPath: string;
    /** Clave publica de Turnstile; null = sin widget. */
    turnstileSiteKey: string | null;
    /** El producto de la ficha (pagina "producto"); null en las otras. */
    item: StoreItemDetail | null;
    /** El token del enlace /pedido/<token> cuando la pagina "carrito" muestra un pedido. */
    orderToken: string | null;
  };
  t: Translate;
}

/** Props de toda pagina de plantilla (pages/<key>.astro) y de su Layout. */
export interface TemplatePageProps {
  site: SiteData;
  page: SiteDataPage;
  ctx: RenderContext;
}

/** Contenido de una seccion tal como llega (ya validado por el API contra el manifiesto, pero se lee con cuidado). */
export type SectionContent = Record<string, unknown>;

/** Props de toda seccion: su contenido y el contexto. */
export interface SectionProps {
  content: SectionContent;
  ctx: RenderContext;
  site: SiteData;
}
