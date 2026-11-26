<script setup lang="ts">
const { t } = useI18n()
const { available, code, path } = useAlternateLocale()

const visible = ref(false)

function readDismissed(): boolean {
  try {
    return localStorage.getItem(LANGUAGE_BANNER_KEY) === '1'
  }
  catch {
    return false
  }
}

function dismiss() {
  visible.value = false
  try {
    localStorage.setItem(LANGUAGE_BANNER_KEY, '1')
  }
  catch {
    // Almacenamiento no disponible: la barra solo se oculta en esta sesión
  }
}

// Solo en cliente: nunca redirige, únicamente ofrece el otro idioma
onMounted(() => {
  const preferred = navigator.languages?.length ? navigator.languages : [navigator.language]
  const wantsOther = preferred.some(language => language.toLowerCase().startsWith(code.value))
  visible.value = available.value && wantsOther && !readDismissed()
})
</script>

<template>
  <!-- El texto está en el idioma ofrecido, por eso el atributo lang -->
  <div v-if="visible" :lang="code" data-testid="language-banner" class="flex items-center justify-center gap-3 border-b border-line bg-panel px-4 py-2 text-sm">
    <span>{{ t('language.bannerPrompt') }}</span>
    <NuxtLink :to="path" class="font-medium text-accent-ink underline">{{ t('language.bannerAction') }}</NuxtLink>
    <button type="button" data-testid="language-banner-dismiss" class="flex size-11 items-center justify-center rounded-lg hover:bg-raised lg:size-8" :aria-label="t('language.bannerDismiss')" @click="dismiss">
      <span aria-hidden="true">&times;</span>
    </button>
  </div>
</template>
