<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { session } from '@/modules/auth';
import { useTwoFactor } from '../composables/useTwoFactor';
import PasskeysCard from './PasskeysCard.vue';

const { t } = useI18n();
const data = useTwoFactor();
const { setup, backupCodes, busy, error } = data;
const code = ref('');
const password = ref('');
/** Que formulario de confirmacion esta abierto en la cuenta con 2FA activo. */
const confirming = ref<'disable' | 'codes' | null>(null);

async function confirmSetup() {
  if (await data.confirm(code.value)) code.value = '';
}
async function submitConfirming() {
  const input = { code: code.value, ...(session.user?.hasPassword ? { password: password.value } : {}) };
  const ok = confirming.value === 'disable' ? await data.disable(input) : await data.regenerate(input);
  if (ok) {
    confirming.value = null;
    code.value = '';
    password.value = '';
  }
}
</script>

<template>
  <section class="grid gap-5 max-w-2xl">
    <header class="grid gap-1">
      <h1 class="text-2xl font-extrabold">{{ t('security.title') }}</h1>
      <p class="hint">{{ t('security.help') }}</p>
    </header>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>

    <div v-if="backupCodes.length > 0" class="card grid gap-3">
      <h2 class="text-lg font-bold">{{ t('security.codesTitle') }}</h2>
      <p class="hint">{{ t('security.codesHelp') }}</p>
      <ul class="grid gap-2 p-0 m-0 list-none sm:grid-cols-2">
        <li v-for="item in backupCodes" :key="item" class="p-3 rounded-xl font-mono text-center" style="background: var(--fill)">{{ item }}</li>
      </ul>
      <button class="btn self-start" type="button" @click="data.dismissCodes()">{{ t('security.codesSaved') }}</button>
    </div>

    <div v-else class="card grid gap-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="grid gap-1"><h2 class="text-lg font-bold">{{ t('security.twoFactor') }}</h2><span class="hint">{{ session.user?.twoFactorEnabled ? t('security.on') : t('security.off') }}</span></div>
        <span class="chip" :class="{ 'chip-ok': session.user?.twoFactorEnabled }">{{ session.user?.twoFactorEnabled ? t('security.activeChip') : t('security.inactiveChip') }}</span>
      </div>

      <template v-if="!session.user?.twoFactorEnabled">
        <button v-if="!setup" class="btn self-start" type="button" :disabled="busy" @click="data.start()">{{ t('security.enable') }}</button>
        <form v-else class="grid gap-4" @submit.prevent="confirmSetup">
          <p class="hint">{{ t('security.scan') }}</p>
          <img :src="setup.qrCode" :alt="t('security.qrAlt')" class="h-48 w-48 rounded-2xl bg-white p-2" />
          <label class="field">{{ t('security.secret') }}<input class="input font-mono" :value="setup.secret" readonly @focus="($event.target as HTMLInputElement).select()" /></label>
          <label class="field">{{ t('security.code') }}<input v-model="code" class="input !w-40" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="\d{6}" required :disabled="busy" /></label>
          <div class="flex gap-3">
            <button class="btn" type="submit" :disabled="busy || code.trim().length !== 6">{{ t('security.confirm') }}</button>
            <button class="btn btn-quiet" type="button" :disabled="busy" @click="data.cancel()">{{ t('common.cancel') }}</button>
          </div>
        </form>
      </template>

      <template v-else>
        <div v-if="!confirming" class="flex flex-wrap gap-3">
          <button class="btn btn-quiet" type="button" @click="confirming = 'codes'">{{ t('security.newCodes') }}</button>
          <button class="btn btn-quiet" type="button" @click="confirming = 'disable'">{{ t('security.disable') }}</button>
        </div>
        <form v-else class="grid gap-4" @submit.prevent="submitConfirming">
          <p class="hint">{{ t(confirming === 'disable' ? 'security.disableHelp' : 'security.newCodesHelp') }}</p>
          <label v-if="session.user?.hasPassword" class="field">{{ t('security.password') }}<input v-model="password" class="input" type="password" autocomplete="current-password" required :disabled="busy" /></label>
          <label class="field">{{ t('security.code') }}<input v-model="code" class="input !w-40" autocomplete="one-time-code" maxlength="11" required :disabled="busy" /></label>
          <div class="flex gap-3">
            <button class="btn" :class="{ 'btn-danger': confirming === 'disable' }" type="submit" :disabled="busy || code.trim().length < 6">{{ t(confirming === 'disable' ? 'security.disable' : 'security.newCodes') }}</button>
            <button class="btn btn-quiet" type="button" :disabled="busy" @click="confirming = null">{{ t('common.cancel') }}</button>
          </div>
        </form>
      </template>
    </div>

    <PasskeysCard />
  </section>
</template>
