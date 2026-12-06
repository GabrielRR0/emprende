// Apariencia del panel: tema claro/oscuro y color de acento. Unico punto de entrada.
export { default as AppearanceMenu } from './AppearanceMenu.vue';
export { ACCENTS, DEFAULT_ACCENT, isHexColor, type Theme } from './palette';
export { appearance, initAppearance, setAccent, setTheme } from './state';
