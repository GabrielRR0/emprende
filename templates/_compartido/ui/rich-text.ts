import { isAllowedUrl } from '@app/shared';

/**
 * Texto enriquecido del cliente: un subconjunto de markdown que se convierte en nodos (nunca en HTML crudo).
 *   parrafos separados por linea en blanco, "- " listas, **negrita**, *cursiva*, [texto](https://...)
 * Lo demas queda como texto (y Astro lo escapa). Un enlace no permitido (javascript:, data:...) queda como texto.
 */
export type Inline =
  | { type: 'text'; value: string; bold?: boolean; italic?: boolean }
  | { type: 'link'; href: string; value: string };

export type Block = { type: 'p'; inlines: Inline[] } | { type: 'ul'; items: Inline[][] };

const INLINE = /\*\*([^*]+)\*\*|\*([^*]+)\*|\[([^\]]+)\]\(([^)\s]+)\)/g;

export function parseInline(source: string): Inline[] {
  const out: Inline[] = [];
  let last = 0;
  for (const match of source.matchAll(INLINE)) {
    if (match.index > last) out.push({ type: 'text', value: source.slice(last, match.index) });
    if (match[1] !== undefined) out.push({ type: 'text', value: match[1], bold: true });
    else if (match[2] !== undefined) out.push({ type: 'text', value: match[2], italic: true });
    else if (isAllowedUrl(match[4])) out.push({ type: 'link', href: match[4], value: match[3] });
    else out.push({ type: 'text', value: match[3] });
    last = match.index + match[0].length;
  }
  if (last < source.length) out.push({ type: 'text', value: source.slice(last) });
  return out;
}

/** Bloques del texto (maximo 200: un texto largo no genera paginas infinitas). */
export function parseRichText(source: string): Block[] {
  const blocks: Block[] = [];
  for (const chunk of source.replace(/\r\n?/g, '\n').split(/\n\s*\n/)) {
    const lines = chunk.split('\n').map((line) => line.trim()).filter((line) => line !== '');
    if (lines.length === 0) continue;
    if (lines.every((line) => line.startsWith('- '))) blocks.push({ type: 'ul', items: lines.map((line) => parseInline(line.slice(2))) });
    else blocks.push({ type: 'p', inlines: parseInline(lines.join(' ')) });
    if (blocks.length >= 200) break;
  }
  return blocks;
}
