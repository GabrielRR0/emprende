// Unico punto de entrada del modulo locations (sedes y zonas de entrega).
export { locationsService } from './services/locations.service';
export const locationsPages = {
  list: () => import('./components/LocationsPage.vue'),
};
