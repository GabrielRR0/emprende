import { describe, expect, it } from 'vitest';
import { previewBrand } from '../src/lib/preview-brand';

describe('color de marca de la vista previa', () => {
  it('acepta un #rrggbb y lo normaliza', () => expect(previewBrand('#C4155F')).toBe('#c4155f'));
  it.each([null, '', 'red', '#fff', '#c4155f;}body{display:none', 'url(x)', '#gggggg'])('ignora %s', (value) => expect(previewBrand(value)).toBeNull());
});
