<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { errorMessage } from '@/support/i18n';
import { useHumanCheck } from '../composables/useHumanCheck';
import { authService } from '../services/auth.service';
import AuthLayout from './AuthLayout.vue';
import HumanCheck from './HumanCheck.vue';

const { t } = useI18n();
const router = useRouter();
const human = useHumanCheck();
const email = ref('');
const password = ref('');
const name = ref('');
const phone = ref('');
const busy = ref(false);
const error = ref('');

async function submit() {
  if (busy.value || human.missing()) return;
  busy.value = true;
  error.value = '';
  try {
    const address = email.value.trim();
    await authService.register({ email: address, password: password.value, name: name.value.trim(), ...(phone.value.trim() ? { phone: phone.value.trim() } : {}) }, human.spend());
    await router.push({ path: '/verificar', query: { email: address } });
  } catch (e) {
    error.value = errorMessage(e);
    human.renew();
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <AuthLayout :title="t('auth.registerTitle')">
    <form class="grid gap-4" @submit.prevent="submit">
      <fieldset class="grid gap-4 border-0 p-0 m-0" :disabled="busy">
        <div class="grid gap-1">
          <!-- Para despues: el boton ya esta presente como opcion y se enciende cuando exista el ingreso con Google. -->
          <button class="btn btn-quiet onb-google justify-start" type="button" disabled aria-describedby="google-note">{{ t('auth.googleButton') }} <span class="chip ml-auto">{{ t('auth.soon') }}</span></button>
          <p id="google-note" class="hint">{{ t('auth.googleSoon') }}</p>
        </div>
        <p class="hint text-center" aria-hidden="true">{{ t('auth.orEmail') }}</p>
        <label class="field">{{ t('auth.name') }}<input v-model="name" class="input" autocomplete="name" required minlength="2" maxlength="80" /></label>
        <label class="field">{{ t('auth.email') }}<input v-model="email" class="input" type="email" autocomplete="email" required maxlength="254" /></label>
        <label class="field">{{ t('auth.password') }}<input v-model="password" class="input" type="password" autocomplete="new-password" required minlength="8" maxlength="128" /><span class="hint">{{ t('auth.passwordHint') }}</span></label>
        <label class="field">{{ t('auth.phone') }} ({{ t('common.optional') }})<input v-model="phone" class="input" type="tel" autocomplete="tel" maxlength="20" /></label>
        <HumanCheck :ref="(el) => (human.widget.value = el as never)" :site-key="human.siteKey.value" @token="(token) => (human.token.value = token)" />
        <p v-if="error" class="alert" role="alert">{{ error }}</p>
        <button class="btn" type="submit" :disabled="busy || !human.ready.value || human.missing()">{{ t('auth.register') }}</button>
      </fieldset>
      <p class="hint">{{ t('auth.haveAccount') }} <RouterLink to="/login">{{ t('auth.login') }}</RouterLink></p>
    </form>
  </AuthLayout>
</template>
