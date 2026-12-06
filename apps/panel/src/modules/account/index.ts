// Unico punto de entrada del modulo account (la cuenta de la persona: seguridad y verificacion en dos pasos).
export const accountPages = {
  security: () => import('./components/SecurityPage.vue'),
};
