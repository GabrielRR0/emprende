import { describe, expect, it } from 'vitest';
import { contrast } from '@/support/appearance';
import { templateLook } from '../utils/template-look';

describe('aspecto de la vista previa por plantilla', () => {
  it('cada plantilla conocida tiene su propio aire y todas usan el color de marca del sitio', () => {
    const regalos = templateLook('productos-regalos', '#c4155f');
    const japones = templateLook('tatuajes-japones', '#c4155f');
    expect(regalos.bg).not.toBe(japones.bg);
    expect(japones.font).toContain('Georgia');
    expect(regalos.brand).toBe('#c4155f');
    expect(japones.brand).toBe('#c4155f');
  });

  it('una plantilla desconocida usa el aspecto claro por defecto', () => {
    expect(templateLook('otra-cosa', '#336699').bg).toBe('#ffffff');
  });

  it('un color de marca invalido no rompe la vista previa', () => {
    expect(templateLook('productos-regalos', 'rojo; background:url(x)').brand).toBe('#7c3aed');
  });

  it('el texto del boton y la etiqueta se leen sobre cualquier color de marca (claro u oscuro)', () => {
    for (const brand of ['#ffffff', '#f5f500', '#c4155f', '#0a0a0a', '#7c3aed']) {
      for (const id of ['productos-regalos', 'servicios-estudio']) {
        const look = templateLook(id, brand);
        expect(contrast(look.brandInk, look.brand)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(look.chipInk, look.chipBg)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
