// Primitivas obligatorias de las plantillas: enlaces, imagenes, textos y documento pasan siempre por aqui.
export { default as Button } from './Button.astro';
export { default as Document } from './Document.astro';
export { default as Heading } from './Heading.astro';
export { default as Icon } from './Icon.astro';
export { default as Image } from './Image.astro';
export { default as LanguageSwitch } from './LanguageSwitch.astro';
export { default as Link } from './Link.astro';
export { default as PoweredBy } from './PoweredBy.astro';
export { default as RichText } from './RichText.astro';
export { default as Section } from './Section.astro';
export { default as WhatsAppButton } from './WhatsAppButton.astro';
export * from './blocks';
export { featuredCards } from './featured';
export { imageId, items, num, safeUrl, sectionReader, text, whatsappNumber } from './content';
export type { RenderContext, SectionContent, SectionProps, TemplatePageProps, Translate } from './types';
