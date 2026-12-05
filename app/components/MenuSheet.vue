<script setup lang="ts">
defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()

const { t } = useI18n()
const localePath = useLocalePath()
const route = useRoute()

// Closes on navigation and on Escape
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
      <div class="mb-3 flex items-center justify-between">
        <span class="text-lg font-semibold">{{ t('nav.tools') }}</span>
        <button type="button" class="flex size-11 items-center justify-center rounded-lg hover:bg-panel" :aria-label="t('nav.closeMenu')" @click="emit('close')">
          <AppIcon name="x" />
        </button>
      </div>
      <ToolMenuList />
      <nav :aria-label="t('nav.mainLabel')" class="mt-3 flex flex-col border-t border-line pt-2">
        <NuxtLink :to="localePath('about')" class="flex min-h-11 items-center px-2">{{ t('nav.about') }}</NuxtLink>
      </nav>
    </div>
  </div>
</template>
