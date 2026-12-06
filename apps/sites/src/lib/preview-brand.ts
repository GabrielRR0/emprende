/** Color de marca que el panel pide para la vista previa (?brand=#rrggbb). Solo un #rrggbb valido; cualquier otra cosa se ignora. */
export const previewBrand = (value: string | null): string | null => (value !== null && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : null);
