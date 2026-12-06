/** Foto de la plataforma: `<base>/media/<id>/<variante>.webp`. null si no hay id o servidor de imagenes. */
export function mediaUrl(base: string | null | undefined, id: string | null | undefined, variant: 'thumb' | 'medium' | 'hd' = 'medium'): string | null {
  if (!base || !id || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  return `${base.replace(/\/$/, '')}/media/${id.toLowerCase()}/${variant}.webp`;
}
