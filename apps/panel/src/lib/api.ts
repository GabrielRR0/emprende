import { env } from '@/config/env';
import type { AuthSession } from './api-types';

/**
 * Cliente HTTP unico del API. Concentra cabeceras, el access token (solo en memoria), UN refresh a la vez y el
 * reintento. Ninguna pantalla repite esta logica. Regla de seguridad: el token jamas va a localStorage/sessionStorage.
 */
const BASE = `${env.apiUrl}/api`;

/** Error del API (o de red: status 0). `code` es el codigo estable que el panel traduce. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string | undefined,
    message: string,
    readonly messages: string[] = [],
    readonly extra: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

interface ApiHooks {
  /** El refresh funciono (sesion nueva) o fallo con 401 confirmado (null: sesion terminada). */
  onSession?: (session: AuthSession | null) => void;
}

let hooks: ApiHooks = {};
let accessToken: string | null = null;
let refreshing: Promise<AuthSession | null> | null = null;

export const setApiHooks = (next: ApiHooks) => {
  hooks = next;
};
export const setAccessToken = (token: string | null) => {
  accessToken = token;
};

type RequestOptions = Omit<RequestInit, 'body'> & { json?: unknown; form?: FormData };

async function raw<T>(path: string, { json, form, headers, ...init }: RequestOptions = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, {
      ...init,
      credentials: 'include',
      headers: {
        ...(json !== undefined ? { 'content-type': 'application/json' } : {}),
        'x-app-client': 'web',
        'x-app-key': env.appClientKey,
        ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
        ...headers,
      },
      body: form ?? (json !== undefined ? JSON.stringify(json) : undefined),
    });
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error;
    throw new ApiError(0, 'NETWORK', 'No se pudo conectar con el servidor');
  }
  const body = response.status === 204 ? null : ((await response.json().catch(() => null)) as Record<string, unknown> | null);
  if (!response.ok) {
    const raw = body?.message;
    const messages = Array.isArray(raw) ? raw.map(String) : raw ? [String(raw)] : [];
    throw new ApiError(response.status, typeof body?.code === 'string' ? body.code : undefined, messages[0] ?? `Error ${response.status}`, messages, body ?? {});
  }
  return body as T;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Renueva la sesion. Si varias peticiones lo piden a la vez sale UNA sola (el servidor rechaza las repetidas). Un 401 se
 * reintenta una vez (pudo ganar otra pestana con la misma cookie); un 429, un corte de red o un 5xx se reintentan con mas
 * calma y NO cierran la sesion.
 */
export function refreshSession(): Promise<AuthSession | null> {
  refreshing ??= (async () => {
    let rejected = false;
    for (let attempt = 0; attempt < 4; attempt += 1) {
      try {
        const session = await raw<AuthSession>('/auth/refresh', { method: 'POST', json: {} });
        accessToken = session.accessToken;
        hooks.onSession?.(session);
        return session;
      } catch (error) {
        const status = error instanceof ApiError ? error.status : 0;
        rejected = status === 401;
        const transient = status === 0 || status === 429 || status >= 500;
        if (rejected && attempt === 0) await wait(350);
        else if (transient) await wait(1500 * 2 ** attempt);
        else break;
      }
    }
    if (rejected) {
      accessToken = null;
      hooks.onSession?.(null);
    }
    return null;
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

/** Rutas de auth sin sesion: un 401 ahi nunca se arregla renovando. */
const PUBLIC_AUTH = /^\/auth\/(login|refresh|register|verify-email|resend-code|password|google|human-check|passkeys\/(login|step-up))/;

/** Peticion al API. Con sesion, un 401 renueva el token UNA vez y reintenta. */
export async function api<T = unknown>(path: string, options: RequestOptions = {}): Promise<T> {
  try {
    return await raw<T>(path, options);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401 && accessToken && !PUBLIC_AUTH.test(path)) {
      if (await refreshSession()) return raw<T>(path, options);
    }
    throw error;
  }
}
