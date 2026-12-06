<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { needsSecondFactor } from '@/lib/api-types';
import { errorMessage } from '@/support/i18n';
import { applySession } from '../composables/session';
import { useHumanCheck } from '../composables/useHumanCheck';
import { authService } from '../services/auth.service';
import AuthLayout from './AuthLayout.vue';
import HumanCheck from './HumanCheck.vue';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const human = useHumanCheck();
const email = typeof route.query.email === 'string' ? route.query.email : '';
const code = ref('');
const busy = ref(false);
const error = ref('');
const info = ref('');
/** Segundos que faltan para poder pedir otro codigo (el API deja 1 por minuto). */
const wait = ref(60);
const timer = setInterval(() => {
  if (wait.value > 0) wait.value -= 1;
}, 1000);
onBeforeUnmount(() => clearInterval(timer));

if (!email) void router.replace('/registro');

async function verify() {
  if (busy.value) return;
  busy.value = true;
  error.value = '';
  try {
    const response = await authService.verifyEmail(email, code.value.trim());
    if (needsSecondFactor(response)) await router.replace('/login');
    else {
      applySession(response);
      await router.replace('/');
    }
  } catch (e) {
    error.value = errorMessage(e);
  } finally {
    busy.value = false;
  }
}

async function resend() {
  if (busy.value || wait.value > 0 || human.missing()) return;
  busy.value = true;
  error.value = '';
  info.value = '';
  try {
    await authService.resendCode(email, human.spend());
    info.value = t('auth.resent');
    wait.value = 60;
  } catch (e) {
    error.value = errorMessage(e);
  } finally {
    human.renew();
    busy.value = false;
  }
}
</script>

<template>
  <AuthLayout :title="t('auth.verifyTitle')">
    <p class="hint">{{ t('auth.verifyText', { email }) }}</p>
    <form class="grid gap-4" @submit.prevent="verify">
      <fieldset class="grid gap-4 border-0 p-0 m-0" :disabled="busy">
        <label class="field">{{ t('auth.code') }}<input v-model="code" class="input" inputmode="numeric" autocomplete="one-time-code" required pattern="\d{6}" maxlength="6" /></label>
        <HumanCheck :ref="(el) => (human.widget.value = el as never)" :site-key="human.siteKey.value" @token="(token) => (human.token.value = token)" />
        <p v-if="info" class="hint" role="status">{{ info }}</p>
        <p v-if="error" class="alert" role="alert">{{ error }}</p>
        <button class="btn" type="submit">{{ t('auth.verify') }}</button>
        <button class="btn btn-quiet" type="button" :disabled="wait > 0 || human.missing()" @click="resend">{{ wait > 0 ? t('auth.resendIn', { seconds: wait }) : t('auth.resend') }}</button>
      </fieldset>
    </form>
  </AuthLayout>
</template>
