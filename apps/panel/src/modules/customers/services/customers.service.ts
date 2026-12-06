import { api } from '@/lib/api';

/** Espejo de CustomerResource / LeadResource del API (modules/customers y modules/leads). */
export interface Customer {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  ordersCount: number;
  leadsCount: number;
  lastSeenAt: string;
}
export interface CustomerList {
  items: Customer[];
  nextCursor: string | null;
}
export interface Lead {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  message: string;
  read: boolean;
  createdAt: string;
}
export interface LeadList {
  items: Lead[];
  nextCursor: string | null;
  /** Mensajes sin leer del sitio. */
  unread: number;
}

const base = (siteId: string) => `/sites/${encodeURIComponent(siteId)}`;
const query = (params: Record<string, string | undefined>) => {
  const q = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) q.set(key, value);
  const text = q.toString();
  return text ? `?${text}` : '';
};

export const customersService = {
  customers: (siteId: string, q?: string, after?: string) => api<CustomerList>(`${base(siteId)}/customers${query({ q, after })}`),
  leads: (siteId: string, after?: string) => api<LeadList>(`${base(siteId)}/leads${query({ after })}`),
  setRead: (siteId: string, id: string, read: boolean) => api<Lead>(`${base(siteId)}/leads/${encodeURIComponent(id)}`, { method: 'PATCH', json: { read } }),
};
