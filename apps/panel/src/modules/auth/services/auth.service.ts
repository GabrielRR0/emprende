import { api } from '@/lib/api';
import type { LoginResponse } from '@/lib/api-types';
import type { PasskeyOptions } from './passkey-browser';

export interface HumanCheck {
  enabled: boolean;
  siteKey: string | null;
}

/** Espejo de TwoFactorSetupResource del API. */
export interface TwoFactorSetup {
  secret: string;
  otpauthUrl: string;
  /** Codigo QR como data URL. */
  qrCode: string;
}

const withToken = (token?: string): Record<string, string> => (token ? { 'x-turnstile-token': token } : {});

/** Todas las llamadas de /api/auth que usa el panel. Las pantallas no arman rutas ni cabeceras. */
export const authService = {
  humanCheck: () => api<HumanCheck>('/auth/human-check'),
  login: (email: string, password: string, humanToken?: string) => api<LoginResponse>('/auth/login', { method: 'POST', json: { email, password }, headers: withToken(humanToken) }),
  login2fa: (challengeToken: string, code: string) => api<LoginResponse>('/auth/login/2fa', { method: 'POST', json: { challengeToken, code } }),
  sendEmailCode: (challengeToken: string) => api<void>('/auth/login/2fa/email-code', { method: 'POST', json: { challengeToken } }),
  register: (input: { email: string; password: string; name: string; phone?: string }, humanToken?: string) => api<unknown>('/auth/register', { method: 'POST', json: input, headers: withToken(humanToken) }),
  verifyEmail: (email: string, code: string) => api<LoginResponse>('/auth/verify-email', { method: 'POST', json: { email, code } }),
  resendCode: (email: string, humanToken?: string) => api<unknown>('/auth/resend-code', { method: 'POST', json: { email }, headers: withToken(humanToken) }),
  logout: () => api<void>('/auth/logout', { method: 'POST', json: {} }),
  /** Llaves de acceso: entrar sin contrasena, o dar el segundo paso cuando el inicio de sesion es muy raro. */
  passkeyLoginOptions: () => api<PasskeyOptions>('/auth/passkeys/login/options', { method: 'POST', json: {} }),
  passkeyLogin: (credential: unknown) => api<LoginResponse>('/auth/passkeys/login/verify', { method: 'POST', json: { credential } }),
  passkeyStepUpOptions: (challengeToken: string) => api<PasskeyOptions>('/auth/passkeys/step-up/options', { method: 'POST', json: { challengeToken } }),
  passkeyStepUp: (challengeToken: string, credential: unknown) => api<LoginResponse>('/auth/passkeys/step-up/verify', { method: 'POST', json: { challengeToken, credential } }),
  /** Verificacion en dos pasos (app de autenticacion). Activar: setup -> confirm con el primer codigo. */
  twoFactorSetup: () => api<TwoFactorSetup>('/auth/2fa/setup', { method: 'POST', json: {} }),
  twoFactorConfirm: (code: string) => api<{ backupCodes: string[]; accessToken: string }>('/auth/2fa/confirm', { method: 'POST', json: { code } }),
  twoFactorDisable: (input: { password?: string; code: string }) => api<unknown>('/auth/2fa/disable', { method: 'POST', json: input }),
  backupCodes: (input: { password?: string; code: string }) => api<{ backupCodes: string[] }>('/auth/2fa/backup-codes', { method: 'POST', json: input }),
};
