export interface LeadResource {
  id: string;
  customerId: string | null;
  name: string;
  email: string | null;
  phone: string | null;
  message: string;
  locale: string;
  read: boolean;
  createdAt: Date;
}

export interface LeadListResource {
  items: LeadResource[];
  nextCursor: string | null;
  /** Mensajes sin leer del sitio. */
  unread: number;
}
