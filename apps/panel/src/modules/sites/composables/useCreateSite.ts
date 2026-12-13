import { computed, getCurrentInstance, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { slugProblem, SITE_CATEGORIES, normalizeSlug, type Locale, type TemplateCategory } from '@app/shared';
import { createLatest } from '@/lib/latest';
import { errorMessage } from '@/support/i18n';
import { sitesService, type Site, type TemplateSummary } from '../services/sites.service';
import { slugFromName } from '../utils/slug-suggestion';

export type SlugState = { kind: 'idle' } | { kind: 'checking' } | { kind: 'free'; url: string | null } | { kind: 'problem'; problem: string };

/**
 * Estado del asistente "crea tu sitio". Reglas que cuida:
 *  - la direccion sigue al nombre hasta que la persona la edita;
 *  - la disponibilidad responde a la ULTIMA direccion escrita (una respuesta tardia no pisa a una mas nueva);
 *  - el formulario se bloquea al crear ANTES de esperar al API (un doble clic no crea dos sitios).
 */
export function useCreateSite(onCreated: (site: Site) => void) {
  const step = ref(1);
  const form = reactive({ name: '', slug: '', category: null as TemplateCategory | null, templateId: '', english: false });
  const slugTouched = ref(false);
  const slugState = ref<SlugState>({ kind: 'idle' });
  const templates = ref<TemplateSummary[]>([]);
  const templatesLoading = ref(false);
  const busy = ref(false);
  const error = ref('');
  const slugLatest = createLatest();
  const templatesLatest = createLatest();
  let debounce: ReturnType<typeof setTimeout> | undefined;

  watch(
    () => form.name,
    (name) => {
      if (!slugTouched.value) form.slug = slugFromName(name);
    },
  );

  watch(
    () => form.slug,
    (slug) => {
      clearTimeout(debounce);
      slugLatest.cancel();
      const normalized = normalizeSlug(slug);
      if (!normalized) {
        slugState.value = { kind: 'idle' };
        return;
      }
      // Lo que el formato ya rechaza no necesita al API.
      const local = slugProblem(normalized);
      if (local) {
        slugState.value = { kind: 'problem', problem: local };
        return;
      }
      slugState.value = { kind: 'checking' };
      debounce = setTimeout(async () => {
        try {
          const result = await slugLatest.run((signal) => sitesService.slugCheck(normalized, signal));
          if (result.stale) return;
          slugState.value = result.value.available ? { kind: 'free', url: result.value.url ?? null } : { kind: 'problem', problem: result.value.problem ?? '' };
        } catch (e) {
          slugState.value = { kind: 'problem', problem: errorMessage(e) };
        }
      }, 350);
    },
  );

  watch(
    () => form.category,
    async (category) => {
      form.templateId = '';
      templates.value = [];
      if (!category) return;
      templatesLoading.value = true;
      try {
        const result = await templatesLatest.run((signal) => sitesService.templates(category, signal));
        if (result.stale) return;
        templates.value = result.value;
        templatesLoading.value = false;
      } catch (e) {
        error.value = errorMessage(e);
        templatesLoading.value = false;
      }
    },
  );

  const canNext = computed(() => {
    if (busy.value) return false;
    if (step.value === 1) return form.name.trim().length >= 2 && slugState.value.kind === 'free';
    if (step.value === 2) return form.category !== null;
    if (step.value === 3) return form.templateId !== '' && !templatesLoading.value;
    return true;
  });

  const editSlug = (value: string) => {
    slugTouched.value = true;
    form.slug = value;
  };
  const next = () => {
    if (canNext.value && step.value < 4) step.value += 1;
  };
  const back = () => {
    if (!busy.value && step.value > 1) step.value -= 1;
  };

  async function submit() {
    if (busy.value || !form.category || slugState.value.kind !== 'free') return;
    busy.value = true;
    error.value = '';
    try {
      const locales: Locale[] = form.english ? ['es', 'en'] : ['es'];
      onCreated(await sitesService.create({ name: form.name.trim(), slug: normalizeSlug(form.slug), category: form.category, templateId: form.templateId, locales }));
    } catch (e) {
      error.value = errorMessage(e);
      // Otra persona pudo tomar la direccion mientras se completaba el asistente: se vuelve a ese paso.
      if ((e as { code?: string }).code === 'SLUG_TAKEN') {
        slugState.value = { kind: 'problem', problem: error.value };
        step.value = 1;
      }
    } finally {
      busy.value = false;
    }
  }

  // Al salir de la pantalla no queda nada pendiente que escriba en un estado que ya nadie mira.
  if (getCurrentInstance()) {
    onBeforeUnmount(() => {
      clearTimeout(debounce);
      slugLatest.cancel();
      templatesLatest.cancel();
    });
  }

  return { step, form, slugState, templates, templatesLoading, busy, error, canNext, categories: SITE_CATEGORIES, editSlug, next, back, submit };
}
