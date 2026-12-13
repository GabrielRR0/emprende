// Unico punto de entrada del modulo sites.
export { sitesService, type Site } from './services/sites.service';
export { contentService, type MediaImage } from './services/content.service';
export { absoluteUrl } from './composables/useSiteContent';
export { SITE_CURRENCIES } from './composables/useSiteCurrency';

/** Pantallas del modulo, cargadas bajo demanda (cada una es su propio paquete de JavaScript). */
export const sitesPages = {
  list: () => import('./components/SitesPage.vue'),
  create: () => import('./components/CreateSitePage.vue'),
  workspace: () => import('./components/SiteWorkspace.vue'),
  summary: () => import('./components/SummaryPage.vue'),
  content: () => import('./components/EditContentPage.vue'),
  settings: () => import('./components/SiteSettingsPage.vue'),
  template: () => import('./components/ChangeTemplatePage.vue'),
};
