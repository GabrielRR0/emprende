<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { needsSecondFactor, type LoginResponse, type TwoFactorRequired } from '@/lib/api-types';
import { errorMessage } from '@/support/i18n';
import { applySession } from '../composables/session';
import { useHumanCheck } from '../composables/useHumanCheck';
import { authService } from '../services/auth.service';
import { getPasskey, passkeyMessage } from '../services/passkey-browser';
import { passkeysAvailable } from '../utils/passkey';
import AuthLayout from './AuthLayout.vue';
import HumanCheck from './HumanCheck.vue';

const { t } = useI18n();
const router = useRouter();
const route = useRoute();
const human = useHumanCheck();
const email = ref('');
const password = ref('');
const code = ref('');
const challenge = ref<TwoFactorRequired | null>(null);
const busy = ref(false);
const error = ref('');
const info = ref('');

/** Destino despues de entrar: solo rutas internas (nunca una direccion que venga en la URL). */
const destination = () => {
  const next = route.query.next;
  return typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') ? next : '/';
};

async function finish(response: LoginResponse) {
  if (needsSecondFactor(response)) {
    challenge.value = response;
    return;
  }
  applySession(response);
  await router.replace(destination());
}

/** El candado se toma ANTES de esperar nada: un doble clic no manda dos intentos. */
async function submit() {
  if (busy.value || human.missing()) return;
  busy.value = true;
  error.value = '';
  try {
    await finish(await authService.login(email.value.trim(), password.value, human.spend()));
  } catch (e) {
    error.value = errorMessage(e);
    human.renew();
  } finally {
    busy.value = false;
  }
}

async function submitCode() {
  if (busy.value || !challenge.value) return;
  busy.value = true;
  error.value = '';
  info.value = '';
  try {
    await finish(await authService.login2fa(challenge.value.challengeToken, code.value.trim()));
  } catch (e) {
    error.value = errorMessage(e);
  } finally {
    busy.value = false;
  }
}

const passkeysOk = passkeysAvailable();

/** Entrar sin escribir correo ni clave: el dispositivo ofrece sus llaves. Mismo candado que el resto: un clic a la vez. */
async function loginWithPasskey() {
  if (busy.value) return;
  busy.value = true;
  error.value = '';
  try {
    await finish(await authService.passkeyLogin(await getPasskey(await authService.passkeyLoginOptions())));
  } catch (e) {
    error.value = passkeyMessage(e);
  } finally {
    busy.value = false;
  }
}

/** Segundo paso con la llave cuando el inicio de sesion es muy raro. */
async function stepUpWithPasskey() {
  if (busy.value || !challenge.value) return;
  busy.value = true;
  error.value = '';
  const token = challenge.value.challengeToken;
  try {
    await finish(await authService.passkeyStepUp(token, await getPasskey(await authService.passkeyStepUpOptions(token))));
  } catch (e) {
    error.value = passkeyMessage(e);
  } finally {
    busy.value = false;
  }
}

async function sendEmailCode() {
  if (busy.value || !challenge.value) return;
  busy.value = true;
  error.value = '';
  try {
    await authService.sendEmailCode(challenge.value.challengeToken);
    info.value = t('auth.emailCodeSent');
  } catch (e) {
    error.value = errorMessage(e);
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <AuthLayout :title="challenge ? t('auth.secondStepTitle') : t('auth.loginTitle')">
    <form v-if="!challenge" class="grid gap-4" @submit.prevent="submit">
      <fieldset class="grid gap-4 border-0 p-0 m-0" :disabled="busy">
        <label class="field">{{ t('auth.email') }}<input v-model="email" class="input" type="email" autocomplete="email" required maxlength="254" /></label>
        <label class="field">{{ t('auth.password') }}<input v-model="password" class="input" type="password" autocomplete="current-password" required maxlength="128" /></label>
        <HumanCheck :ref="(el) => (human.widget.value = el as never)" :site-key="human.siteKey.value" @token="(token) => (human.token.value = token)" />
        <p v-if="error" class="alert" role="alert">{{ error }}</p>
        <button class="btn" type="submit" :disabled="busy || !human.ready.value || human.missing()">{{ t('auth.login') }}</button>
      </fieldset>
      <template v-if="passkeysOk">
        <p class="hint text-center" aria-hidden="true">{{ t('passkey.or') }}</p>
        <button class="btn btn-quiet" type="button" :disabled="busy" @click="loginWithPasskey">{{ t('passkey.loginButton') }}</button>
      </template>
      <p class="hint">{{ t('auth.noAccount') }} <RouterLink to="/registro">{{ t('auth.register') }}</RouterLink></p>
    </form>

    <form v-else class="grid gap-4" @submit.prevent="submitCode">
      <p class="hint">{{ t('auth.secondStepText') }}</p>
      <div v-if="challenge.methods.includes('passkey')" class="grid gap-3">
        <button v-if="passkeysOk" class="btn" type="button" :disabled="busy" @click="stepUpWithPasskey">{{ t('passkey.stepUpButton') }}</button>
        <p v-else class="alert" role="alert">{{ t('passkey.unsupported') }}</p>
        <p v-if="error && !challenge.methods.some((m) => m !== 'passkey')" class="alert" role="alert">{{ error }}</p>
      </div>
      <fieldset v-if="challenge.methods.some((m) => m !== 'passkey')" class="grid gap-4 border-0 p-0 m-0" :disabled="busy">
        <label class="field">{{ t('auth.code') }}<input v-model="code" class="input" inputmode="numeric" autocomplete="one-time-code" required minlength="6" maxlength="11" /></label>
        <p v-if="info" class="hint" role="status">{{ info }}</p>
        <p v-if="error" class="alert" role="alert">{{ error }}</p>
        <button class="btn" type="submit">{{ t('auth.confirm') }}</button>
        <button v-if="challenge.methods.includes('email')" class="btn btn-quiet" type="button" @click="sendEmailCode">{{ t('auth.secondStepEmail') }}</button>
      </fieldset>
    </form>
  </AuthLayout>
</template>
