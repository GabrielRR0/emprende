<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { brand } from '@/config/brand';
import { setAccessToken } from '@/lib/api';
import { applySession, authService, isAdmin, session } from '@/modules/auth';
import { AppearanceMenu } from '@/support/appearance';
import NavIcon from '@/ui/NavIcon.vue';

const { t } = useI18n();
const router = useRouter();
const route = useRoute();

const initials = computed(() =>
  (session.user?.name ?? '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join('') || '?',
);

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
  <div class="shell">
    <nav class="sidebar glass w-full lg:w-auto" :aria-label="t('shell.menu')">
      <RouterLink to="/" class="brand mb-4"><span class="brand-mark" aria-hidden="true"></span>{{ brand.name }}</RouterLink>
      <RouterLink to="/" class="nav-link" :aria-current="route.name === 'sites' ? 'page' : undefined"><NavIcon name="sites" />{{ t('shell.sites') }}</RouterLink>
      <RouterLink to="/sitios/nuevo" class="nav-link" :aria-current="route.name === 'site-new' ? 'page' : undefined"><NavIcon name="plus" />{{ t('shell.newSite') }}</RouterLink>
      <RouterLink to="/seguridad" class="nav-link" :aria-current="route.name === 'security' ? 'page' : undefined"><NavIcon name="plus" />{{ t('shell.security') }}</RouterLink>
      <RouterLink v-if="isAdmin()" to="/admin" class="nav-link" :aria-current="String(route.name ?? '').startsWith('admin-') ? 'page' : undefined"><NavIcon name="sites" />{{ t('shell.admin') }}</RouterLink>
      <div class="mt-auto pt-6 grid gap-2">
        <div class="flex items-center gap-3 p-3 rounded-2xl" style="background: var(--fill)">
          <span class="avatar" aria-hidden="true">{{ initials }}</span>
          <span class="grid min-w-0"><strong class="text-sm truncate">{{ session.user?.name }}</strong><span class="hint truncate">{{ session.user?.email }}</span></span>
        </div>
        <button class="nav-link bg-transparent border-0 cursor-pointer text-left" type="button" @click="logout">{{ t('common.logout') }}</button>
      </div>
    </nav>
    <div class="shell-main">
      <div class="topbar"><AppearanceMenu /></div>
      <main><slot /></main>
    </div>
  </div>
</template>
