import type { LocalizedText, TemplateCategory, TemplateKind, TemplatePage } from '@app/shared';

/** Una plantilla en la galeria. */
export interface TemplateResource {
  id: string;
  category: TemplateCategory;
  kind: TemplateKind;
  name: LocalizedText;
  description: LocalizedText;
  /** Codigo del plan minimo; null = gratis. */
  minPlan: string | null;
  /** Elegida por el admin para mostrarse primero. */
  featured: boolean;
}

/** Una plantilla con sus paginas y los campos editables de cada seccion (el panel arma el editor con esto). */
export interface TemplateDetailResource extends TemplateResource {
  pages: TemplatePage[];
}

/** Una plantilla vista por el admin. */
export interface AdminTemplateResource extends TemplateResource {
  /** Decision del admin: false = no se ofrece. */
  active: boolean;
  /** false = ya no esta en el repositorio (los sitios que la usan siguen funcionando). */
  available: boolean;
  /** Sitios que la usan hoy. */
  sites: number;
  syncedAt: Date;
}

/** Resultado de `pnpm templates:sync`. */
export interface TemplateSyncResultResource {
  created: string[];
  updated: string[];
  unchanged: string[];
  /** Ya no estan en el repositorio: quedan como no disponibles (no se borran). */
  retired: string[];
}
