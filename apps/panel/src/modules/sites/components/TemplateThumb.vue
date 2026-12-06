<script setup lang="ts">
import { env } from '@/config/env';
import type { TemplateLook } from '../utils/template-look';
import SiteThumb from './SiteThumb.vue';
import TemplateFrame from './TemplateFrame.vue';

/** Miniatura de una plantilla: la real (iframe) o, si las vistas reales estan apagadas, un dibujo con sus colores. */
defineProps<{ templateId: string; title: string; look: TemplateLook; height?: number; brand?: string }>();
</script>

<template>
  <TemplateFrame v-if="env.templatePreview" :template-id="templateId" :title="title" :height="height ?? 190" :brand="brand" />
  <SiteThumb v-else :look="look" />
</template>
