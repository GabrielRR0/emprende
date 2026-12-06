import type { StyleSpecification } from './engine/maplibre';

/**
 * Estilo del mapa: se descarga el estilo base (OpenFreeMap u otro) y se repinta con variables CSS
 * del anfitrión (--map-bg, --map-road, --map-park, --map-water, --map-line, --map-muted, --map-text),
 * así el mapa sigue el tema (y el modo noche) sin tocar el kit.
 */
export interface MapColors {
  bg: string;
  road: string;
  park: string;
  water: string;
  line: string;
  muted: string;
  text: string;
}

export function readMapColors(el: Element = document.documentElement): MapColors {
  const css = getComputedStyle(el);
  const get = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  return {
    bg: get('--map-bg', '#EEF1F6'),
    road: get('--map-road', '#FFFFFF'),
    park: get('--map-park', '#D3EBDA'),
    water: get('--map-water', '#CFE3F6'),
    line: get('--map-line', '#E6E9F0'),
    muted: get('--map-muted', '#566073'),
    text: get('--map-text', '#0F1420'),
  };
}

const cache = new Map<string, Promise<StyleSpecification | null>>();

/** Descarga el estilo una sola vez; si falla devuelve null (el mapa se ve sin calles pero funciona). */
export function loadBaseStyle(url: string): Promise<StyleSpecification | null> {
  let hit = cache.get(url);
  if (!hit) {
    hit = fetch(url)
      .then((r) => (r.ok ? (r.json() as Promise<StyleSpecification>) : null))
      .catch(() => null);
    cache.set(url, hit);
    void hit.then((style) => {
      if (!style) cache.delete(url); // si falló, el siguiente intento vuelve a probar
    });
  }
  return hit;
}

export function blankStyle(colors: MapColors): StyleSpecification {
  return {
    version: 8,
    sources: {},
    layers: [{ id: 'background', type: 'background', paint: { 'background-color': colors.bg } }],
  };
}

type Layer = StyleSpecification['layers'][number];

function recolor(layer: Layer, c: MapColors): Layer {
  const id = layer.id;
  const next = { ...layer, paint: { ...(layer.paint ?? {}) } } as Layer & { paint: Record<string, unknown> };
  const paint = next.paint;

  if (layer.type === 'background') paint['background-color'] = c.bg;
  else if (id === 'water') paint['fill-color'] = c.water;
  else if (id === 'waterway') paint['line-color'] = c.water;
  else if (id === 'park' || id === 'landcover_wood') {
    paint['fill-color'] = c.park;
    paint['fill-opacity'] = 1;
  } else if (id === 'landuse_residential') paint['fill-color'] = c.bg;
  else if (id.startsWith('landcover_ice')) next.layout = { ...(next.layout ?? {}), visibility: 'none' };
  else if (id === 'building') {
    paint['fill-color'] = c.line;
    paint['fill-opacity'] = 0.55;
  } else if (layer.type === 'line' && /casing/.test(id)) paint['line-opacity'] = 0;
  else if (layer.type === 'line' && /^(highway|road|tunnel)/.test(id)) {
    paint['line-color'] = c.road;
    paint['line-opacity'] = 1;
  } else if (layer.type === 'line' && /railway/.test(id)) {
    paint['line-color'] = c.line;
    paint['line-opacity'] = 0.7;
  } else if (layer.type === 'line' && /boundary/.test(id)) {
    paint['line-color'] = c.muted;
    paint['line-opacity'] = 0.5;
  } else if (layer.type === 'fill' && /aeroway/.test(id)) paint['fill-color'] = c.line;
  else if (layer.type === 'symbol') {
    paint['text-color'] = id.startsWith('label_') ? c.text : c.muted;
    paint['text-halo-color'] = c.bg;
    paint['text-halo-width'] = 1.6;
    paint['text-halo-blur'] = 0.4;
  }
  return next;
}

/** Quita todo el texto del mapa (nombres de calles, ciudades…). Puro: no modifica el original. */
export function withoutLabels(style: StyleSpecification): StyleSpecification {
  return { ...style, layers: style.layers.filter((l) => l.type !== 'symbol') };
}

export function themedStyle(base: StyleSpecification, colors = readMapColors()): StyleSpecification {
  return { ...base, layers: base.layers.map((layer) => recolor(layer, colors)) };
}
