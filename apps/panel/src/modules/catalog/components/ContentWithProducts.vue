<script setup lang="ts">
import { defineAsyncComponent } from 'vue';
import { useRoute } from 'vue-router';
import { sitesPages } from '@/modules/sites';
import FeaturedPicker from './FeaturedPicker.vue';

/** El editor de la pagina (modulo sites) con la lista de productos dentro de «Productos destacados». */
const EditContentPage = defineAsyncComponent(sitesPages.content);
const route = useRoute();
const siteId = String(route.params.siteId);
</script>

<template>
  <EditContentPage>
    <template #section-extra="{ section }">
      <FeaturedPicker v-if="section.key === 'destacados'" :site-id="siteId" />
    </template>
  </EditContentPage>
</template>
