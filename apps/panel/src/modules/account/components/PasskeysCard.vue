<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { passkeysAvailable, session } from '@/modules/auth';
import { usePasskeys } from '../composables/usePasskeys';

/** Mis llaves de acceso: ver, agregar (con la contrasena) y quitar. */
const { t, locale } = useI18n();
const data = usePasskeys();
const { items, busy, error, notice } = data;
const supported = passkeysAvailable();
const adding = ref(false);
const label = ref('');
const password = ref('');
const confirmId = ref('');
const day = (iso: string) => new Date(iso).toLocaleDateString(locale.value, { dateStyle: 'medium' });

onMounted(data.load);

async function submit() {
  const ok = await data.add({ label: label.value || t('passkey.labelDefault'), ...(session.user?.hasPassword ? { password: password.value } : {}) });
  if (ok) {
    adding.value = false;
    label.value = '';
    password.value = '';
  }
}
async function remove(id: string) {
  if (await data.remove(id)) confirmId.value = '';
}
</script>

<template>
  <div class="card grid gap-4">
    <div class="grid gap-1"><h2 class="text-lg font-bold">{{ t('passkey.title') }}</h2><span class="hint">{{ t('passkey.help') }}</span></div>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
    <p v-if="notice" class="hint" role="status" style="color: var(--ok); font-weight: 600">{{ notice }}</p>

    <p v-if="items.length === 0" class="hint">{{ t('passkey.empty') }}</p>
    <ul v-else class="grid gap-2 p-0 m-0 list-none">
      <li v-for="item in items" :key="item.id" class="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl" style="background: var(--fill)">
        <span class="grid min-w-0">
          <strong class="truncate">{{ item.label }}</strong>
          <span class="hint">{{ t('passkey.created') }} {{ day(item.createdAt) }} · {{ item.lastUsedAt ? `${t('passkey.lastUsed')} ${day(item.lastUsedAt)}` : t('passkey.never') }}<template v-if="item.backedUp"> · {{ t('passkey.synced') }}</template></span>
        </span>
        <span v-if="confirmId !== item.id" class="flex gap-2"><button class="btn btn-quiet !min-h-9" type="button" :disabled="busy" @click="confirmId = item.id">{{ t('passkey.remove') }}</button></span>
        <span v-else class="flex flex-wrap items-center gap-2">
          <span class="hint">{{ t('passkey.removeSure') }}</span>
          <button class="btn btn-danger !min-h-9" type="button" :disabled="busy" @click="remove(item.id)">{{ t('passkey.removeYes') }}</button>
          <button class="btn btn-quiet !min-h-9" type="button" :disabled="busy" @click="confirmId = ''">{{ t('common.cancel') }}</button>
        </span>
      </li>
    </ul>

    <p v-if="!supported" class="hint">{{ t('passkey.unsupportedHere') }}</p>
    <template v-else>
      <button v-if="!adding" class="btn self-start" type="button" :disabled="busy" @click="adding = true">{{ t('passkey.add') }}</button>
      <form v-else class="grid gap-4" @submit.prevent="submit">
        <fieldset class="grid gap-4 border-0 p-0 m-0" :disabled="busy">
          <label class="field">{{ t('passkey.label') }}<input v-model="label" class="input" maxlength="60" :placeholder="t('passkey.labelDefault')" /></label>
          <label v-if="session.user?.hasPassword" class="field">{{ t('passkey.password') }}<input v-model="password" class="input" type="password" autocomplete="current-password" required maxlength="128" /></label>
          <div class="flex gap-3">
            <button class="btn" type="submit">{{ t('passkey.add') }}</button>
            <button class="btn btn-quiet" type="button" @click="adding = false">{{ t('common.cancel') }}</button>
          </div>
        </fieldset>
      </form>
    </template>
  </div>
</template>
