// Unico punto de entrada del modulo sites.
export { sitesService, type Site } from './services/sites.service';

/** Pantallas del modulo, cargadas bajo demanda (cada una es su propio paquete de JavaScript). */
export const sitesPages = {
  list: () => import('./components/SitesPage.vue'),
  create: () => import('./components/CreateSitePage.vue'),
};
