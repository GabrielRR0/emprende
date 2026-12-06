<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { env } from '@/config/env';
import { useCreateSite } from '../composables/useCreateSite';

const { t, locale } = useI18n();
const router = useRouter();
const wizard = useCreateSite(() => void router.replace('/'));
const { step, form, slugState, templates, templatesLoading, busy, error, canNext, categories } = wizard;
const titles = ['stepName', 'stepCategory', 'stepTemplate', 'stepLanguages'] as const;
const host = computed(() => {
  try {
    return new URL(env.sitesBaseUrl).host;
  } catch {
    return env.sitesBaseUrl;
  }
});
const label = (text: { es: string; en?: string }) => (locale.value === 'en' && text.en ? text.en : text.es);
</script>

<template>
  <section class="grid gap-4 max-w-2xl">
    <header class="grid gap-1">
      <h1 class="text-2xl font-extrabold">{{ t('sites.wizardTitle') }}</h1>
      <p class="hint">{{ t('sites.step', { n: step, total: 4 }) }} · {{ t(`sites.${titles[step - 1]!}`) }}</p>
    </header>

    <form class="card grid gap-4" @submit.prevent="step === 4 ? wizard.submit() : wizard.next()">
      <fieldset class="grid gap-4 border-0 p-0 m-0" :disabled="busy">
        <template v-if="step === 1">
          <label class="field">{{ t('sites.siteName') }}<input v-model="form.name" class="input" required minlength="2" maxlength="80" autocomplete="organization" /></label>
          <label class="field">{{ t('sites.slug') }}
            <span class="flex items-center gap-2">
              <input :value="form.slug" class="input" required maxlength="40" autocapitalize="none" spellcheck="false" aria-describedby="slug-state" @input="wizard.editSlug(($event.target as HTMLInputElement).value)" />
              <span class="hint whitespace-nowrap">.{{ host }}</span>
            </span>
            <span id="slug-state" class="hint" role="status">
              <template v-if="slugState.kind === 'checking'">{{ t('sites.slugChecking') }}</template>
              <template v-else-if="slugState.kind === 'free'">✓ {{ t('sites.slugFree') }}</template>
              <template v-else-if="slugState.kind === 'problem'">{{ t('sites.slugProblem', { problem: slugState.problem }) }}</template>
            </span>
          </label>
        </template>

        <template v-else-if="step === 2">
          <p class="hint">{{ t('sites.categoryHelp') }}</p>
          <label v-for="category in categories" :key="category" class="card flex gap-3 items-start cursor-pointer">
            <input v-model="form.category" type="radio" name="category" :value="category" />
            <span class="grid gap-1"><strong>{{ t(`sites.categories.${category}`) }}</strong><span class="hint">{{ t(`sites.categoryHints.${category}`) }}</span></span>
          </label>
        </template>

        <template v-else-if="step === 3">
          <p class="hint">{{ t('sites.templateHelp') }}</p>
          <p v-if="templatesLoading" class="hint" role="status">{{ t('common.loading') }}</p>
          <p v-else-if="templates.length === 0" class="hint">{{ t('sites.noTemplates') }}</p>
          <label v-for="tpl in templates" :key="tpl.id" class="card flex gap-3 items-start" :class="tpl.minPlan ? 'opacity-60' : 'cursor-pointer'">
            <input v-model="form.templateId" type="radio" name="template" :value="tpl.id" :disabled="tpl.minPlan !== null" />
            <span class="grid gap-1"><strong>{{ label(tpl.name) }}</strong><span class="hint">{{ label(tpl.description) }}</span><span v-if="tpl.minPlan" class="hint">{{ t('sites.needsPlan', { plan: tpl.minPlan }) }}</span></span>
          </label>
        </template>

        <template v-else>
          <label class="field flex items-center gap-2"><input type="checkbox" checked disabled /> {{ t('sites.spanish') }}</label>
          <label class="field flex items-center gap-2"><input v-model="form.english" type="checkbox" /> {{ t('sites.english') }}</label>
        </template>

        <p v-if="error" class="alert" role="alert">{{ error }}</p>
        <div class="flex justify-between gap-3">
          <button class="btn btn-quiet" type="button" :disabled="busy || step === 1" @click="wizard.back()">{{ t('common.back') }}</button>
          <button class="btn" type="submit" :disabled="!canNext">{{ step === 4 ? t('sites.finish') : t('common.next') }}</button>
        </div>
      </fieldset>
    </form>
  </section>
</template>
