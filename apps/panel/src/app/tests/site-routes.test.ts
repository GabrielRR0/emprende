import type { RouteLocationNormalized, RouteRecordRaw } from 'vue-router';
import { describe, expect, it, vi } from 'vitest';
import { routes } from '../router';

// El router real necesita el navegador (history); aqui solo se revisa la tabla de rutas.
vi.mock('vue-router', async (original) => ({ ...(await original<typeof import('vue-router')>()), createWebHistory: vi.fn(), createRouter: () => ({ beforeEach: vi.fn() }) }));

const workspace = routes.find((route) => route.path === '/sitios/:siteId') as RouteRecordRaw & { children: RouteRecordRaw[] };

describe('rutas de un sitio (un solo lugar con pestanas)', () => {
  it('textos, plantilla y sedes son pestanas del mismo sitio y exigen sesion', () => {
    expect(workspace.meta?.auth).toBe(true);
    expect(workspace.children.map((child) => [child.path, child.name])).toEqual(
      expect.arrayContaining([['contenido', 'content'], ['plantilla', 'template'], ['ubicaciones', 'locations'], ['ajustes', 'settings']]),
    );
  });

  it('productos es una pestana con lista, alta y edicion dentro del mismo sitio', () => {
    const products = workspace.children.find((child) => child.path === 'productos') as RouteRecordRaw & { children: RouteRecordRaw[] };
    expect(products.children.map((child) => [child.path, child.name])).toEqual([['', 'products'], ['nuevo', 'product-new'], [':itemId', 'product-edit']]);
  });

  it('pedidos, clientes, cobros y plan son pestanas del mismo sitio', () => {
    const orders = workspace.children.find((child) => child.path === 'pedidos') as RouteRecordRaw & { children: RouteRecordRaw[] };
    expect(orders.children.map((child) => [child.path, child.name])).toEqual([['', 'orders'], [':orderId', 'order']]);
    expect(workspace.children.map((child) => [child.path, child.name])).toEqual(expect.arrayContaining([['clientes', 'clients'], ['cobros', 'payments'], ['plan', 'plan']]));
  });

  it('la administracion es una ruta aparte que exige sesion y rol ADMIN, con una pantalla por area', () => {
    const admin = routes.find((route) => route.path === '/admin') as RouteRecordRaw & { children: RouteRecordRaw[] };
    expect(admin.meta).toMatchObject({ auth: true, admin: true });
    expect(admin.children.map((child) => child.name).filter(Boolean)).toEqual(['admin-stats', 'admin-sites', 'admin-users', 'admin-plans', 'admin-templates', 'admin-settings', 'admin-audit']);
  });

  it('/sitios/:id lleva a la pestana de textos conservando el id', () => {
    const home = workspace.children.find((child) => child.path === '');
    const redirect = home?.redirect as (to: RouteLocationNormalized) => { name: string; params: Record<string, string> };
    expect(redirect({ params: { siteId: 'abc' } } as unknown as RouteLocationNormalized)).toEqual({ name: 'content', params: { siteId: 'abc' } });
  });

  it('no quedan las rutas sueltas de antes (cada pantalla vive dentro del sitio)', () => {
    expect(routes.some((route) => route.path === '/sitios/:siteId/plantilla' || route.path === '/sitios/:siteId/ubicaciones')).toBe(false);
  });
});
