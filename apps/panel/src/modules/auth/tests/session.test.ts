import { describe, expect, it } from 'vitest';
import { guardTarget } from '@/app/guard';
import { needsSecondFactor } from '@/lib/api-types';

describe('guardia del router', () => {
  const auth = { meta: { auth: true }, fullPath: '/sitios/nuevo?x=1' };
  const guest = { meta: { guest: true }, fullPath: '/login' };

  it('sin sesion, una pagina privada manda a /login recordando a donde iba', () => {
    expect(guardTarget(auth, false)).toBe(`/login?next=${encodeURIComponent('/sitios/nuevo?x=1')}`);
    expect(guardTarget(auth, true)).toBeNull();
  });

  it('con sesion, las pantallas de ingreso mandan al inicio; sin sesion se ven', () => {
    expect(guardTarget(guest, true)).toBe('/');
    expect(guardTarget(guest, false)).toBeNull();
  });
});

describe('guardia de las pantallas de administracion', () => {
  const admin = { meta: { auth: true, admin: true }, fullPath: '/admin/planes' };

  it('solo el rol ADMIN entra; cualquier otra cuenta vuelve al inicio y sin sesion va a /login', () => {
    expect(guardTarget(admin, true, false)).toBe('/');
    expect(guardTarget(admin, true, true)).toBeNull();
    expect(guardTarget(admin, false, false)).toBe(`/login?next=${encodeURIComponent('/admin/planes')}`);
  });
});

describe('respuesta de login', () => {
  it('distingue una sesion de un segundo paso pendiente', () => {
    expect(needsSecondFactor({ twoFactorRequired: true, challengeToken: 'x', methods: ['totp'] })).toBe(true);
    expect(needsSecondFactor({ accessToken: 'a', user: {} as never })).toBe(false);
  });
});
