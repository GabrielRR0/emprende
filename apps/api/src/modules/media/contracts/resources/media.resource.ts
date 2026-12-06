/** Una imagen del sitio como la ve su dueno en el panel. */
export interface MediaResource {
  id: string;
  bytes: number;
  width: number;
  height: number;
  createdAt: Date;
  urls: { thumb: string; medium: string; hd: string };
}

export interface MediaListResource {
  items: MediaResource[];
  /** Para pedir la pagina siguiente (`after`); null = no hay mas. */
  nextCursor: string | null;
  /** Espacio usado por las imagenes publicas del sitio, en bytes. */
  usedBytes: number;
  /** Tope del plan en MB; null = ilimitado. */
  limitMb: number | null;
}
