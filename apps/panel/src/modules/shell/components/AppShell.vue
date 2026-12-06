<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { brand } from '@/config/brand';
import { applySession, authService, session } from '@/modules/auth';
import { setAccessToken } from '@/lib/api';
import LanguageSwitch from './LanguageSwitch.vue';

const { t } = useI18n();
const router = useRouter();

async function logout() {
  // La sesion se cierra en el navegador aunque el API no responda: no hay que dejar a nadie "atrapado" dentro.
  try {
    await authService.logout();
  } catch {
    /* sin conexion: igual se limpia lo local */
  }
  setAccessToken(null);
  applySession(null);
  await router.replace('/login');
}
</script>

<template>
  <div class="min-h-screen grid grid-rows-[auto_1fr]">
    <header class="bg-white border-b border-gray-200">
      <div class="max-w-5xl mx-auto flex flex-wrap items-center gap-4 p-3">
        <RouterLink to="/" class="text-xl font-extrabold no-underline text-gray-900">{{ brand.name }}</RouterLink>
        <nav class="flex gap-4 mr-auto" :aria-label="t('shell.sites')">
          <RouterLink to="/" class="font-semibold">{{ t('shell.sites') }}</RouterLink>
        </nav>
        <LanguageSwitch />
        <span class="hint">{{ session.user?.name }}</span>
        <button class="btn btn-quiet !py-1" type="button" @click="logout">{{ t('common.logout') }}</button>
      </div>
    </header>
    <main class="max-w-5xl w-full mx-auto p-4"><slot /></main>
  </div>
</template>
