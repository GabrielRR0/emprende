/** Formas de las respuestas de /api/auth que usa el panel (espejo de auth/contracts/resources del API). */
export interface AuthUser {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  avatarUrl: string | null;
  roles: string[];
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  hasPassword: boolean;
}

export interface AuthSession {
  user: AuthUser;
  accessToken: string;
  enrollment?: { required: boolean; mustEnrollNow: boolean; blocked: boolean };
}

export interface TwoFactorRequired {
  twoFactorRequired: true;
  challengeToken: string;
  methods: Array<'passkey' | 'totp' | 'backup' | 'email'>;
  unusual?: boolean;
}

export type LoginResponse = AuthSession | TwoFactorRequired;
export const needsSecondFactor = (response: LoginResponse): response is TwoFactorRequired => 'twoFactorRequired' in response;
