<script setup lang="ts">
import { siteConfig } from '~~/site.config'

defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()

const { t } = useI18n()
const localePath = useLocalePath()
const route = useRoute()

// Se cierra al navegar y con Escape
watch(() => route.fullPath, () => emit('close'))
function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') emit('close')
}
onMounted(() => document.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => document.removeEventListener('keydown', onKeydown))
</script>

<template>
  <div v-if="open" class="fixed inset-0 z-40 lg:hidden">
    <div class="absolute inset-0 bg-black/50" @click="emit('close')" />
    <div role="dialog" aria-modal="true" :aria-label="t('nav.menu')" class="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-2xl border-t border-line bg-raised p-4 pb-8">
      <div class="mb-2 flex items-center justify-between">
        <span class="font-serif text-lg font-semibold">{{ t('nav.menu') }}</span>
        <button type="button" class="flex size-11 items-center justify-center rounded-lg hover:bg-panel" :aria-label="t('nav.closeMenu')" @click="emit('close')">
          <span aria-hidden="true">&times;</span>
        </button>
      </div>
      <section v-for="audience in (['players', 'gms'] as const)" :key="audience" class="mb-4">
        <h2 class="mb-1 px-2 text-sm font-semibold uppercase tracking-wide text-muted">{{ t(`nav.${audience}`) }}</h2>
        <PlannedToolList :tools="toolsFor(audience)" show-description />
      </section>
      <nav :aria-label="t('nav.mainLabel')" class="flex flex-col border-t border-line pt-2">
        <NuxtLink :to="localePath('about')" class="flex min-h-11 items-center px-2">{{ t('nav.about') }}</NuxtLink>
        <a :href="siteConfig.repoUrl" rel="noopener" class="flex min-h-11 items-center px-2">{{ t('nav.github') }}</a>
      </nav>
      <div class="mt-2 px-2"><LanguageSwitch /></div>
    </div>
  </div>
</template>
