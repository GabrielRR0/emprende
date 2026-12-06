import { reactive } from 'vue';
import { refreshSession, setAccessToken, setApiHooks } from '@/lib/api';
import type { AuthSession, AuthUser } from '@/lib/api-types';

/** La sesion de la pestana: quien es y si ya se sabe (el token vive solo en memoria, en lib/api). */
export const session = reactive<{ status: 'loading' | 'guest' | 'authed'; user: AuthUser | null }>({ status: 'loading', user: null });

export function applySession(next: AuthSession | null) {
  session.user = next?.user ?? null;
  session.status = next ? 'authed' : 'guest';
  if (next) setAccessToken(next.accessToken);
}

setApiHooks({ onSession: applySession });

let booting: Promise<void> | null = null;
/** Intenta recuperar la sesion con la cookie (una sola vez); el router espera a esto antes de decidir a donde ir. */
export function bootSession(): Promise<void> {
  booting ??= refreshSession().then((result) => {
    if (!result && session.status === 'loading') applySession(null);
  });
  return booting;
}

export const isAuthed = () => session.status === 'authed';
/** El rol ADMIN solo adelanta pantallas en el panel; cada ruta de admin del API vuelve a exigirlo (con 2FA). */
export const isAdmin = () => session.status === 'authed' && !!session.user?.roles.includes('ADMIN');
