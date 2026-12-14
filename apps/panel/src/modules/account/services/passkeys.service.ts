import { api } from '@/lib/api';
import type { PasskeyOptions } from '@/modules/auth';

/** Una llave de acceso de la cuenta (espejo de PasskeyResource del API; el material criptografico nunca sale). */
export interface Passkey {
  id: string;
  label: string;
  backedUp: boolean;
  transports: string[];
  createdAt: string;
  lastUsedAt: string | null;
}

/** Mis llaves de acceso: /api/auth/passkeys. */
export const passkeysService = {
  list: () => api<{ items: Passkey[] }>('/auth/passkeys'),
  /** Paso 1: el API pide la contrasena (si la cuenta tiene) y devuelve las opciones para crear la llave en el dispositivo. */
  registerOptions: (password?: string) => api<PasskeyOptions>('/auth/passkeys/register/options', { method: 'POST', json: password ? { password } : {} }),
  /** Paso 2: guarda la llave que creo el dispositivo. */
  registerVerify: (credential: unknown, label?: string) => api<{ id: string; label: string; backedUp: boolean }>('/auth/passkeys/register/verify', { method: 'POST', json: { credential, ...(label ? { label } : {}) } }),
  remove: (id: string) => api<void>(`/auth/passkeys/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
