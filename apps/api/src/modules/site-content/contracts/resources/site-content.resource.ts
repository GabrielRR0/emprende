import type { FieldSpec, Locale, LocalizedText } from '@app/shared';

/** Una seccion: sus campos (para armar el formulario) y lo que guardo el dueno. */
export interface SiteContentSectionResource {
  key: string;
  label: LocalizedText;
  fields: Record<string, FieldSpec>;
  /** {} si aun no se guardo nada (la plantilla muestra sus textos de ejemplo). */
  content: Record<string, unknown>;
  updatedAt: Date | null;
}

export interface SiteContentPageResource {
  key: string;
  /** Obligatoria de la categoria: siempre activa. */
  required: boolean;
  enabled: boolean;
  sections: SiteContentSectionResource[];
}

/** El contenido editable del sitio, segun su plantilla actual. */
export interface SiteContentResource {
  siteId: string;
  templateId: string;
  locales: Locale[];
  pages: SiteContentPageResource[];
  /** Paginas activas que permite el plan; null = sin limite. */
  pageLimit: number | null;
}

/** Una seccion recien guardada. */
export interface SavedSectionResource {
  pageKey: string;
  key: string;
  content: Record<string, unknown>;
  updatedAt: Date;
  /** Version del sitio despues del cambio. */
  version: number;
}
