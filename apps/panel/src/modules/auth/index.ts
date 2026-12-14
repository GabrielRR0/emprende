// Unico punto de entrada del modulo auth: lo demas del panel solo importa de aqui.
export { applySession, bootSession, isAdmin, isAuthed, session } from './composables/session';
export { authService, type TwoFactorSetup } from './services/auth.service';
export { createPasskey, getPasskey, passkeyMessage, type PasskeyOptions } from './services/passkey-browser';
export { passkeysAvailable } from './utils/passkey';

/** Pantallas del modulo, cargadas bajo demanda (cada una es su propio paquete de JavaScript). */
export const authPages = {
  login: () => import('./components/LoginPage.vue'),
  register: () => import('./components/RegisterPage.vue'),
  verify: () => import('./components/VerifyEmailPage.vue'),
};
