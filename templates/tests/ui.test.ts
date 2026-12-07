import { describe, expect, it } from 'vitest';
import { imageId, isInternalPath, items, mediaSources, safeUrl, sectionReader, text, whatsappNumber } from '../_compartido/ui/content';
import { createT, dictionaryKeys } from '../_compartido/ui/i18n';
import { parseInline, parseRichText } from '../_compartido/ui/rich-text';
import { brandInk, contrastRatio, readableOn, styleHash, themeCss } from '../_compartido/ui/theme';
import { commonDictionaries } from '../_compartido/textos';

describe('_compartido/ui/content: lectura segura del contenido del cliente', () => {
  it('text: idioma pedido, cae al espanol, y cualquier otra forma da ""', () => {
    expect(text({ es: 'Hola', en: 'Hi' }, 'en')).toBe('Hi');
    expect(text({ es: 'Hola', en: '  ' }, 'en')).toBe('Hola');
    expect(text({ es: 'Hola' }, 'en')).toBe('Hola');
    expect([text('Hola', 'es'), text(null, 'es'), text({ es: 5 }, 'es'), text(['x'], 'es')]).toEqual(['', '', '', '']);
  });

  it('items solo deja objetos; sectionReader da {} para una seccion sin guardar', () => {
    expect(items([{ a: 1 }, 'x', null, [1], { b: 2 }])).toEqual([{ a: 1 }, { b: 2 }]);
    expect(items('x')).toEqual([]);
    const read = sectionReader({ key: 'home', sections: [{ key: 'hero', content: { title: 1 } }, { key: 'raro', content: 'x' as never }] });
    expect([read('hero'), read('raro'), read('nada'), read('__proto__')]).toEqual([{ title: 1 }, {}, {}, {}]);
  });

  it('enlaces: https, mailto y tel si; javascript:, data: y // no', () => {
    expect(['https://a.cl', 'mailto:a@b.cl', 'tel:+56 9 1234 5678'].map(safeUrl)).toEqual(['https://a.cl', 'mailto:a@b.cl', 'tel:+56 9 1234 5678']);
    expect(['javascript:alert(1)', 'JAVASCRIPT:alert(1)', 'data:text/html,x', '//evil.com', 'http://a.cl', 5].map(safeUrl)).toEqual([null, null, null, null, null, null]);
    expect(['/contacto', '/en/about'].map(isInternalPath)).toEqual([true, true]);
    expect(['//evil.com', '/\\evil.com', 'contacto', '/a b'].map(isInternalPath)).toEqual([false, false, false, false]);
  });

  it('imagenes solo por id de la plataforma; WhatsApp solo https://wa.me/<numero>', () => {
    expect(imageId('3F2504E0-4F89-11D3-9A0C-0305E82C3301')).toBe('3f2504e0-4f89-11d3-9a0c-0305e82c3301');
    expect([imageId('https://evil.com/x.png'), imageId('../x')]).toEqual([null, null]);
    const id = '3f2504e0-4f89-11d3-9a0c-0305e82c3301';
    expect(mediaSources('https://img.x.com/', id)?.src).toBe(`https://img.x.com/media/${id}/medium.webp`);
    expect(mediaSources('https://img.x.com', id)?.srcset).toBe(`https://img.x.com/media/${id}/thumb.webp 300w, https://img.x.com/media/${id}/medium.webp 800w, https://img.x.com/media/${id}/hd.webp 1920w`);
    expect([mediaSources(null, id), mediaSources('https://img.x.com', 'https://evil.com/a.png')]).toEqual([null, null]);
    expect(whatsappNumber('https://wa.me/56912345678')).toBe('56912345678');
    expect([whatsappNumber('https://wa.me/56912345678?text=x'), whatsappNumber('https://evil.com/56912345678'), whatsappNumber('tel:+569')]).toEqual([null, null, null]);
  });
});

describe('_compartido/ui/rich-text: subconjunto de markdown a nodos (nunca HTML)', () => {
  it('parrafos, listas, negrita, cursiva y enlaces permitidos', () => {
    expect(parseRichText('Hola **mundo**\n\n- uno\n- *dos*')).toEqual([
      { type: 'p', inlines: [{ type: 'text', value: 'Hola ' }, { type: 'text', value: 'mundo', bold: true }] },
      { type: 'ul', items: [[{ type: 'text', value: 'uno' }], [{ type: 'text', value: 'dos', italic: true }]] },
    ]);
    expect(parseInline('ver [web](https://a.cl)')).toEqual([{ type: 'text', value: 'ver ' }, { type: 'link', href: 'https://a.cl', value: 'web' }]);
  });

  it('un enlace javascript: o data: queda como texto; el HTML queda como texto (Astro lo escapa)', () => {
    expect(parseInline('[x](javascript:alert(1))')[0]).toEqual({ type: 'text', value: 'x' });
    expect(parseInline('[x](data:text/html,1)')).toEqual([{ type: 'text', value: 'x' }]);
    expect(parseRichText('<script>alert(1)</script>')).toEqual([{ type: 'p', inlines: [{ type: 'text', value: '<script>alert(1)</script>' }] }]);
  });

  it('un texto enorme no genera mas de 200 bloques', () => {
    expect(parseRichText('a\n\n'.repeat(1000))).toHaveLength(200);
  });
});

describe('_compartido/ui/theme: colores del sitio', () => {
  it('valores validos pasan; lo demas cae a los de la plataforma (nada crudo en el CSS)', () => {
    expect(themeCss({ primary: '#112233', accent: '#FFFFFF', font: 'serif' })).toContain('--brand-primary:#112233;');
    expect(themeCss({ primary: '#112233', accent: '#FFFFFF', font: 'serif' })).toContain('--brand-accent:#ffffff;');
    const raro = themeCss({ primary: 'red;}body{display:none', accent: 'url(x)', font: 'comic' as never });
    expect(raro).not.toMatch(/display|url|comic/);
    expect(raro).toContain('--brand-primary:#1f6feb');
    expect(themeCss(null)).toContain('--brand-font:system-ui');
  });

  it('animacion entre paginas: la elegida va en el CSS, "none" no pone nada y un valor raro cae a la de la plataforma', () => {
    const base = { primary: '#112233', accent: '#ffffff', font: 'serif' as const };
    expect(themeCss({ ...base, transition: 'slide' })).toContain('translateX');
    expect(themeCss({ ...base, transition: 'blur' })).toContain('blur(14px)');
    expect(themeCss({ ...base, transition: 'none' })).not.toContain('view-transition');
    // Sin el campo (sitio guardado antes) y con un valor inventado: la animacion por defecto, nunca texto del cliente.
    for (const css of [themeCss(base), themeCss({ ...base, transition: 'x;}body{display:none' as never })]) {
      expect(css).toContain('@view-transition{navigation:auto}');
      expect(css).not.toContain('display:none');
    }
    // Quien pide menos movimiento no ve ninguna.
    expect(themeCss({ ...base, transition: 'zoom' })).toContain('prefers-reduced-motion:reduce');
  });

  it('el color de marca como TEXTO se lee con cualquier color (claro u oscuro), con margen para fondos teñidos', () => {
    for (const hex of ['#c8261c', '#d6247f', '#2563eb', '#15803d', '#7c3aed', '#a3e635', '#38bdf8', '#facc15', '#f97316', '#ffffff', '#000000', '#808080']) {
      expect(contrastRatio(brandInk(hex, '#ffffff', 6.5), '#ffffff'), `${hex} sobre claro`).toBeGreaterThanOrEqual(6.5);
      expect(contrastRatio(brandInk(hex, '#000000', 12.5), '#000000'), `${hex} sobre oscuro`).toBeGreaterThanOrEqual(12.5);
    }
    const css = themeCss({ primary: '#facc15', accent: '#f59e0b', font: 'system' });
    expect(css).toMatch(/--brand-ink:#[0-9a-f]{6};--brand-ink-dark:#[0-9a-f]{6};/);
  });

  it('un color de marca que ya se lee no se altera (solo se corrige el que no)', () => {
    expect(brandInk('#112233', '#ffffff', 6.5)).toBe('#112233');
    expect(brandInk('#ffffff', '#000000', 12.5)).toBe('#ffffff');
    expect(brandInk('#facc15', '#ffffff', 6.5)).not.toBe('#facc15');
  });

  it('texto legible sobre cada color y hash CSP del contenido exacto', () => {
    expect([readableOn('#ffffff'), readableOn('#000000'), readableOn('#f59e0b'), readableOn('#1f6feb')]).toEqual(['#000000', '#ffffff', '#000000', '#ffffff']);
    expect(styleHash(':root{}')).toMatch(/^sha256-[A-Za-z0-9+/]+=*$/);
  });
});

describe('_compartido/ui/i18n', () => {
  it('plantilla > comun; si falta en ingles usa el espanol; si no existe devuelve la clave', () => {
    const t = createT('en', { es: { a: 'A es', b: 'B es' }, en: { a: 'A en' } }, commonDictionaries);
    expect([t('a'), t('b'), t('nav.home'), t('no.existe')]).toEqual(['A en', 'B es', 'Home', 'no.existe']);
    expect(createT('es', {}, commonDictionaries)('ui.poweredBy', { brand: 'x' })).toBe('Hecho con x');
  });

  it('el diccionario comun tiene las mismas claves en es y en', () => {
    expect(dictionaryKeys(commonDictionaries.en!).sort()).toEqual(dictionaryKeys(commonDictionaries.es!).sort());
  });
});
