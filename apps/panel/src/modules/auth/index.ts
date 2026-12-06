// Unico punto de entrada del modulo auth: lo demas del panel solo importa de aqui.
export { applySession, bootSession, isAuthed, session } from './composables/session';
export { authService } from './services/auth.service';

/** Pantallas del modulo, cargadas bajo demanda (cada una es su propio paquete de JavaScript). */
export const authPages = {
  login: () => import('./components/LoginPage.vue'),
  register: () => import('./components/RegisterPage.vue'),
  verify: () => import('./components/VerifyEmailPage.vue'),
};
