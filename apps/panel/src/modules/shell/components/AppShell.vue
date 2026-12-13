<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { brand } from '@/config/brand';
import { setAccessToken } from '@/lib/api';
import { applySession, authService, isAdmin, session } from '@/modules/auth';
import { AppearanceMenu, appearance, setTheme } from '@/support/appearance';
import { currentSite } from '@/support/current-site';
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

const siteTabs = [
  { to: 'summary', label: 'workspace.home', icon: 'home' },
  { to: 'products', label: 'workspace.products', icon: 'box' },
  { to: 'orders', label: 'workspace.orders', icon: 'orders' },
  { to: 'clients', label: 'workspace.clients', icon: 'users' },
  { to: 'payments', label: 'workspace.payments', icon: 'card' },
  { to: 'plan', label: 'workspace.plan', icon: 'plan' },
] as const;
const settingsRoutes = ['content', 'template', 'locations', 'settings'];
/** Editando textos y fotos hace falta todo el ancho: el menu se esconde y se abre con un boton chico (sobre la pagina, sin empujarla). */
const focusMode = computed(() => route.name === 'content');
const menuOpen = ref(false);
watch(() => route.fullPath, () => (menuOpen.value = false));
watch(focusMode, (on) => !on && (menuOpen.value = false));
const onKey = (event: KeyboardEvent) => event.key === 'Escape' && (menuOpen.value = false);
onMounted(() => window.addEventListener('keydown', onKey));
onBeforeUnmount(() => window.removeEventListener('keydown', onKey));
const dark = computed(() => appearance.theme === 'dark');
const siteInitials = computed(() => (currentSite.value?.name ?? '').trim().slice(0, 2).toUpperCase());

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
  <div class="shell" :class="{ focus: focusMode, 'menu-open': focusMode && menuOpen }">
    <button v-if="focusMode && menuOpen" type="button" class="menu-backdrop" tabindex="-1" :aria-label="t('shell.closeMenu')" @click="menuOpen = false"></button>
    <nav class="sidebar glass w-full lg:w-auto" :aria-label="t('shell.menu')">
      <RouterLink to="/" class="brand mb-4"><span class="brand-mark" aria-hidden="true"></span>{{ brand.name }}</RouterLink>
      <div v-if="currentSite" class="side-onsite">
      <RouterLink to="/" class="hint px-2">← {{ t('shell.sites') }}</RouterLink>
      <div class="side-site">
        <span class="side-av" aria-hidden="true">{{ siteInitials }}</span>
        <span class="grid min-w-0"><strong class="truncate">{{ currentSite.name }}</strong><span class="hint truncate">{{ currentSite.published ? t('sites.published') : t('sites.draft') }}</span></span>
      </div>
      <template v-if="currentSite">
        <RouterLink v-for="tab in siteTabs" :key="tab.to" :to="{ name: tab.to, params: { siteId: currentSite.id } }" class="nav-link" :aria-current="route.name === tab.to ? 'page' : undefined">
          <NavIcon :name="tab.icon" />{{ t(tab.label) }}<span v-if="tab.to === 'orders' && currentSite.pending" class="count" :aria-label="t('summary.pending')">{{ currentSite.pending }}</span>
        </RouterLink>
        <RouterLink :to="{ name: 'content', params: { siteId: currentSite.id } }" class="nav-link" :aria-current="settingsRoutes.includes(String(route.name)) ? 'page' : undefined"><NavIcon name="gear" />{{ t('workspace.siteSettings') }}</RouterLink>
        <hr class="side-sep" />
      </template>
      </div>
      <RouterLink to="/" class="nav-link" :aria-current="route.name === 'sites' ? 'page' : undefined"><NavIcon name="sites" />{{ t('shell.sites') }}</RouterLink>
      <RouterLink to="/sitios/nuevo" class="nav-link" :aria-current="route.name === 'site-new' ? 'page' : undefined"><NavIcon name="plus" />{{ t('shell.newSite') }}</RouterLink>
      <RouterLink to="/seguridad" class="nav-link" :aria-current="route.name === 'security' ? 'page' : undefined"><NavIcon name="shield" />{{ t('shell.security') }}</RouterLink>
      <RouterLink v-if="isAdmin()" to="/admin" class="nav-link" :aria-current="String(route.name ?? '').startsWith('admin-') ? 'page' : undefined"><NavIcon name="sites" />{{ t('shell.admin') }}</RouterLink>
      <div class="mt-auto pt-6 grid gap-2">
        <div class="side-theme"><NavIcon name="moon" /><span class="flex-1">{{ t('summary.darkMode') }}</span><button type="button" class="sw" role="switch" :aria-checked="dark" :aria-label="t('summary.darkMode')" @click="setTheme(dark ? 'light' : 'dark')"><i /></button></div>
        <div class="flex items-center gap-3 p-2">
          <span class="avatar" aria-hidden="true">{{ initials }}</span>
          <span class="grid min-w-0"><strong class="text-sm truncate">{{ session.user?.name }}</strong><span class="hint truncate">{{ session.user?.email }}</span></span>
        </div>
        <button class="nav-link bg-transparent border-0 cursor-pointer text-left" type="button" @click="logout">{{ t('common.logout') }}</button>
      </div>
    </nav>
    <div class="shell-main">
      <div class="topbar">
        <button v-if="focusMode" type="button" class="menu-fab" :aria-expanded="menuOpen" :aria-label="menuOpen ? t('shell.closeMenu') : t('shell.openMenu')" @click="menuOpen = !menuOpen"><span aria-hidden="true">☰</span><span>{{ t('shell.menu') }}</span></button>
        <AppearanceMenu />
      </div>
      <main><slot /></main>
    </div>
  </div>
</template>
