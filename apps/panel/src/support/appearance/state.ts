import { reactive } from 'vue';
import { buildPalette, DEFAULT_ACCENT, isHexColor, type Theme } from './palette';

const THEME_KEY = 'panel.theme';
const ACCENT_KEY = 'panel.accent';

export interface Appearance {
  theme: Theme;
  accent: string;
}

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** Lo guardado solo vale si es valido: un valor raro (o editado a mano) no llega a un estilo. Sin guardado: el tema del sistema. */
export function readAppearance(storage: StorageLike | null, prefersDark: boolean): Appearance {
  let theme: string | null = null;
  let accent: string | null = null;
  try {
    theme = storage?.getItem(THEME_KEY) ?? null;
    accent = storage?.getItem(ACCENT_KEY) ?? null;
  } catch {
    /* almacenamiento bloqueado: se usan los valores por defecto */
  }
  return {
    theme: theme === 'light' || theme === 'dark' ? theme : prefersDark ? 'dark' : 'light',
    accent: isHexColor(accent) ? accent.toUpperCase() : DEFAULT_ACCENT,
  };
}

export function saveAppearance(storage: StorageLike | null, value: Appearance) {
  try {
    storage?.setItem(THEME_KEY, value.theme);
    storage?.setItem(ACCENT_KEY, value.accent);
  } catch {
    /* sin almacenamiento: el cambio vale solo para esta sesion */
  }
}

const safeStorage = (): StorageLike | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};

export const appearance = reactive<Appearance>({ theme: 'light', accent: DEFAULT_ACCENT });

function apply() {
  const root = document.documentElement;
  for (const [name, value] of Object.entries(buildPalette(appearance.theme, appearance.accent))) root.style.setProperty(name, value);
  root.dataset.theme = appearance.theme;
  root.style.colorScheme = appearance.theme;
}

/** Se llama una vez, antes de montar la app (asi no hay destello del tema equivocado). */
export function initAppearance() {
  Object.assign(appearance, readAppearance(safeStorage(), typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches));
  apply();
}

export function setTheme(theme: Theme) {
  appearance.theme = theme;
  apply();
  saveAppearance(safeStorage(), appearance);
}

/** Un color que no sea #RRGGBB se ignora. */
export function setAccent(accent: string) {
  if (!isHexColor(accent)) return;
  appearance.accent = accent.toUpperCase();
  apply();
  saveAppearance(safeStorage(), appearance);
}
