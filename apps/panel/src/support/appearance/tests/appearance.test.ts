import { describe, expect, it } from 'vitest';
import { ACCENTS, BASE_BG, buildPalette, contrast, DEFAULT_ACCENT, isHexColor, onAccent } from '../palette';
import { readAppearance, saveAppearance } from '../state';

const store = (data: Record<string, string>) => ({ getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => void (data[k] = v) });

describe('paleta', () => {
  it('el texto sobre el acento se lee (>= 4.5) con cualquier color, no solo con los de la lista', () => {
    const custom = ['#808080', '#FFFF00', '#000000', '#FFFFFF', '#FF0000', '#00FFFF', '#7F7F7F'];
    for (const color of [...ACCENTS.map((a) => a.value), ...custom]) expect(contrast(onAccent(color), color), color).toBeGreaterThanOrEqual(4.5);
  });

  it('el acento usado como texto se lee sobre el fondo de cada tema', () => {
    for (const theme of ['light', 'dark'] as const) {
      for (const { value } of ACCENTS) expect(contrast(buildPalette(theme, value)['--acc-text']!, BASE_BG[theme]), `${theme} ${value}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('tinta y texto secundario se leen sobre el fondo de cada tema', () => {
    for (const theme of ['light', 'dark'] as const) {
      const palette = buildPalette(theme, DEFAULT_ACCENT);
      expect(contrast(palette['--ink']!, BASE_BG[theme])).toBeGreaterThanOrEqual(7);
      expect(contrast(palette['--mut']!, BASE_BG[theme])).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('un acento que no sea #RRGGBB no entra al estilo: se usa el de fabrica', () => {
    for (const bad of ['red', '#fff', 'url(javascript:1)', '#7C3AED;background:url(x)', '']) {
      expect(buildPalette('light', bad)['--acc']).toBe(DEFAULT_ACCENT);
      expect(isHexColor(bad)).toBe(false);
    }
  });
});

describe('apariencia guardada', () => {
  it('lo guardado se respeta; sin nada, manda el tema del sistema y el violeta', () => {
    expect(readAppearance(store({ 'panel.theme': 'dark', 'panel.accent': '#22c55e' }), false)).toEqual({ theme: 'dark', accent: '#22C55E' });
    expect(readAppearance(store({}), true)).toEqual({ theme: 'dark', accent: DEFAULT_ACCENT });
    expect(readAppearance(null, false)).toEqual({ theme: 'light', accent: DEFAULT_ACCENT });
  });

  it('un valor guardado invalido (o editado a mano) se descarta', () => {
    expect(readAppearance(store({ 'panel.theme': 'neon', 'panel.accent': 'red;x:y' }), false)).toEqual({ theme: 'light', accent: DEFAULT_ACCENT });
  });

  it('si el navegador bloquea el almacenamiento no se rompe nada', () => {
    const blocked = { getItem: () => { throw new Error('bloqueado'); }, setItem: () => { throw new Error('bloqueado'); } };
    expect(readAppearance(blocked, false).accent).toBe(DEFAULT_ACCENT);
    expect(() => saveAppearance(blocked, { theme: 'dark', accent: DEFAULT_ACCENT })).not.toThrow();
  });

  it('guardar y leer devuelve lo mismo', () => {
    const data: Record<string, string> = {};
    saveAppearance(store(data), { theme: 'dark', accent: '#6366F1' });
    expect(readAppearance(store(data), false)).toEqual({ theme: 'dark', accent: '#6366F1' });
  });
});
