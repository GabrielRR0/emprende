import { ref } from 'vue';

export interface CurrentSite {
  id: string;
  name: string;
  published: boolean;
  /** Pedidos por responder (null mientras carga o si no se pudo leer). */
  pending: number | null;
}

/** Sitio que se esta administrando: lo escribe SiteWorkspace y lo lee el menu lateral. null fuera de un sitio. */
export const currentSite = ref<CurrentSite | null>(null);
