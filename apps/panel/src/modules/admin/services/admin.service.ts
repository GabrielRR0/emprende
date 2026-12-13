import type { LocalizedText, PlanLimits, PlanPrices, TemplateCategory } from '@app/shared';
import { env } from '@/config/env';
import { api } from '@/lib/api';

/** Espejos de los recursos del API de administracion (ruta oculta /api/<ADMIN_API_PREFIX>/...; ver routes/admin.routes.ts). */
export interface AdminSite {
  id: string;
  slug: string;
  name: string;
  category: TemplateCategory;
  templateId: string;
  status: 'DRAFT' | 'PUBLISHED';
  suspended: boolean;
  suspendedReason: string | null;
  url: string;
  plan: { code: string; name: LocalizedText };
  ownerId: string;
  createdAt: string;
}
export interface AdminSiteList {
  items: AdminSite[];
  nextCursor: string | null;
}
export interface AdminUser {
  id: string;
  email: string;
  name: string;
  roles: string[];
  status: 'ACTIVE' | 'SUSPENDED';
  twoFactorEnabled: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}
export interface AdminUserList {
  items: AdminUser[];
  total: number;
  page: number;
  limit: number;
}
export interface AdminPlan {
  code: string;
  name: LocalizedText;
  limits: PlanLimits;
  prices: PlanPrices;
  currency: string;
  rank: number;
  isDefault: boolean;
  active: boolean;
}
export interface PlanChanges {
  name?: LocalizedText;
  limits?: PlanLimits;
  prices?: PlanPrices;
  active?: boolean;
  isDefault?: boolean;
  rank?: number;
}
export interface AdminTemplate {
  id: string;
  category: TemplateCategory;
  name: LocalizedText;
  minPlan: string | null;
  featured: boolean;
  active: boolean;
  available: boolean;
  sites: number;
}
export interface Setting {
  key: string;
  label: string;
  secret: boolean;
  configured: boolean;
  value: string | null;
  preview: string | null;
}
export interface AuditEntry {
  id: string;
  action: string;
  resource: string | null;
  resourceId: string | null;
  ip: string | null;
  metadata: unknown;
  createdAt: string;
  user: { id: string; email: string; name: string } | null;
}
export interface AuditList {
  items: AuditEntry[];
  total: number;
  page: number;
  limit: number;
}

export interface StatCount {
  key: string;
  label: string;
  count: number;
}
export interface StatSite {
  id: string;
  slug: string;
  name: string;
  templateId: string;
  status: 'DRAFT' | 'PUBLISHED';
  suspended: boolean;
  orders: number | null;
  createdAt: string;
}
/** Resumen del servicio (solo conteos y nombres de sitio). Ver apps/api/src/modules/admin-stats. */
export interface AdminStats {
  generatedAt: string;
  windowDays: number;
  users: { merchants: number; active: number; suspended: number; byMonth: Array<{ month: string; count: number }> };
  sites: { total: number; published: number; draft: number; suspended: number; withStore: number; byTemplate: StatCount[]; byPlan: StatCount[] };
  catalog: { items: number; active: number };
  orders: { all: number; inWindow: number; byStatus: StatCount[] };
  sales: Array<{ currency: string; orders: number; total: number }>;
  recentSites: StatSite[];
  topSites: StatSite[];
}

const root = () => `/${env.adminApiPrefix}`;
const query = (params: Record<string, string | number | boolean | undefined>) => {
  const q = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== '') q.set(key, String(value));
  const text = q.toString();
  return text ? `?${text}` : '';
};

export const adminService = {
  stats: () => api<AdminStats>(`${root()}/stats/overview`),
  sites: (params: { q?: string; status?: string; suspended?: boolean; after?: string }) => api<AdminSiteList>(`${root()}/sites${query(params)}`),
  setSuspension: (id: string, suspended: boolean, reason?: string) => api<AdminSite>(`${root()}/sites/${encodeURIComponent(id)}/suspension`, { method: 'PATCH', json: { suspended, reason } }),
  users: (params: { q?: string; status?: string; page?: number }) => api<AdminUserList>(`${root()}/users${query(params)}`),
  setUserStatus: (id: string, status: AdminUser['status'], reason?: string) => api<{ id: string; status: AdminUser['status'] }>(`${root()}/users/${encodeURIComponent(id)}/status`, { method: 'PATCH', json: { status, reason } }),
  plans: () => api<AdminPlan[]>(`${root()}/plans`),
  updatePlan: (code: string, changes: PlanChanges) => api<AdminPlan>(`${root()}/plans/${encodeURIComponent(code)}`, { method: 'PATCH', json: changes }),
  templates: () => api<AdminTemplate[]>(`${root()}/templates`),
  setTemplateFlags: (id: string, flags: { active?: boolean; featured?: boolean }) => api<AdminTemplate>(`${root()}/templates/${encodeURIComponent(id)}`, { method: 'PATCH', json: flags }),
  settings: () => api<Setting[]>(`${root()}/settings`),
  setSetting: (key: string, value: string) => api<Setting>(`${root()}/settings/${encodeURIComponent(key)}`, { method: 'PUT', json: { value } }),
  removeSetting: (key: string) => api<Setting>(`${root()}/settings/${encodeURIComponent(key)}`, { method: 'DELETE' }),
  testMail: () => api<{ ok: boolean; to: string; error: string | null }>(`${root()}/settings/mail/test`, { method: 'POST', json: {} }),
  audit: (params: { action?: string; resource?: string; page?: number }) => api<AuditList>(`${root()}/audit${query(params)}`),
};
