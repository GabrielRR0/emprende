# _compartido/ui

Primitivas **obligatorias** de las plantillas: aquí vive la versión segura de todo lo que una plantilla no puede hacer
sola (enlaces, imágenes, HTML del cliente, `<head>`). `template:check` prohíbe en las plantillas lo que aquí se permite.

| Archivo | Qué hace |
|---|---|
| `Document.astro` | `<html lang>`, título, canonical, hreflang, colores del sitio (con hash CSP) y "saltar al contenido" |
| `Link.astro`, `Button.astro` | enlaces: rutas internas o `https:`/`mailto:`/`tel:`; lo demás queda como texto |
| `Image.astro` | imagen subida a la plataforma (id de `media`) o un marcador del mismo tamaño |
| `RichText.astro` (+ `RichInline`) | markdown básico del cliente convertido a nodos (`rich-text.ts`), nunca `set:html` |
| `Heading`, `Section`, `Icon` | título, envoltura de sección (aria-labelledby) e iconos SVG propios |
| `WhatsAppButton`, `LanguageSwitch`, `PoweredBy` | WhatsApp con mensaje armado, selector de idioma y el "hecho con" que decide el plan |
| `blocks/` | bloques de sección listos (Hero, Cards, TextImage, Cta, Quotes, Gallery, Contact, Menu, Location) |
| `content.ts` | lectura segura del contenido (`text`, `items`, `safeUrl`, `imageId`, `sectionReader`, `whatsappNumber`) |
| `i18n.ts` | `createT`: plantilla > comunes > español > la clave |
| `theme.ts` | variables `--brand-*` revalidadas y su hash CSP |
| `types.ts` | `RenderContext`, `TemplatePageProps`, `SectionProps` |

Cambiar algo aquí afecta a todas las plantillas: corre `pnpm test:templates` y `pnpm test:sites`.
